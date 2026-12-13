import { randomUUID } from 'node:crypto';
import { createAdminClient } from '@supabase/server/core';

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
let adminClient;
let adminClientUrl;
let adminClientSecretKey;

const fetchWithSecretKey = (input, init = {}) => {
  const headers = new Headers(init.headers);
  headers.delete('authorization');
  return globalThis.fetch(input, { ...init, headers });
};

const getConfig = () => {
  const { SUPABASE_URL: supabaseUrl, SUPABASE_SECRET_KEY: secretKey } = process.env;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'project-images';

  if (!supabaseUrl || !secretKey) {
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
    url: parsedUrl.toString().replace(/\/+$/, ''),
    secretKey,
    bucket
  };
};

const getStorageBucket = () => {
  const config = getConfig();
  if (!adminClient || config.url !== adminClientUrl || config.secretKey !== adminClientSecretKey) {
    try {
      adminClient = createAdminClient({
        env: {
          url: config.url,
          secretKeys: { default: config.secretKey }
        },
        supabaseOptions: {
          global: { fetch: fetchWithSecretKey }
        }
      });
    } catch (error) {
      throw createError(`Supabase admin client initialization failed: ${error.message}`, 500);
    }
    adminClientUrl = config.url;
    adminClientSecretKey = config.secretKey;
  }

  return adminClient.storage.from(config.bucket);
};

const requestStorage = async (request, action) => {
  let result;
  try {
    result = await request();
  } catch (error) {
    if (error.statusCode) throw error;
    throw createError(`Supabase Storage ${action} request failed: ${error.message}`, 502);
  }
  if (result.error) {
    throw createError(result.error.message || `Supabase Storage ${action} failed.`, 502);
  }
  return result.data;
};

export const uploadProjectImage = async (file) => {
  if (!file?.buffer?.length || file.buffer.length > MAX_IMAGE_SIZE) {
    throw createError('Image must be larger than 0 bytes and no larger than 2 MB.', 400);
  }

  const imageType = IMAGE_TYPES[file.mimetype];
  if (!imageType || !imageType.matches(file.buffer)) {
    throw createError('The uploaded file is not a supported image or its content does not match its file type.', 400);
  }

  const storagePath = `projects/${randomUUID()}.${imageType.extension}`;
  const bucket = getStorageBucket();
  await requestStorage(() => bucket.upload(storagePath, file.buffer, {
    cacheControl: '31536000',
    contentType: file.mimetype,
    upsert: false
  }), 'upload');

  const { data } = bucket.getPublicUrl(storagePath);
  if (!data.publicUrl) {
    throw createError('Supabase Storage did not return a public image URL.', 502);
  }
  return { url: data.publicUrl, storagePath };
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

  await requestStorage(() => getStorageBucket().remove([storagePath]), 'delete');
};
