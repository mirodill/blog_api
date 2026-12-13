import { createHash, randomUUID } from 'node:crypto';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const IMAGE_TYPES = {
  'image/jpeg': {
    extension: 'jpg',
    matches: (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  },
  'image/png': {
    extension: 'png',
    matches: (buffer) => buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  },
  'image/webp': {
    extension: 'webp',
    matches: (buffer) => buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  },
  'image/gif': {
    extension: 'gif',
    matches: (buffer) => buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))
  }
};

const createError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

const getConfig = () => {
  let { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if ((!cloudName || !apiKey || !apiSecret) && process.env.CLOUDINARY_URL) {
    try {
      const url = new URL(process.env.CLOUDINARY_URL);
      if (url.protocol !== 'cloudinary:' || !url.hostname || !url.username || !url.password) {
        throw new Error('Invalid Cloudinary URL');
      }
      cloudName = url.hostname;
      apiKey = decodeURIComponent(url.username);
      apiSecret = decodeURIComponent(url.password);
    } catch {
      throw createError('CLOUDINARY_URL has an invalid format.', 500);
    }
  }
  if (!cloudName || !apiKey || !apiSecret) {
    throw createError('Cloudinary is not configured. Set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the backend.', 503);
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) {
    throw createError('CLOUDINARY_CLOUD_NAME has an invalid format.', 500);
  }
  return { cloudName, apiKey, apiSecret };
};

const signParams = (params, apiSecret) => {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(`${payload}${apiSecret}`).digest('hex');
};

const requestCloudinary = async (action, params, file) => {
  const { cloudName, apiKey, apiSecret } = getConfig();
  const signature = signParams(params, apiSecret);
  const formData = new FormData();

  Object.entries(params).forEach(([key, value]) => formData.append(key, String(value)));
  formData.append('api_key', apiKey);
  formData.append('signature', signature);

  if (file) {
    formData.append(
      'file',
      new Blob([file.buffer], { type: file.mimetype }),
      `project-${params.public_id}.${file.extension}`
    );
  }

  let response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${action}`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(30_000)
    });
  } catch (error) {
    throw createError(`Cloudinary request failed: ${error.message}`, 502);
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw createError(result.error?.message || `Cloudinary returned HTTP ${response.status}.`, 502);
  }
  return result;
};

export const uploadProjectImage = async (file) => {
  if (!file?.buffer?.length || file.buffer.length > MAX_IMAGE_SIZE) {
    throw createError('Image must be larger than 0 bytes and no larger than 2 MB.', 400);
  }

  const imageType = IMAGE_TYPES[file.mimetype];
  if (!imageType || !imageType.matches(file.buffer)) {
    throw createError('The uploaded file is not a supported image or its content does not match its file type.', 400);
  }

  const publicId = randomUUID();
  const result = await requestCloudinary('image/upload', {
    folder: 'portfolio/projects',
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000)
  }, { ...file, extension: imageType.extension });

  if (!result.secure_url || !result.public_id) {
    throw createError('Cloudinary did not return an image URL and asset ID.', 502);
  }

  return { url: result.secure_url, publicId: result.public_id };
};

export const deleteProjectImage = async (publicId) => {
  if (!publicId) return;

  const result = await requestCloudinary('image/destroy', {
    invalidate: true,
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000)
  });

  if (!['ok', 'not found'].includes(result.result)) {
    throw createError('Cloudinary did not confirm image deletion.', 502);
  }
};
