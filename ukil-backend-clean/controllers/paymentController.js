const pool = require('../config/db');

const setPayment = async (req, res) => {
  const { amount, method, account_number, instructions } = req.body;
  try {
    const caseRes = await pool.query(
      `SELECT * FROM cases WHERE id=$1 AND advocate_id=$2 AND status='approved'`,
      [req.params.id, req.user.id]
    );
    if (!caseRes.rows.length)
      return res.status(404).json({ message: 'Approved case not found' });
    const c = caseRes.rows[0];
    const result = await pool.query(
      `INSERT INTO payments (case_id,advocate_id,user_id,amount,method,account_number,instructions)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (case_id) DO UPDATE SET
         amount=EXCLUDED.amount, method=EXCLUDED.method,
         account_number=EXCLUDED.account_number, instructions=EXCLUDED.instructions, updated_at=NOW()
       RETURNING *`,
      [req.params.id, req.user.id, c.user_id, amount, method, account_number, instructions]
    );
    return res.json({ success: true, payment: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const getPayment = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*,c.title AS case_title,c.status AS case_status
       FROM payments p JOIN cases c ON c.id=p.case_id
       WHERE p.case_id=$1 AND (p.user_id=$2 OR p.advocate_id=$2 OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Payment not found or case not approved yet' });
    return res.json({ success: true, payment: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const updatePaymentStatus = async (req, res) => {
  const { status } = req.body;
  if (!['paid','refunded'].includes(status))
    return res.status(400).json({ message: 'status must be paid or refunded' });
  try {
    const result = await pool.query(
      `UPDATE payments SET status=$1,updated_at=NOW() WHERE case_id=$2 AND user_id=$3 RETURNING *`,
      [status, req.params.id, req.user.id]
    );
    return res.json({ success: true, payment: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { setPayment, getPayment, updatePaymentStatus };
