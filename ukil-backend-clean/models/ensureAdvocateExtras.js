const pool = require('../config/db');

// Schema additions for the advocate features (all idempotent, safe on every start):
//   advocate_profiles.visiting_fee  – private visiting fee (never returned by any public endpoint)
//   advocate_profiles.profile_status – published flag (set automatically when an approved advocate saves the profile)
//   unique bar number               – one advocate per Bar Council number
//   cases 'cancelled' status        – allowed value for case status
const ensureAdvocateExtras = async () => {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

  await pool.query(`ALTER TABLE advocate_profiles ADD COLUMN IF NOT EXISTS visiting_fee NUMERIC(10,2) CHECK (visiting_fee IS NULL OR visiting_fee >= 0)`);
  await pool.query(`ALTER TABLE advocate_profiles ADD COLUMN IF NOT EXISTS profile_status VARCHAR(20) DEFAULT 'pending'`);
  // Unique bar numbers. If old data already has duplicates the index can't be built — don't block startup over it
  // (registration still rejects duplicates in code); clean the duplicates and restart to enforce it in the database too.
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_advocate_bar_number ON advocate_profiles (lower(bar_number)) WHERE bar_number IS NOT NULL AND bar_number <> ''`)
    .catch((e) => console.warn('⚠️  uq_advocate_bar_number not created (duplicate bar numbers exist):', e.message));

  await pool.query(`ALTER TABLE cases DROP CONSTRAINT IF EXISTS cases_status_check`);
  await pool.query(`ALTER TABLE cases ADD CONSTRAINT cases_status_check
    CHECK (status IN ('pending','approved','rejected','in_progress','closed','cancelled'))`);
};

module.exports = ensureAdvocateExtras;
