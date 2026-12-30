const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

// POST /api/cases/:id/court — advocate sets court info after filing arzi
const setCourtInfo = async (req, res) => {
  const { court_name, court_number, judge_name, case_number, filing_date, case_type, district, notes } = req.body;
  const { id: case_id } = req.params;

  try {
    const caseCheck = await pool.query(
      `SELECT * FROM cases WHERE id=$1 AND advocate_id=$2 AND status='approved'`,
      [case_id, req.user.id]
    );
    if (!caseCheck.rows.length)
      return res.status(404).json({ message: 'Approved case not found or not yours' });

    const result = await pool.query(
      `INSERT INTO case_court_info
        (case_id, court_name, court_number, judge_name, case_number, filing_date, case_type, district, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (case_id) DO UPDATE SET
         court_name=EXCLUDED.court_name, court_number=EXCLUDED.court_number,
         judge_name=EXCLUDED.judge_name, case_number=EXCLUDED.case_number,
         filing_date=EXCLUDED.filing_date, case_type=EXCLUDED.case_type,
         district=EXCLUDED.district, notes=EXCLUDED.notes, updated_at=NOW()
       RETURNING *`,
      [case_id, court_name, court_number, judge_name, case_number, filing_date, case_type, district, notes]
    );

    const c = caseCheck.rows[0];
    await sendNotification({
      userId: c.user_id,
      type: 'court_assigned',
      title: 'Case filed at court',
      body: `Your case has been filed at ${court_name}. Case no: ${case_number}`,
      meta: { caseId: case_id, case_number, court_name },
    });

    return res.status(201).json({ success: true, court_info: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/cases/:id/court
const getCourtInfo = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ci.*, c.title AS case_title, c.status AS case_status
       FROM case_court_info ci JOIN cases c ON c.id=ci.case_id
       WHERE ci.case_id=$1
         AND (c.user_id=$2 OR c.advocate_id=$2
              OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length)
      return res.status(404).json({ message: 'Court info not found' });
    return res.json({ success: true, court_info: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { setCourtInfo, getCourtInfo };