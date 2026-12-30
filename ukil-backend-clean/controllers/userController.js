const pool = require('../config/db');
const PRACTICE_AREAS = require('../constants/practiceAreas');

const browseAdvocates = async (req, res) => {
  const { area, practice, name, page = 1, limit = 12 } = req.query;
  const offset = (page - 1) * limit;
  const params = [];

  // 🔥 Must have BOTH account approved AND profile approved
  const conditions = [
    `ap.status = 'approved'`,
    `ap.profile_status = 'approved'`,
  ];

  if (area) {
    params.push(`%${area}%`);
    conditions.push(
      `(ap.location ILIKE $${params.length}
        OR ap.district ILIKE $${params.length}
        OR ap.division ILIKE $${params.length})`
    );
  }
  if (practice) {
    params.push(practice.toLowerCase());
    conditions.push(
      `$${params.length} = ANY(SELECT lower(unnest(ap.practice_areas)))`
    );
  }
  if (name) {
    params.push(`%${name}%`);
    conditions.push(`u.name ILIKE $${params.length}`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  try {
    const countRes = await pool.query(
      `SELECT COUNT(*)
       FROM advocate_profiles ap
       JOIN users u ON u.id = ap.user_id ${where}`,
      params
    );
    params.push(limit, offset);
    const result = await pool.query(
      `SELECT u.id, u.name, ap.photo_url, ap.designation,
              ap.location, ap.district, ap.division,
              ap.practice_areas, ap.bio,
              ap.experience_years, ap.court_name
       FROM advocate_profiles ap
       JOIN users u ON u.id = ap.user_id
       ${where}
       ORDER BY u.name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return res.json({
      success:   true,
      total:     parseInt(countRes.rows[0].count),
      page:      parseInt(page),
      advocates: result.rows,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/advocates/categories — the fixed practice-area taxonomy, plus any
// custom values an advocate has already entered that aren't in that list.
// Used both as the homepage filter chips and the advocate profile picker,
// so a category like "Tax Law" shows up even before anyone's picked it yet.
const getCategories = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT unnest(practice_areas) AS category FROM advocate_profiles`
    );
    const inUse = result.rows.map(r => r.category).filter(Boolean);
    const merged = Array.from(new Set([...PRACTICE_AREAS, ...inUse])).sort((a, b) =>
      a.localeCompare(b)
    );
    return res.json({ success: true, categories: merged });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const getAdvocateById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email,
              ap.designation, ap.photo_url, ap.bio,
              ap.location, ap.district, ap.division,
              ap.practice_areas, ap.experience_years,
              ap.court_name, ap.bar_number
       FROM advocate_profiles ap
       JOIN users u ON u.id = ap.user_id
       WHERE ap.user_id = $1 AND ap.status = 'approved' AND ap.profile_status = 'approved'`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Advocate not found' });
    return res.json({ success: true, advocate: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { browseAdvocates, getAdvocateById, getCategories };
