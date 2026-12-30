// One-off: create the first admin account. There's no signup form for this
// on purpose — admin access shouldn't be self-serve — so this script is how
// you seed it directly against the database.
//
// Usage:
//   node scripts/create-admin.js "Admin Name" admin@example.com "a-strong-password"

require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function main() {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.error('Usage: node scripts/create-admin.js "Name" email@example.com "password"');
    process.exit(1);
  }

  const exists = await pool.query('SELECT id, role FROM users WHERE email=$1', [email]);
  if (exists.rows.length) {
    console.error(`A user with that email already exists (role: ${exists.rows[0].role}).`);
    process.exit(1);
  }

  const hashed = await bcrypt.hash(password, 12);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, 'admin')
     RETURNING id, name, email, role, created_at`,
    [name, email, hashed]
  );

  console.log('✅ Admin created:', result.rows[0]);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
