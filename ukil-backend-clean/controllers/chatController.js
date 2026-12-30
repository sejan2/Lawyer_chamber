const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

// ─────────────────────────────────────────────────────────────
// GET /api/cases/:id/chat
// Get all chat messages for a case
// ─────────────────────────────────────────────────────────────
const getChat = async (req, res) => {
  const { id: case_id } = req.params;
  try {
    const access = await pool.query(
      `SELECT user_id, advocate_id FROM cases WHERE id=$1
       AND (user_id=$2 OR advocate_id=$2
            OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [case_id, req.user.id]
    );
    if (!access.rows.length)
      return res.status(404).json({ message: 'Case not found or access denied' });

    const messages = await pool.query(
      `SELECT cc.*, u.name AS sender_name, u.role AS sender_role_label
       FROM case_chats cc
       JOIN users u ON u.id = cc.sender_id
       WHERE cc.case_id = $1
       ORDER BY cc.created_at ASC`,
      [case_id]
    );

    // Mark all as read for current user (messages sent by others)
    await pool.query(
      `UPDATE case_chats SET is_read=TRUE
       WHERE case_id=$1 AND sender_id != $2 AND is_read=FALSE`,
      [case_id, req.user.id]
    );

    const unread = await pool.query(
      `SELECT COUNT(*) AS count FROM case_chats
       WHERE case_id=$1 AND sender_id != $2 AND is_read=FALSE`,
      [case_id, req.user.id]
    );

    return res.json({
      success: true,
      unread: parseInt(unread.rows[0].count),
      messages: messages.rows,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// POST /api/cases/:id/chat
// Send a message (text or file or both)
// ─────────────────────────────────────────────────────────────
const sendMessage = async (req, res) => {
  const { message } = req.body;
  const { id: case_id } = req.params;
  const file_url  = req.file ? `/uploads/${req.file.filename}` : null;
  const file_name = req.file ? req.file.originalname : null;
  const file_type = req.file ? req.file.mimetype : null;

  if (!message && !file_url)
    return res.status(400).json({ message: 'message or file is required' });

  try {
    const caseRes = await pool.query(
      `SELECT * FROM cases WHERE id=$1
       AND (user_id=$2 OR advocate_id=$2
            OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [case_id, req.user.id]
    );
    if (!caseRes.rows.length)
      return res.status(404).json({ message: 'Case not found or access denied' });

    const c = caseRes.rows[0];

    const result = await pool.query(
      `INSERT INTO case_chats (case_id, sender_id, sender_role, message, file_url, file_name, file_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [case_id, req.user.id, req.user.role, message, file_url, file_name, file_type]
    );

    const msg = result.rows[0];

    // Notify the OTHER party
    const senderInfo = await pool.query(`SELECT name FROM users WHERE id=$1`, [req.user.id]);
    const senderName = senderInfo.rows[0].name;

    const recipientId = req.user.id === c.user_id ? c.advocate_id : c.user_id;

    await sendNotification({
      userId: recipientId,
      type:   'chat_message',
      title:  `New message from ${senderName}`,
      body:   message || (file_name ? `Sent a file: ${file_name}` : 'Sent a file'),
      meta:   { caseId: case_id, messageId: msg.id },
    });

    return res.status(201).json({ success: true, message: msg });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /api/cases/:id/chat/unread
// Get unread count only (for badge)
// ─────────────────────────────────────────────────────────────
const getUnreadCount = async (req, res) => {
  const { id: case_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT COUNT(*) AS count FROM case_chats
       WHERE case_id=$1 AND sender_id != $2 AND is_read=FALSE`,
      [case_id, req.user.id]
    );
    return res.json({ success: true, unread: parseInt(result.rows[0].count) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE /api/chat/:messageId
// Delete own message
// ─────────────────────────────────────────────────────────────
const deleteMessage = async (req, res) => {
  try {
    await pool.query(
      `DELETE FROM case_chats WHERE id=$1 AND sender_id=$2`,
      [req.params.messageId, req.user.id]
    );
    return res.json({ success: true, message: 'Message deleted' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /api/cases/:id/documents
// All documents: initial case files + timeline uploads + chat files
// ─────────────────────────────────────────────────────────────
const getAllCaseDocuments = async (req, res) => {
  const { id: case_id } = req.params;
  try {
    const access = await pool.query(
      `SELECT id FROM cases WHERE id=$1
       AND (user_id=$2 OR advocate_id=$2
            OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [case_id, req.user.id]
    );
    if (!access.rows.length)
      return res.status(404).json({ message: 'Access denied' });

    // Initial case files (submitted with case request)
    const caseFiles = await pool.query(
      `SELECT unnest(files) AS file_url, 'Case Request' AS source,
              'initial' AS doc_type, u.name AS uploaded_by_name, c.created_at
       FROM cases c JOIN users u ON u.id=c.user_id
       WHERE c.id=$1 AND c.files IS NOT NULL AND array_length(c.files,1)>0`,
      [case_id]
    );

    // Timeline update files
    const timelineFiles = await pool.query(
      `SELECT tu.file_url, ts.title AS source, 'timeline' AS doc_type,
              u.name AS uploaded_by_name, tu.file_name, tu.created_at, tu.note
       FROM timeline_updates tu
       JOIN timeline_stages ts ON ts.id=tu.stage_id
       JOIN users u ON u.id=tu.added_by
       WHERE tu.case_id=$1 AND tu.file_url IS NOT NULL
       ORDER BY tu.created_at DESC`,
      [case_id]
    );

    // Chat files
    const chatFiles = await pool.query(
      `SELECT cc.file_url, 'Chat' AS source, 'chat' AS doc_type,
              u.name AS uploaded_by_name, cc.file_name, cc.file_type, cc.created_at
       FROM case_chats cc
       JOIN users u ON u.id=cc.sender_id
       WHERE cc.case_id=$1 AND cc.file_url IS NOT NULL
       ORDER BY cc.created_at DESC`,
      [case_id]
    );

    return res.json({
      success: true,
      documents: {
        initial:  caseFiles.rows,
        timeline: timelineFiles.rows,
        chat:     chatFiles.rows,
        total:    caseFiles.rows.length + timelineFiles.rows.length + chatFiles.rows.length,
      }
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { getChat, sendMessage, getUnreadCount, deleteMessage, getAllCaseDocuments };
