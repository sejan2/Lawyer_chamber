const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');
const caseRequests = require('../services/caseRequestService');
const { ServiceError } = require('../services/errors');

// POST /api/cases — user sends case request
// The insert + notifications live in services/caseRequestService.js so the website form and the AI assistant
// follow exactly the same rules (approved advocate only, duplicate pending requests rejected).
const createCase = async (req, res) => {
  const { advocate_id, title, description } = req.body;
  const files = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
  if (!advocate_id || !title)
    return res.status(400).json({ message: 'advocate_id and title are required' });
  try {
    const out = await caseRequests.createCaseRequest({ userId: req.user.id, advocateId: advocate_id, title, description, files });
    return res.status(201).json({ success: true, case: out.case });
  } catch (err) {
    if (err instanceof ServiceError) return res.status(err.status).json({ message: err.message, code: err.code });
    if (err.code === '22P02') return res.status(404).json({ message: 'Advocate not found or not approved' });
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/my
// ✅ Works for BOTH user and advocate based on their role
const getMyCases = async (req, res) => {
  try {
    let result;

    if (req.user.role === 'advocate' || req.user.role === 'admin') {
      // Advocate sees cases sent TO them
      result = await pool.query(
        `SELECT c.*,
                u.name      AS user_name,
                u.email     AS user_email
         FROM cases c
         JOIN users u ON u.id = c.user_id
         WHERE c.advocate_id = $1
         ORDER BY c.created_at DESC`,
        [req.user.id]
      );
    } else {
      // User sees cases THEY sent
      result = await pool.query(
        `SELECT c.*,
                adv.name    AS advocate_name,
                ap.photo_url AS advocate_photo,
                ap.phone    AS advocate_phone
         FROM cases c
         JOIN users adv ON adv.id = c.advocate_id
         LEFT JOIN advocate_profiles ap ON ap.user_id = c.advocate_id
         WHERE c.user_id = $1
         ORDER BY c.created_at DESC`,
        [req.user.id]
      );
    }

    return res.json({ success: true, cases: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// PATCH /api/cases/:id/status — advocate updates status
// status: approved | rejected | in_progress | closed
const updateCaseStatus = async (req, res) => {
  const { status, message } = req.body;
  const valid = ['approved', 'rejected', 'in_progress', 'closed'];
  if (!valid.includes(status))
    return res.status(400).json({ message: `status must be one of: ${valid.join(', ')}` });
  try {
    const result = await pool.query(
      `UPDATE cases SET status=$1,updated_at=NOW() WHERE id=$2 AND advocate_id=$3 RETURNING *`,
      [status, req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Case not found' });
    const c = result.rows[0];

    if (message) {
      await pool.query(
        `INSERT INTO case_messages (case_id,sender_id,message) VALUES ($1,$2,$3)`,
        [req.params.id, req.user.id, message]
      );
    }

    // Notify user
    const statusLabels = {
      approved:    'Case accepted',
      rejected:    'Case rejected',
      in_progress: 'Case in progress',
      closed:      'Case closed',
    };
    await sendNotification({
      userId: c.user_id,
      type:   `case_${status}`,
      title:  statusLabels[status] || `Case ${status}`,
      body:   message || `Your case "${c.title}" is now ${status.replace('_', ' ')}.`,
      meta:   { caseId: req.params.id }
    });

    return res.json({ success: true, case: c });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id — single case detail
const getCaseById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*,
              u.name       AS user_name,
              adv.name     AS advocate_name,
              ap.photo_url AS advocate_photo,
              ap.phone     AS advocate_phone
       FROM cases c
       JOIN users u   ON u.id   = c.user_id
       JOIN users adv ON adv.id = c.advocate_id
       LEFT JOIN advocate_profiles ap ON ap.user_id = c.advocate_id
       WHERE c.id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Case not found' });

    const messages = await pool.query(
      `SELECT cm.*, u.name AS sender_name, u.role AS sender_role
       FROM case_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.case_id=$1
       ORDER BY cm.created_at ASC`,
      [req.params.id]
    );

    return res.json({ success: true, case: result.rows[0], messages: messages.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { createCase, getMyCases, updateCaseStatus, getCaseById };