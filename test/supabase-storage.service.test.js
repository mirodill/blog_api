import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test, { afterEach } from 'node:test';
import { deleteProjectImage, uploadProjectImage } from '../src/services/supabase-storage.service.js';

const originalEnv = new Map(
  ['API_PUBLIC_URL', 'NODE_ENV', 'STORAGE_DRIVER', 'SUPABASE_SECRET_KEY', 'SUPABASE_URL']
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
