const pool = require('../config/db');

// Blocks an advocate whose account the admin hasn't approved yet. Admins and other roles pass.
// (Login lets a pending advocate in so the app can show the waiting screen, so APIs must enforce this.)
module.exports = async (req, res, next) => {
  if (req.user?.role !== 'advocate') return next();
  try {
    const r = await pool.query(`SELECT status FROM advocate_profiles WHERE user_id=$1`, [req.user.id]);
    if (r.rows[0]?.status === 'approved') return next();
    return res.status(403).json({ message: 'Your advocate account is waiting for admin approval.', code: 'ADVOCATE_NOT_APPROVED' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
