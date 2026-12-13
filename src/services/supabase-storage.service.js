import { randomUUID } from 'node:crypto';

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
  const { SUPABASE_URL: supabaseUrl } = process.env;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const legacyServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = secretKey || legacyServiceRoleKey;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'project-images';

  if (!supabaseUrl || !apiKey) {
    throw createError('Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY on the backend.', 503);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    throw createError('SUPABASE_URL has an invalid format.', 500);
  }

  const isLocalHttp = parsedUrl.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname);
  if (
    (parsedUrl.protocol !== 'https:' && !isLocalHttp)
    || parsedUrl.username
    || parsedUrl.password
    || parsedUrl.pathname !== '/'
    || parsedUrl.search
    || parsedUrl.hash
  ) {
    throw createError('SUPABASE_URL has an invalid format.', 500);
  }
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(bucket)) {
    throw createError('SUPABASE_STORAGE_BUCKET has an invalid format.', 500);
  }

  return {
    baseUrl: parsedUrl.toString().replace(/\/+$/, ''),
    apiKey,
    useBearerAuthorization: !apiKey.startsWith('sb_secret_'),
    bucket
  };
};

const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/');

const storageHeaders = (apiKey, contentType, useBearerAuthorization) => ({
  apikey: apiKey,
  ...(useBearerAuthorization ? { Authorization: `Bearer ${apiKey}` } : {}),
  ...(contentType ? { 'Content-Type': contentType } : {})
});

const readResponse = async (response) => response.json().catch(() => ({}));

const requestStorage = async (url, options, action) => {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(30_000)
    });
  } catch (error) {
    throw createError(`Supabase Storage ${action} request failed: ${error.message}`, 502);
  }

  const result = await readResponse(response);
  if (!response.ok) {
    throw createError(result.message || result.error || `Supabase Storage ${action} failed (HTTP ${response.status}).`, 502);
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

  const { baseUrl, apiKey, useBearerAuthorization, bucket } = getConfig();
  const storagePath = `projects/${randomUUID()}.${imageType.extension}`;
  const objectUrl = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(storagePath)}`;

  await requestStorage(objectUrl, {
    method: 'POST',
    headers: {
      ...storageHeaders(apiKey, file.mimetype, useBearerAuthorization),
      'cache-control': 'max-age=31536000',
      'x-upsert': 'false'
    },
    body: file.buffer
  }, 'upload');

  return {
    url: `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodePath(storagePath)}`,
    storagePath
  };
};

export const deleteProjectImage = async (storagePath) => {
  if (!storagePath) return;
  if (
    typeof storagePath !== 'string'
    || !storagePath.startsWith('projects/')
    || storagePath.split('/').some((part) => !part || part === '.' || part === '..')
    || storagePath.includes('\\')
  ) {
    throw createError('Project image storage path is invalid.', 400);
  }

  const { baseUrl, apiKey, useBearerAuthorization, bucket } = getConfig();
  const bucketUrl = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`;

  await requestStorage(bucketUrl, {
    method: 'DELETE',
    headers: {
      ...storageHeaders(apiKey, 'application/json', useBearerAuthorization)
    },
    body: JSON.stringify({ prefixes: [storagePath] })
  }, 'delete');
};
