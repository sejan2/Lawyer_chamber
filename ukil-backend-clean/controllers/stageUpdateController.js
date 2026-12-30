const fs               = require('fs');
const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

// ── helpers ─────────────────────────────────────────────────────

const ACTIVE = ['approved', 'in_progress'];

// Multer already saved the files; if we then reject the request, delete them
// so failed submissions don't leave orphans in /uploads.
const discardFiles = (files = []) => files.forEach((f) => fs.unlink(f.path, () => {}));

// Browsers send file names as UTF-8 but multer reads them as latin1, which
// garbles Bangla / non-ASCII names. Re-decode.
const fixName = (name) => {
  try { return Buffer.from(name, 'latin1').toString('utf8'); } catch { return name; }
};

// A stage, plus the case/people around it — only if `userId` is the client,
// the advocate, or an admin.
const getStageForUser = async (stageId, userId) => {
  const r = await pool.query(
    `SELECT s.id, s.title, s.case_id,
            c.user_id, c.advocate_id, c.title AS case_title, c.status AS case_status,
            cu.name AS client_name, adv.name AS advocate_name,
            (SELECT role FROM users WHERE id=$2) AS viewer_role
     FROM case_plan_stages s
     JOIN cases c   ON c.id   = s.case_id
     JOIN users cu  ON cu.id  = c.user_id
     JOIN users adv ON adv.id = c.advocate_id
     WHERE s.id=$1
       AND (c.user_id=$2 OR c.advocate_id=$2 OR (SELECT role FROM users WHERE id=$2)='admin')`,
    [stageId, userId]
  );
  return r.rows[0] || null;
};

const UPDATE_SELECT = `
  SELECT u.id, u.stage_id, u.message, u.files, u.sender_role, u.created_at, usr.name AS sender_name
  FROM case_stage_updates u JOIN users usr ON usr.id = u.sender_id`;

const fail = (res, err) => {
  if (err.code === '22P02') return res.status(404).json({ message: 'Not found' }); // malformed UUID
  return res.status(500).json({ message: err.message });
};

// ── GET /api/plan-stages/:stageId/updates ───────────────────────
// Client, advocate or admin. Oldest first, like a chat.
const getStageUpdates = async (req, res) => {
  try {
    const stage = await getStageForUser(req.params.stageId, req.user.id);
    if (!stage) return res.status(404).json({ message: 'Stage not found or access denied' });

    const r = await pool.query(`${UPDATE_SELECT} WHERE u.stage_id=$1 ORDER BY u.created_at ASC`, [stage.id]);
    return res.json({
      success: true,
      updates: r.rows,
      can_post: stage.viewer_role !== 'admin' && ACTIVE.includes(stage.case_status),
    });
  } catch (err) { return fail(res, err); }
};

// ── POST /api/plan-stages/:stageId/updates ──────────────────────
// multipart/form-data: message (text, optional), files (up to 5).
// The client uses it to send the advocate an update or documents for a stage;
// the advocate can answer or ask for documents the same way. The other person is notified.
const postStageUpdate = async (req, res) => {
  const uploaded = req.files || [];
  try {
    const stage = await getStageForUser(req.params.stageId, req.user.id);
    if (!stage || stage.viewer_role === 'admin') {
      discardFiles(uploaded);
      return res.status(404).json({ message: 'Stage not found or access denied' });
    }
    if (!ACTIVE.includes(stage.case_status)) {
      discardFiles(uploaded);
      return res.status(400).json({ message: 'This case is not active, so updates can no longer be added' });
    }

    const message = String(req.body.message ?? '').trim();
    if (message.length > 2000) {
      discardFiles(uploaded);
      return res.status(400).json({ message: 'Message is too long (max 2000 characters)' });
    }
    if (!message && uploaded.length === 0) {
      return res.status(400).json({ message: 'Write a message or attach at least one file' });
    }

    const files = uploaded.map((f) => ({
      url:  `/uploads/${f.filename}`,
      name: fixName(f.originalname),
      size: f.size,
    }));

    const ins = await pool.query(
      `INSERT INTO case_stage_updates (stage_id, case_id, sender_id, sender_role, message, files)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb) RETURNING id`,
      [stage.id, stage.case_id, req.user.id, req.user.role, message || null, JSON.stringify(files)]
    );
    await pool.query(`UPDATE cases SET updated_at=NOW() WHERE id=$1`, [stage.case_id]);

    const fromClient = req.user.id === stage.user_id;
    const senderName = fromClient ? stage.client_name : stage.advocate_name;
    const parts = [];
    if (files.length) parts.push(`${files.length} file${files.length > 1 ? 's' : ''}`);
    if (message) parts.push(message.length > 80 ? `${message.slice(0, 80)}…` : message);
    await sendNotification({
      userId: fromClient ? stage.advocate_id : stage.user_id,
      type:   'stage_update_received',
      title:  `${senderName} sent an update on "${stage.title}"`,
      body:   `${stage.case_title} — ${parts.join(' · ')}`,
      meta:   { caseId: stage.case_id, stageId: stage.id },
    });

    const row = await pool.query(`${UPDATE_SELECT} WHERE u.id=$1`, [ins.rows[0].id]);
    return res.status(201).json({ success: true, update: row.rows[0] });
  } catch (err) {
    discardFiles(uploaded);
    return fail(res, err);
  }
};

// ── GET /api/cases/:id/shared-files ─────────────────────────────
// Every document on the case in one list, newest first: what the client attached
// to the original request, plus everything either side sent against a stage.
const getCaseFiles = async (req, res) => {
  try {
    const c = await pool.query(
      `SELECT c.id, c.files, c.created_at, cu.name AS client_name
       FROM cases c JOIN users cu ON cu.id = c.user_id
       WHERE c.id=$1 AND (c.user_id=$2 OR c.advocate_id=$2 OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!c.rows.length) return res.status(404).json({ message: 'Case not found or access denied' });
    const row = c.rows[0];

    const stageFiles = await pool.query(
      `SELECT f->>'url' AS url, f->>'name' AS name, (f->>'size')::bigint AS size,
              u.created_at, usr.name AS sender_name, s.title AS stage_title
       FROM case_stage_updates u
       JOIN users usr ON usr.id = u.sender_id
       JOIN case_plan_stages s ON s.id = u.stage_id
       CROSS JOIN LATERAL jsonb_array_elements(u.files) f
       WHERE u.case_id = $1`,
      [row.id]
    );

    const requestFiles = (row.files || []).map((url, i) => ({
      url,
      name: `Request attachment ${i + 1}${url.slice(url.lastIndexOf('.'))}`,
      size: null,
      created_at: row.created_at,
      sender_name: row.client_name,
      stage_title: 'Case request',
    }));

    const files = [...requestFiles, ...stageFiles.rows.map((f) => ({ ...f, size: f.size === null ? null : Number(f.size) }))]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return res.json({ success: true, files });
  } catch (err) { return fail(res, err); }
};

module.exports = { getStageUpdates, postStageUpdate, getCaseFiles };
