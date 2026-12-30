const pool = require('../config/db');

// '' / null / undefined -> undefined (leave unchanged); otherwise a non-negative number or an error string.
const parseFee = (raw) => {
  if (raw === undefined || raw === null || String(raw).trim() === '') return { value: undefined };
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 99999999) return { error: 'Visiting fee must be a number, 0 or more' };
  return { value: Math.round(n * 100) / 100 };
};

const updateProfile = async (req, res) => {
  const {
    location, district, division, practice_areas,
    bio, experience_years, court_name, bar_number, phone, designation
  } = req.body;
  const fee = parseFee(req.body.visiting_fee);
  if (fee.error) return res.status(400).json({ message: fee.error });

  const photo_url = req.file ? `/uploads/${req.file.filename}` : undefined;
  const areas = practice_areas
    ? (Array.isArray(practice_areas)
        ? practice_areas
        : practice_areas.split(',').map(s => s.trim()))
    : undefined;

  try {
    const result = await pool.query(
      `UPDATE advocate_profiles SET
        location=COALESCE($1,location),
        district=COALESCE($2,district),
        division=COALESCE($3,division),
        practice_areas=COALESCE($4,practice_areas),
        bio=COALESCE($5,bio),
        experience_years=COALESCE($6,experience_years),
        court_name=COALESCE($7,court_name),
        bar_number=COALESCE($8,bar_number),
        phone=COALESCE($9,phone),
        photo_url=COALESCE($10,photo_url),
        designation=COALESCE($11,designation),
        visiting_fee=COALESCE($13,visiting_fee),
        profile_status='approved',   -- edits by an approved advocate publish at once
        updated_at=NOW()
       WHERE user_id=$12 RETURNING *`,
      [location, district, division, areas, bio,
       experience_years, court_name, bar_number,
       phone, photo_url, designation, req.user.id, fee.value]
    );
    return res.json({ success: true, profile: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
const getMyProfile = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.name,u.email,ap.* FROM advocate_profiles ap
       JOIN users u ON u.id=ap.user_id WHERE ap.user_id=$1`,
      [req.user.id]
    );
    return res.json({ success: true, profile: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const getMyCases = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*,u.name AS user_name,u.email AS user_email
       FROM cases c JOIN users u ON u.id=c.user_id
       WHERE c.advocate_id=$1 ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    return res.json({ success: true, cases: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/advocates/me/dashboard — case counts by status, plus the
// nearest upcoming hearings across every one of this advocate's cases.
const getDashboard = async (req, res) => {
  try {
    const counts = await pool.query(
      `SELECT status, COUNT(*)::int AS count
       FROM cases WHERE advocate_id=$1 GROUP BY status`,
      [req.user.id]
    );
    const caseCounts = { pending: 0, approved: 0, rejected: 0, in_progress: 0, closed: 0 };
    counts.rows.forEach((r) => { caseCounts[r.status] = r.count; });

    const upcoming = await pool.query(
      `SELECT h.id, h.hearing_type, h.scheduled_date, h.hearing_number,
              c.id AS case_id, c.title AS case_title, u.name AS client_name
       FROM hearings h
       JOIN cases c ON c.id = h.case_id
       JOIN users u ON u.id = c.user_id
       WHERE c.advocate_id = $1 AND h.scheduled_date >= CURRENT_DATE AND h.outcome = 'pending'
       ORDER BY h.scheduled_date ASC
       LIMIT 5`,
      [req.user.id]
    );

    const totalCases = Object.values(caseCounts).reduce((a, b) => a + b, 0);

    return res.json({
      success: true,
      case_counts: { ...caseCounts, total: totalCases },
      upcoming_hearings: upcoming.rows,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { updateProfile, getMyProfile, getMyCases, getDashboard };
