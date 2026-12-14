import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test, { afterEach } from 'node:test';
import {
  deletePortfolioDocument,
  deleteProjectImage,
  uploadPortfolioDocument,
  uploadProjectImage
} from '../src/services/supabase-storage.service.js';

const originalEnv = new Map(
  [
    'API_PUBLIC_URL',
    'NODE_ENV',
    'STORAGE_DRIVER',
    'SUPABASE_DOCUMENT_STORAGE_BUCKET',
    'SUPABASE_SECRET_KEY',
    'SUPABASE_STORAGE_BUCKET',
    'SUPABASE_URL'
  ]
    .map((key) => [key, process.env[key]])
);

afterEach(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('stores project images locally when Supabase is not configured in development', async () => {
  delete process.env.STORAGE_DRIVER;
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_URL;
  process.env.NODE_ENV = 'development';
  process.env.API_PUBLIC_URL = 'http://127.0.0.1:5000';

  const file = {
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    mimetype: 'image/png'
  };
  const uploaded = await uploadProjectImage(file);
  const localPath = path.resolve(process.cwd(), 'uploads', ...uploaded.storagePath.slice('local/'.length).split('/'));

  try {
    assert.match(uploaded.storagePath, /^local\/projects\/[0-9a-f-]+\.png$/);
    assert.equal(uploaded.url, `http://127.0.0.1:5000/uploads/${uploaded.storagePath.slice('local/'.length)}`);
    assert.deepEqual(await readFile(localPath), file.buffer);
  } finally {
    await deleteProjectImage(uploaded.storagePath);
  }
});

test('stores and removes PDF CVs locally', async () => {
  delete process.env.STORAGE_DRIVER;
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_URL;
  process.env.NODE_ENV = 'development';
  process.env.API_PUBLIC_URL = 'http://127.0.0.1:5000';

  const file = {
    buffer: Buffer.from('%PDF-1.7\nportfolio cv'),
    mimetype: 'application/pdf'
  };
  const uploaded = await uploadPortfolioDocument(file, 'cv');
  const localPath = path.resolve(process.cwd(), 'uploads', ...uploaded.storagePath.slice('local/'.length).split('/'));

  try {
    assert.match(uploaded.storagePath, /^local\/documents\/cv\/[0-9a-f-]+\.pdf$/);
    assert.equal(uploaded.url, `http://127.0.0.1:5000/uploads/${uploaded.storagePath.slice('local/'.length)}`);
    assert.deepEqual(await readFile(localPath), file.buffer);
  } finally {
    await deletePortfolioDocument(uploaded.storagePath);
  }
});

test('rejects documents whose content does not match their declared type', async () => {
  await assert.rejects(
    uploadPortfolioDocument({ buffer: Buffer.from('not a pdf'), mimetype: 'application/pdf' }, 'certificate'),
    { statusCode: 400, message: /must be a valid PDF, JPG, or PNG/ }
  );
  await assert.rejects(
    uploadPortfolioDocument({
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      mimetype: 'image/png'
    }, 'cv'),
    { statusCode: 400, message: /must be a valid PDF/ }
  );
});

test('uploads documents to the dedicated Supabase bucket when configured', async () => {
  process.env.STORAGE_DRIVER = 'supabase';
  process.env.SUPABASE_URL = 'https://document-bucket-test.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'test-secret-key';
  process.env.SUPABASE_STORAGE_BUCKET = 'project-images';
  process.env.SUPABASE_DOCUMENT_STORAGE_BUCKET = 'portfolio-documents';

  const originalFetch = globalThis.fetch;
  let requestUrl;
  globalThis.fetch = async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({ Key: 'documents/cv/test.pdf' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    await uploadPortfolioDocument({
      buffer: Buffer.from('%PDF-1.7\nportfolio cv'),
      mimetype: 'application/pdf'
    }, 'cv');
    assert.match(requestUrl, /\/storage\/v1\/object\/portfolio-documents\/documents\/cv\//);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('requires Supabase in production when local storage is not explicitly selected', async () => {
  delete process.env.STORAGE_DRIVER;
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_URL;
  process.env.NODE_ENV = 'production';

  await assert.rejects(
    uploadProjectImage({
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      mimetype: 'image/png'
    }),
    { message: /SUPABASE_URL and SUPABASE_SECRET_KEY/ }
  );
});

test('preserves the Supabase authorization header when uploading an image', async () => {
  process.env.STORAGE_DRIVER = 'supabase';
  process.env.SUPABASE_URL = 'https://authorization-test.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'test-secret-key';

  const originalFetch = globalThis.fetch;
  let authorization;
  globalThis.fetch = async (_input, init) => {
    authorization = new Headers(init?.headers).get('authorization');
    return new Response(JSON.stringify({ Key: 'projects/test.png' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    await uploadProjectImage({
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      mimetype: 'image/png'
    });
    assert.equal(authorization, 'Bearer test-secret-key');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
