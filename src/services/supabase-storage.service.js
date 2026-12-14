import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createAdminClient } from '@supabase/server/core';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const LOCAL_STORAGE_PREFIX = 'local/';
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
const DOCUMENT_TYPES = {
  'application/pdf': {
    extension: 'pdf',
    matches: (buffer) => buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-'
  },
  'image/jpeg': {
    extension: 'jpg',
    matches: (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  },
  'image/png': {
    extension: 'png',
    matches: (buffer) => buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  }
};

const createError = (message, statusCode) => Object.assign(new Error(message), { statusCode });
let adminClient;
let adminClientUrl;
let adminClientSecretKey;

const getStorageDriver = () => {
  const { STORAGE_DRIVER: configuredDriver, SUPABASE_URL: supabaseUrl, SUPABASE_SECRET_KEY: secretKey } = process.env;
  if (configuredDriver && !['local', 'supabase'].includes(configuredDriver)) {
    throw createError('STORAGE_DRIVER must be either "local" or "supabase".', 500);
  }
  if (configuredDriver) return configuredDriver;
  if (Boolean(supabaseUrl) !== Boolean(secretKey)) {
    throw createError('Set both SUPABASE_URL and SUPABASE_SECRET_KEY, or set STORAGE_DRIVER=local.', 503);
  }
  if (supabaseUrl && secretKey) return 'supabase';
  return process.env.NODE_ENV === 'production' ? 'supabase' : 'local';
};

const getLocalUploadUrl = (uploadPath) => {
  const baseUrl = process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`;
  let parsedUrl;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw createError('API_PUBLIC_URL has an invalid format.', 500);
  }
  if (
    !['http:', 'https:'].includes(parsedUrl.protocol)
    || parsedUrl.username
    || parsedUrl.password
    || parsedUrl.pathname !== '/'
    || parsedUrl.search
    || parsedUrl.hash
  ) {
    throw createError('API_PUBLIC_URL has an invalid format.', 500);
  }
  return new URL(`/uploads/${uploadPath}`, parsedUrl.origin).toString();
};

const uploadLocalProjectImage = async (file, imageType) => {
  const filename = `${randomUUID()}.${imageType.extension}`;
  const imagePath = `projects/${filename}`;
  const uploadDirectory = path.resolve(process.cwd(), 'uploads', 'projects');
  const url = getLocalUploadUrl(imagePath);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: 'wx' });
  return {
    url,
    storagePath: `${LOCAL_STORAGE_PREFIX}${imagePath}`
  };
};

const uploadLocalPortfolioDocument = async (file, documentType, kind) => {
  const filename = `${randomUUID()}.${documentType.extension}`;
  const documentPath = `documents/${kind === 'cv' ? 'cv' : 'certificates'}/${filename}`;
  const uploadDirectory = path.resolve(process.cwd(), 'uploads', ...documentPath.split('/').slice(0, 2));
  const url = getLocalUploadUrl(documentPath);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: 'wx' });
  return {
    url,
    storagePath: `${LOCAL_STORAGE_PREFIX}${documentPath}`
  };
};

const getConfig = (bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'project-images') => {
  const { SUPABASE_URL: supabaseUrl, SUPABASE_SECRET_KEY: secretKey } = process.env;
  const bucket = bucketName;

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

const getStorageBucket = (bucketName) => {
  const config = getConfig(bucketName);
  if (!adminClient || config.url !== adminClientUrl || config.secretKey !== adminClientSecretKey) {
    try {
      adminClient = createAdminClient({
        env: {
          url: config.url,
          secretKeys: { default: config.secretKey }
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

  if (getStorageDriver() === 'local') return uploadLocalProjectImage(file, imageType);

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

export const uploadPortfolioDocument = async (file, kind) => {
  if (!['cv', 'certificate'].includes(kind)) {
    throw createError('Document type must be cv or certificate.', 400);
  }
  if (!file?.buffer?.length || file.buffer.length > MAX_DOCUMENT_SIZE) {
    throw createError('Document must be larger than 0 bytes and no larger than 10 MB.', 400);
  }

  const documentType = DOCUMENT_TYPES[file.mimetype];
  if (
    !documentType
    || (kind === 'cv' && file.mimetype !== 'application/pdf')
    || !documentType.matches(file.buffer)
  ) {
    const acceptedTypes = kind === 'cv' ? 'PDF' : 'PDF, JPG, or PNG';
    throw createError(`The uploaded ${kind} must be a valid ${acceptedTypes} file.`, 400);
  }

  if (getStorageDriver() === 'local') return uploadLocalPortfolioDocument(file, documentType, kind);

  const documentPath = `documents/${kind === 'cv' ? 'cv' : 'certificates'}/${randomUUID()}.${documentType.extension}`;
  const bucket = getStorageBucket(process.env.SUPABASE_DOCUMENT_STORAGE_BUCKET || undefined);
  await requestStorage(() => bucket.upload(documentPath, file.buffer, {
    cacheControl: '31536000',
    contentType: file.mimetype,
    upsert: false
  }), 'upload');

  const { data } = bucket.getPublicUrl(documentPath);
  if (!data.publicUrl) {
    throw createError('Supabase Storage did not return a public document URL.', 502);
  }
  return { url: data.publicUrl, storagePath: documentPath };
};

export const deleteProjectImage = async (storagePath) => {
  if (!storagePath) return;
  if (typeof storagePath !== 'string') {
    throw createError('Project image storage path is invalid.', 400);
  }
  const isLocalImage = storagePath.startsWith(LOCAL_STORAGE_PREFIX);
  const pathPrefix = isLocalImage ? `${LOCAL_STORAGE_PREFIX}projects/` : 'projects/';
  if (
    !storagePath.startsWith(pathPrefix)
    || storagePath.split('/').some((part) => !part || part === '.' || part === '..')
    || storagePath.includes('\\')
  ) {
    throw createError('Project image storage path is invalid.', 400);
  }

  if (isLocalImage) {
    const imagePath = storagePath.slice(LOCAL_STORAGE_PREFIX.length);
    await unlink(path.resolve(process.cwd(), 'uploads', ...imagePath.split('/')));
    return;
  }

  await requestStorage(() => getStorageBucket().remove([storagePath]), 'delete');
};

export const deletePortfolioDocument = async (storagePath) => {
  if (!storagePath) return;
  if (typeof storagePath !== 'string') {
    throw createError('Portfolio document storage path is invalid.', 400);
  }

  const isLocalDocument = storagePath.startsWith(`${LOCAL_STORAGE_PREFIX}documents/`);
  const documentPath = isLocalDocument ? storagePath.slice(LOCAL_STORAGE_PREFIX.length) : storagePath;
  if (!/^documents\/(cv|certificates)\/[0-9a-f-]+\.(pdf|jpg|png)$/.test(documentPath)) {
    throw createError('Portfolio document storage path is invalid.', 400);
  }

  if (isLocalDocument) {
    await unlink(path.resolve(process.cwd(), 'uploads', ...documentPath.split('/')));
    return;
  }

  await requestStorage(() => getStorageBucket(
    process.env.SUPABASE_DOCUMENT_STORAGE_BUCKET || undefined
  ).remove([documentPath]), 'delete');
};
