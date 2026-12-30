// Ekbar chalan (backend folder theke):  node scripts/migrate-uploads.js
// Bucket banay (na thakle) ar uploads/ folder-er shob file Supabase Storage-e tole.
// Local file delete kore na.
const fs   = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const storage = require('../services/storage');

const TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.pdf': 'application/pdf', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
};

async function main() {
  if (!storage.enabled) throw new Error('.env-e SUPABASE_URL ar SUPABASE_SERVICE_KEY din');
  await storage.ensureBucket();

  const dir = path.join(__dirname, '..', 'uploads');
  const names = fs.readdirSync(dir).filter((n) => TYPES[path.extname(n).toLowerCase()]);
  let failed = 0;
  for (const name of names) {
    try {
      await storage.uploadFile(path.join(dir, name), name, TYPES[path.extname(name).toLowerCase()]);
      console.log('OK    ' + name);
    } catch (err) {
      failed += 1;
      console.log('FAIL  ' + name + '  ' + err.message);
    }
  }
  console.log(`\nUploaded: ${names.length - failed}, failed: ${failed}`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; });
