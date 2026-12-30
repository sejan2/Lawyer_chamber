const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

// ── Helper: get next hearing number for a case ──────────────────
const nextHearingNumber = async (case_id) => {
  const r = await pool.query(
    `SELECT COALESCE(MAX(hearing_number),0)+1 AS next FROM hearings WHERE case_id=$1`,
    [case_id]
  );
  return r.rows[0].next;
};

// ── Helper: notify all parties of a case ──────────────────────
const notifyAll = async (case_id, payload) => {
  const c = await pool.query(
    `SELECT user_id, advocate_id FROM cases WHERE id=$1`, [case_id]
  );
  if (!c.rows.length) return;
  const { user_id, advocate_id } = c.rows[0];
  const admins = await pool.query(`SELECT id FROM users WHERE role='admin'`);
  const recipients = [user_id, advocate_id, ...admins.rows.map(a => a.id)];
  for (const uid of [...new Set(recipients)]) {
    await sendNotification({ userId: uid, ...payload });
  }
};

// POST /api/cases/:id/hearings — schedule a new hearing date
const createHearing = async (req, res) => {
  const { hearing_type, scheduled_date, court_note } = req.body;
  const { id: case_id } = req.params;

  if (!hearing_type || !scheduled_date)
    return res.status(400).json({ message: 'hearing_type and scheduled_date are required' });

  try {
    const caseCheck = await pool.query(
      `SELECT * FROM cases WHERE id=$1 AND advocate_id=$2`,
      [case_id, req.user.id]
    );
    if (!caseCheck.rows.length)
      return res.status(404).json({ message: 'Case not found or not yours' });

    const hearing_number = await nextHearingNumber(case_id);

    const result = await pool.query(
      `INSERT INTO hearings
        (case_id, hearing_number, hearing_type, scheduled_date, court_note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [case_id, hearing_number, hearing_type, scheduled_date, court_note, req.user.id]
    );

    const hearing = result.rows[0];

    const typeLabels = {
      summons:            'Summons (সমন)',
      document_submission:'Document submission (দলিল দাখিল)',
      argument:           'Argument (যুক্তিতর্ক)',
      evidence:           'Evidence (সাক্ষ্য)',
      witness_examination:'Witness examination (সাক্ষী)',
      final_argument:     'Final argument (চূড়ান্ত যুক্তি)',
      order:              'Court order (আদেশ)',
      judgment:           'Judgment (রায়)',
      other:              'Hearing',
    };

    await notifyAll(case_id, {
      type:  'hearing_scheduled',
      title: `Hearing ${hearing_number} scheduled`,
      body:  `${typeLabels[hearing_type]} — Date: ${scheduled_date}${court_note ? '. Note: ' + court_note : ''}`,
      meta:  { caseId: case_id, hearingId: hearing.id, date: scheduled_date },
    });

    return res.status(201).json({ success: true, hearing });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id/hearings — full hearing timeline for a case
const getHearings = async (req, res) => {
  try {
    const hearings = await pool.query(
      `SELECT h.*,
              (SELECT COUNT(*) FROM hearing_documents hd WHERE hd.hearing_id=h.id) AS doc_count,
              (SELECT COUNT(*) FROM witnesses w WHERE w.hearing_id=h.id) AS witness_count,
              (SELECT COUNT(*) FROM court_orders co WHERE co.hearing_id=h.id) AS order_count
       FROM hearings h
       JOIN cases c ON c.id=h.case_id
       WHERE h.case_id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')
       ORDER BY h.hearing_number ASC`,
      [req.params.id, req.user.id]
    );
    return res.json({ success: true, hearings: hearings.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/hearings/:id — single hearing detail
const getHearing = async (req, res) => {
  try {
    const h = await pool.query(
      `SELECT h.* FROM hearings h JOIN cases c ON c.id=h.case_id
       WHERE h.id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!h.rows.length) return res.status(404).json({ message: 'Hearing not found' });

    const docs = await pool.query(
      `SELECT hd.*, u.name AS uploader_name FROM hearing_documents hd
       JOIN users u ON u.id=hd.uploaded_by WHERE hd.hearing_id=$1 ORDER BY hd.created_at`,
      [req.params.id]
    );
    const witnesses = await pool.query(
      `SELECT * FROM witnesses WHERE hearing_id=$1 ORDER BY created_at`, [req.params.id]
    );
    const orders = await pool.query(
      `SELECT * FROM court_orders WHERE hearing_id=$1 ORDER BY created_at`, [req.params.id]
    );
    const fee = await pool.query(
      `SELECT * FROM hearing_fees WHERE hearing_id=$1`, [req.params.id]
    );

    return res.json({
      success: true,
      hearing:   h.rows[0],
      documents: docs.rows,
      witnesses: witnesses.rows,
      orders:    orders.rows,
      fee:       fee.rows[0] || null,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// PATCH /api/hearings/:id — advocate updates outcome after hearing
const updateHearing = async (req, res) => {
  const {
    outcome, actual_date, next_date,
    adjournment_reason, court_note
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE hearings SET
        outcome            = COALESCE($1, outcome),
        actual_date        = COALESCE($2, actual_date),
        next_date          = COALESCE($3, next_date),
        adjournment_reason = COALESCE($4, adjournment_reason),
        court_note         = COALESCE($5, court_note),
        updated_at         = NOW()
       WHERE id=$6
         AND created_by=$7
       RETURNING *`,
      [outcome, actual_date, next_date, adjournment_reason, court_note, req.params.id, req.user.id]
    );

    if (!result.rows.length)
      return res.status(404).json({ message: 'Hearing not found or not yours' });

    const h = result.rows[0];

    // If adjourned → auto-schedule next hearing
    if (outcome === 'adjourned' && next_date) {
      const hearing_number = await nextHearingNumber(h.case_id);
      await pool.query(
        `INSERT INTO hearings (case_id, hearing_number, hearing_type, scheduled_date, created_by)
         VALUES ($1,$2,$3,$4,$5)`,
        [h.case_id, hearing_number, h.hearing_type, next_date, req.user.id]
      );
      await notifyAll(h.case_id, {
        type:  'hearing_adjourned',
        title: `Hearing adjourned — next date: ${next_date}`,
        body:  adjournment_reason || 'Case adjourned to next date.',
        meta:  { caseId: h.case_id, nextDate: next_date },
      });
    } else if (outcome && outcome !== 'pending') {
      await notifyAll(h.case_id, {
        type:  `hearing_${outcome}`,
        title: `Hearing update: ${outcome.replace(/_/g, ' ')}`,
        body:  court_note || `Hearing outcome recorded: ${outcome}`,
        meta:  { caseId: h.case_id, hearingId: h.id },
      });
    }

    return res.json({ success: true, hearing: h });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { createHearing, getHearings, getHearing, updateHearing };