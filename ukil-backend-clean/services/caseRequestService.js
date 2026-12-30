const pool = require('../config/db');
const sendNotification = require('../utils/sendNotification');
const { ServiceError, isUuid } = require('./errors');

const reference = (id) => String(id).slice(0, 8).toUpperCase();

const validateText = ({ title, description }) => {
  const t = String(title ?? '').trim();
  if (t.length < 3 || t.length > 200) throw new ServiceError('BAD_TITLE', 'The case title must be 3–200 characters');
  const out = { title: t };
  if (description !== undefined && description !== null) {
    const d = String(description).trim();
    if (d.length > 5000) throw new ServiceError('BAD_DESCRIPTION', 'The description is too long (max 5000 characters)');
    out.description = d;
  }
  return out;
};

// Creates a case request: the advocate must be approved, and a pending request with the same advocate and
// title is rejected as a duplicate (so a double click can't file it twice).
async function createCaseRequest({ userId, advocateId, title, description, files = [] }) {
  if (!isUuid(advocateId)) throw new ServiceError('BAD_ID', 'That advocate id is not valid');
  const t = validateText({ title, description });
  const adv = await pool.query(
    `SELECT u.id, u.name FROM users u JOIN advocate_profiles ap ON ap.user_id = u.id
     WHERE u.id = $1 AND ap.status = 'approved' AND u.is_active`, [advocateId]);
  if (!adv.rows.length) throw new ServiceError('ADVOCATE_UNAVAILABLE', 'Advocate not found or not approved', 404);

  const dup = await pool.query(
    `SELECT id FROM cases WHERE user_id=$1 AND advocate_id=$2 AND status='pending' AND lower(title)=lower($3) LIMIT 1`,
    [userId, advocateId, t.title]);
  if (dup.rows.length)
    throw new ServiceError('DUPLICATE', 'You already have a pending request to this advocate with the same title', 409, { existing_reference: reference(dup.rows[0].id), existing_id: dup.rows[0].id });

  const ins = await pool.query(
    `INSERT INTO cases (user_id, advocate_id, title, description, files) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [userId, advocateId, t.title, t.description ?? null, files]);
  const c = ins.rows[0];

  await sendNotification({ userId: advocateId, type: 'case_request', title: 'New Case Request', body: `New case: "${c.title}"`, meta: { caseId: c.id } });
  const admins = await pool.query(`SELECT id FROM users WHERE role='admin'`);
  for (const a of admins.rows)
    await sendNotification({ userId: a.id, type: 'case_request', title: 'New Case Filed', body: `User filed: "${c.title}"`, meta: { caseId: c.id } });

  return { case: c, reference: reference(c.id), advocate_name: adv.rows[0].name };
}

module.exports = { createCaseRequest, reference };
