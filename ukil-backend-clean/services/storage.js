// Supabase Storage helper. Node 18+ er built-in fetch use kore, notun package lage na.
// SUPABASE_URL ar SUPABASE_SERVICE_KEY na thakle age-r moto local uploads/ folder-i cholbe.
const fs   = require('fs');
const path = require('path');

const BUCKET = process.env.SUPABASE_BUCKET || 'uploads';
const BASE   = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY    = process.env.SUPABASE_SERVICE_KEY || '';

const enabled = Boolean(BASE && KEY);

const call = (endpoint, { headers, ...options } = {}) =>
  fetch(`${BASE}/storage/v1${endpoint}`, {
    ...options,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, ...headers },
  });

const objectPath = (name) => `${BUCKET}/${encodeURIComponent(name)}`;

async function uploadFile(filePath, name, contentType) {
  const res = await call(`/object/${objectPath(name)}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType || 'application/octet-stream', 'x-upsert': 'true' },
    body: await fs.promises.readFile(filePath),
  });
  if (!res.ok) throw new Error(`File upload failed (${res.status}): ${await res.text()}`);
}

// Private bucket-er file dekhar jonno temporary link (1 ghonta). File na thakle null.
async function signedUrl(name, seconds = 3600) {
  const res = await call(`/object/sign/${objectPath(name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: seconds }),
  });
  if (!res.ok) return null;
  const { signedURL } = await res.json();
  return `${BASE}/storage/v1${signedURL}`;
}

async function removeFile(name) {
  if (!enabled || !name) return;
  try {
    const res = await call(`/object/${objectPath(path.basename(name))}`, { method: 'DELETE' });
    if (!res.ok) console.error('Storage delete failed:', res.status, name);
  } catch (err) {
    console.error('Storage delete failed:', err.message);
  }
}

async function ensureBucket() {
  if ((await call(`/bucket/${BUCKET}`)).ok) return;
  const res = await call('/bucket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  });
  if (!res.ok) throw new Error(`Bucket create failed (${res.status}): ${await res.text()}`);
}

// Multer-er por file Supabase-e pathay, tarpor local temp copy muche dey.
const push = async (req, res) => {
  const files = req.file ? [req.file] : req.files || [];
  if (!enabled || !files.length) return;
  try {
    for (const f of files) await uploadFile(f.path, f.filename, f.mimetype);
  } catch (err) {
    await Promise.all(files.map((f) => removeFile(f.filename)));
    throw err;
  } finally {
    await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
  }
  // Controller request reject korle (4xx) Storage theke-o file muche dao.
  res.on('finish', () => {
    if (res.statusCode >= 400 && res.statusCode < 500) files.forEach((f) => removeFile(f.filename));
  });
};

// Multer-ke wrap kore, jate route file-gulo bodlate na hoy.
const withStorage = (multerUpload) => {
  const wrap = (middleware) => (req, res, next) =>
    middleware(req, res, (err) => {
      if (err) return next(err);
      push(req, res).then(() => next(), next);
    });
  return {
    single: (field) => wrap(multerUpload.single(field)),
    array:  (field, max) => wrap(multerUpload.array(field, max)),
  };
};

module.exports = { enabled, BUCKET, uploadFile, signedUrl, removeFile, ensureBucket, withStorage };
