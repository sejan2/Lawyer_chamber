const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

const notifyAll = async (case_id, payload) => {
  const c = await pool.query(`SELECT user_id, advocate_id FROM cases WHERE id=$1`, [case_id]);
  if (!c.rows.length) return;
  const { user_id, advocate_id } = c.rows[0];
  const admins = await pool.query(`SELECT id FROM users WHERE role='admin'`);
  const recipients = [...new Set([user_id, advocate_id, ...admins.rows.map(a => a.id)])];
  for (const uid of recipients) await sendNotification({ userId: uid, ...payload });
};

// ── DOCUMENTS ───────────────────────────────────────────────────

// POST /api/hearings/:id/documents — upload document linked to a hearing
const uploadDocument = async (req, res) => {
  const { title, doc_type, description } = req.body;
  const { id: hearing_id } = req.params;
  const file_url = req.file ? `/uploads/${req.file.filename}` : null;

  if (!title || !file_url)
    return res.status(400).json({ message: 'title and file are required' });

  try {
    const hearing = await pool.query(
      `SELECT h.*, c.user_id, c.advocate_id FROM hearings h
       JOIN cases c ON c.id=h.case_id WHERE h.id=$1`,
      [hearing_id]
    );
    if (!hearing.rows.length)
      return res.status(404).json({ message: 'Hearing not found' });

    const h = hearing.rows[0];

    const result = await pool.query(
      `INSERT INTO hearing_documents
        (hearing_id, case_id, uploaded_by, uploader_role, doc_type, title, file_url, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [hearing_id, h.case_id, req.user.id, req.user.role, doc_type, title, file_url, description]
    );

    await notifyAll(h.case_id, {
      type:  'document_uploaded',
      title: `New document: ${title}`,
      body:  `${req.user.role === 'advocate' ? 'Advocate' : 'User'} uploaded: ${doc_type || 'document'}`,
      meta:  { caseId: h.case_id, hearingId: hearing_id },
    });

    return res.status(201).json({ success: true, document: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id/documents — all documents across all hearings for a case
const getCaseDocuments = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT hd.*, h.hearing_number, h.hearing_type, h.scheduled_date, u.name AS uploader_name
       FROM hearing_documents hd
       JOIN hearings h ON h.id=hd.hearing_id
       JOIN users u ON u.id=hd.uploaded_by
       JOIN cases c ON c.id=hd.case_id
       WHERE hd.case_id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')
       ORDER BY hd.created_at DESC`,
      [req.params.id, req.user.id]
    );
    return res.json({ success: true, documents: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ── WITNESSES ───────────────────────────────────────────────────

// POST /api/hearings/:id/witnesses
const addWitness = async (req, res) => {
  const { name, side, statement_summary } = req.body;
  const { id: hearing_id } = req.params;
  const affidavit_url = req.file ? `/uploads/${req.file.filename}` : null;

  if (!name || !side)
    return res.status(400).json({ message: 'name and side (plaintiff/defendant) are required' });

  try {
    const hearing = await pool.query(`SELECT * FROM hearings WHERE id=$1`, [hearing_id]);
    if (!hearing.rows.length) return res.status(404).json({ message: 'Hearing not found' });

    const result = await pool.query(
      `INSERT INTO witnesses (hearing_id, case_id, name, side, statement_summary, affidavit_url)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [hearing_id, hearing.rows[0].case_id, name, side, statement_summary, affidavit_url]
    );

    await notifyAll(hearing.rows[0].case_id, {
      type:  'witness_added',
      title: `Witness added: ${name}`,
      body:  `${side} witness "${name}" added to hearing.`,
      meta:  { caseId: hearing.rows[0].case_id, hearingId: hearing_id },
    });

    return res.status(201).json({ success: true, witness: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// PATCH /api/witnesses/:id — mark witness as examined
const examineWitness = async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE witnesses SET examined=TRUE WHERE id=$1 RETURNING *`, [req.params.id]
    );
    return res.json({ success: true, witness: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ── COURT ORDERS ────────────────────────────────────────────────

// POST /api/hearings/:id/orders
const addOrder = async (req, res) => {
  const { order_type, title, description, issued_date } = req.body;
  const { id: hearing_id } = req.params;
  const file_url = req.file ? `/uploads/${req.file.filename}` : null;

  if (!order_type || !title)
    return res.status(400).json({ message: 'order_type and title are required' });

  try {
    const hearing = await pool.query(`SELECT * FROM hearings WHERE id=$1`, [hearing_id]);
    if (!hearing.rows.length) return res.status(404).json({ message: 'Hearing not found' });

    const result = await pool.query(
      `INSERT INTO court_orders (hearing_id, case_id, order_type, title, description, file_url, issued_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [hearing_id, hearing.rows[0].case_id, order_type, title, description, file_url, issued_date]
    );

    await notifyAll(hearing.rows[0].case_id, {
      type:  'court_order',
      title: `Court order: ${title}`,
      body:  `${order_type.replace(/_/g,' ')} issued. ${description || ''}`,
      meta:  { caseId: hearing.rows[0].case_id, orderId: result.rows[0].id },
    });

    return res.status(201).json({ success: true, order: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id/orders — all orders for a case
const getCaseOrders = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT co.*, h.hearing_number, h.scheduled_date
       FROM court_orders co
       JOIN hearings h ON h.id=co.hearing_id
       JOIN cases c ON c.id=co.case_id
       WHERE co.case_id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')
       ORDER BY co.created_at DESC`,
      [req.params.id, req.user.id]
    );
    return res.json({ success: true, orders: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ── JUDGMENT ────────────────────────────────────────────────────

// POST /api/cases/:id/judgment
const addJudgment = async (req, res) => {
  const { result: verdict, summary, judgment_date } = req.body;
  const { id: case_id } = req.params;
  const file_url = req.file ? `/uploads/${req.file.filename}` : null;

  const validResults = ['won','lost','partial','compromise','withdrawn'];
  if (!validResults.includes(verdict))
    return res.status(400).json({ message: `result must be one of: ${validResults.join(', ')}` });

  try {
    const caseCheck = await pool.query(
      `SELECT * FROM cases WHERE id=$1 AND advocate_id=$2`, [case_id, req.user.id]
    );
    if (!caseCheck.rows.length)
      return res.status(404).json({ message: 'Case not found or not yours' });

    const judgmentResult = await pool.query(
      `INSERT INTO judgments (case_id, result, summary, file_url, judgment_date)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (case_id) DO UPDATE SET
         result=EXCLUDED.result, summary=EXCLUDED.summary,
         file_url=COALESCE(EXCLUDED.file_url, judgments.file_url),
         judgment_date=EXCLUDED.judgment_date
       RETURNING *`,
      [case_id, verdict, summary, file_url, judgment_date]
    );

    // Update case status to closed
    await pool.query(`UPDATE cases SET status='closed', updated_at=NOW() WHERE id=$1`, [case_id]);

    const verdictBn = {
      won:        'বাদী জয়ী (Plaintiff won)',
      lost:       'বিবাদী জয়ী (Defendant won)',
      partial:    'আংশিক ডিক্রি (Partial decree)',
      compromise: 'আপোষনামা (Compromise)',
      withdrawn:  'মামলা প্রত্যাহার (Withdrawn)',
    };

    await notifyAll(case_id, {
      type:  'judgment_delivered',
      title: `Judgment delivered: ${verdictBn[verdict]}`,
      body:  summary || `Case result: ${verdictBn[verdict]}`,
      meta:  { caseId: case_id, result: verdict },
    });

    return res.status(201).json({ success: true, judgment: judgmentResult.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id/judgment
const getJudgment = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT j.*, c.title AS case_title FROM judgments j
       JOIN cases c ON c.id=j.case_id
       WHERE j.case_id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Judgment not found yet' });
    return res.json({ success: true, judgment: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ── APPEAL ──────────────────────────────────────────────────────

// POST /api/cases/:id/appeal
const fileAppeal = async (req, res) => {
  const { court_level, reason } = req.body;
  const { id: original_case_id } = req.params;

  if (!court_level)
    return res.status(400).json({ message: 'court_level is required (e.g. District Court, High Court)' });

  try {
    const result = await pool.query(
      `INSERT INTO appeals (original_case_id, court_level, reason, filed_by)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [original_case_id, court_level, reason, req.user.id]
    );

    return res.status(201).json({
      success: true,
      message: 'Appeal filed. Admin will review and create a new case at the higher court.',
      appeal: result.rows[0],
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ── HEARING FEE ─────────────────────────────────────────────────

// POST /api/hearings/:id/fee — advocate sets per-hearing fee
const setHearingFee = async (req, res) => {
  const { amount, description, method, account_number } = req.body;
  const { id: hearing_id } = req.params;

  if (!amount) return res.status(400).json({ message: 'amount is required' });

  try {
    const hearing = await pool.query(
      `SELECT h.*, c.user_id FROM hearings h JOIN cases c ON c.id=h.case_id WHERE h.id=$1`,
      [hearing_id]
    );
    if (!hearing.rows.length) return res.status(404).json({ message: 'Hearing not found' });

    const h = hearing.rows[0];

    const result = await pool.query(
      `INSERT INTO hearing_fees
        (hearing_id, case_id, advocate_id, user_id, amount, description, method, account_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [hearing_id, h.case_id, req.user.id, h.user_id, amount, description, method, account_number]
    );

    // Mark hearing fee_charged
    await pool.query(
      `UPDATE hearings SET is_fee_charged=TRUE, fee_amount=$1 WHERE id=$2`,
      [amount, hearing_id]
    );

    await sendNotification({
      userId: h.user_id,
      type:   'hearing_fee',
      title:  'Hearing fee due',
      body:   `Fee of ৳${amount} is due for hearing. ${description || ''}`,
      meta:   { caseId: h.case_id, hearingId: hearing_id, amount },
    });

    return res.status(201).json({ success: true, fee: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// PATCH /api/hearings/:id/fee/pay — user marks hearing fee as paid
const payHearingFee = async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE hearing_fees SET status='paid', updated_at=NOW()
       WHERE hearing_id=$1 AND user_id=$2 RETURNING *`,
      [req.params.id, req.user.id]
    );
    return res.json({ success: true, fee: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = {
  uploadDocument, getCaseDocuments,
  addWitness, examineWitness,
  addOrder, getCaseOrders,
  addJudgment, getJudgment,
  fileAppeal,
  setHearingFee, payHearingFee,
};