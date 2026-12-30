const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

// ─────────────────────────────────────────────────────────────
// GET /api/admin/advocates?status=&profile_status=
// 🔥 Now returns profile_status + full profile fields
// ─────────────────────────────────────────────────────────────
const getAllAdvocates = async (req, res) => {
  try {
    const { status, profile_status } = req.query;

    let q = `
      SELECT u.id, u.name, u.email, u.created_at,
             ap.status, ap.profile_status, ap.designation,
             ap.location, ap.district, ap.division,
             ap.practice_areas, ap.bar_number, ap.phone,
             ap.photo_url, ap.bio, ap.experience_years, ap.court_name, ap.visiting_fee
      FROM users u
      JOIN advocate_profiles ap ON ap.user_id = u.id
      WHERE u.role = 'advocate'
    `;

    const params = [];
    if (status) {
      params.push(status);
      q += ` AND ap.status = $${params.length}`;
    }
    if (profile_status) {
      params.push(profile_status);
      q += ` AND ap.profile_status = $${params.length}`;
    }

    q += ` ORDER BY u.created_at DESC`;

    const result = await pool.query(q, params);
    return res.json({ success: true, advocates: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PATCH /api/admin/advocates/:id
// body: { status }          → account approval
// body: { profile_status }  → profile publish/reject
// 🔥 Handles both in one endpoint
// ─────────────────────────────────────────────────────────────
const updateAdvocateStatus = async (req, res) => {
  const { status, profile_status } = req.body;
  const valid = ['approved', 'rejected'];

  if (status && !valid.includes(status))
    return res.status(400).json({ message: 'status must be approved or rejected' });
  if (profile_status && !valid.includes(profile_status))
    return res.status(400).json({ message: 'profile_status must be approved or rejected' });
  if (!status && !profile_status)
    return res.status(400).json({ message: 'Provide status or profile_status' });

  try {
    let updateField, updateValue, notifType, notifTitle, notifBody;

    if (profile_status) {
      // 🔥 PROFILE approval
      updateField = 'profile_status';
      updateValue = profile_status;
      notifType   = `profile_${profile_status}`;
      notifTitle  = profile_status === 'approved'
        ? 'Profile published'
        : 'Profile rejected';
      notifBody   = profile_status === 'approved'
        ? 'Your profile is now visible to users on the platform.'
        : 'Your profile was rejected. Please update your details and resubmit.';
    } else {
      // ACCOUNT approval (existing behaviour)
      updateField = 'status';
      updateValue = status;
      notifType   = `advocate_${status}`;
      notifTitle  = status === 'approved' ? 'Account approved' : 'Account rejected';
      notifBody   = status === 'approved'
        ? 'Your advocate account is approved. You can now log in and set up your profile.'
        : 'Your account was rejected. Please contact admin.';
    }

    const result = await pool.query(
      `UPDATE advocate_profiles
       SET ${updateField} = $1, updated_at = NOW()
       WHERE user_id = $2
       RETURNING *`,
      [updateValue, req.params.id]
    );

    if (!result.rows.length)
      return res.status(404).json({ message: 'Advocate not found' });

    await sendNotification({
      userId: req.params.id,
      type:   notifType,
      title:  notifTitle,
      body:   notifBody,
      meta:   { [updateField]: updateValue },
    });

    return res.json({
      success: true,
      message: `${updateField} updated to ${updateValue}`,
      profile: result.rows[0],
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PUT /api/admin/advocates/:id  — admin edits advocate profile
// No change needed here
// ─────────────────────────────────────────────────────────────
const editAdvocateProfile = async (req, res) => {
  const {
    location, district, division, practice_areas,
    bio, experience_years, court_name, bar_number, phone, designation, publish
  } = req.body;

  // Accepts multipart (comma-separated) or JSON (array) practice areas.
  const areas = practice_areas
    ? (Array.isArray(practice_areas) ? practice_areas : String(practice_areas).split(',').map((s) => s.trim()).filter(Boolean))
    : undefined;
  const photo_url = req.file ? `/uploads/${req.file.filename}` : undefined;
  const rawFee = req.body.visiting_fee;
  let visiting_fee;
  if (rawFee !== undefined && rawFee !== null && String(rawFee).trim() !== '') {
    visiting_fee = Number(rawFee);
    if (!Number.isFinite(visiting_fee) || visiting_fee < 0 || visiting_fee > 99999999)
      return res.status(400).json({ message: 'Visiting fee must be a number, 0 or more' });
  }
  // publish=true puts the profile live on the homepage straight away (an admin's edit needs no second approval).
  const approve = publish === true || publish === 'true';

  try {
    const result = await pool.query(
      `UPDATE advocate_profiles SET
        location=COALESCE($1,location), district=COALESCE($2,district),
        division=COALESCE($3,division), practice_areas=COALESCE($4,practice_areas),
        bio=COALESCE($5,bio), experience_years=COALESCE($6,experience_years),
        court_name=COALESCE($7,court_name), bar_number=COALESCE($8,bar_number),
        phone=COALESCE($9,phone), designation=COALESCE($10,designation),
        photo_url=COALESCE($11,photo_url),
        visiting_fee=COALESCE($14,visiting_fee),
        status = CASE WHEN $13 THEN 'approved' ELSE status END,
        profile_status = CASE WHEN $13 THEN 'approved' ELSE profile_status END,
        updated_at=NOW()
       WHERE user_id=$12 RETURNING *`,
      [location, district, division, areas, bio,
       experience_years, court_name, bar_number, phone, designation,
       photo_url, req.params.id, approve, visiting_fee]
    );
    if (!result.rows.length)
      return res.status(404).json({ message: 'Advocate not found' });
    return res.json({ success: true, profile: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /api/admin/users — no change
// ─────────────────────────────────────────────────────────────
const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id,name,email,role,is_active,created_at
       FROM users ORDER BY created_at DESC`
    );
    return res.json({ success: true, users: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PATCH /api/admin/users/:id/deactivate — no change
// ─────────────────────────────────────────────────────────────
const deactivateUser = async (req, res) => {
  try {
    await pool.query(
      `UPDATE users SET is_active=FALSE WHERE id=$1`, [req.params.id]
    );
    return res.json({ success: true, message: 'User deactivated' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/dashboard — platform-wide stat cards for the admin dashboard.
const getDashboard = async (req, res) => {
  try {
    const [users, advocates, cases, revenue, caseStatus, pendingApprovals] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS count FROM users WHERE role='user'`),
      pool.query(`SELECT COUNT(*)::int AS count FROM advocate_profiles WHERE status='approved'`),
      pool.query(`SELECT COUNT(*)::int AS count FROM cases`),
      pool.query(`SELECT COALESCE(SUM(amount),0)::numeric AS total FROM payments WHERE status='paid'`),
      pool.query(`SELECT status, COUNT(*)::int AS count FROM cases GROUP BY status`),
      pool.query(
        `SELECT COUNT(*)::int AS count FROM advocate_profiles WHERE status='pending' OR profile_status='pending'`
      ),
    ]);

    const statusCounts = {};
    caseStatus.rows.forEach((r) => { statusCounts[r.status] = r.count; });

    return res.json({
      success: true,
      total_users: users.rows[0].count,
      total_advocates: advocates.rows[0].count,
      total_cases: cases.rows[0].count,
      revenue: Number(revenue.rows[0].total),
      case_status: statusCounts,
      pending_approvals: pendingApprovals.rows[0].count,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = {
  getAllAdvocates,
  updateAdvocateStatus,
  editAdvocateProfile,
  getAllUsers,
  deactivateUser,
  getDashboard,
};