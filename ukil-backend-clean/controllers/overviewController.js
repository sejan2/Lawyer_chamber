const pool = require('../config/db');

// ── GET /api/upcoming-hearings ──────────────────────────────────
// Pending hearings from today onward — the client's own, the advocate's own,
// or (admin) everyone's — soonest first.
const getUpcomingHearings = async (req, res) => {
  try {
    const scope =
      req.user.role === 'admin'    ? 'TRUE' :
      req.user.role === 'advocate' ? 'c.advocate_id = $1' :
                                     'c.user_id = $1';
    const params = req.user.role === 'admin' ? [] : [req.user.id];

    const r = await pool.query(
      `SELECT h.id, h.hearing_number, h.hearing_type, h.court_note,
              to_char(h.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
              c.id AS case_id, c.title AS case_title,
              cu.name AS client_name, adv.name AS advocate_name
       FROM hearings h
       JOIN cases c   ON c.id   = h.case_id
       JOIN users cu  ON cu.id  = c.user_id
       JOIN users adv ON adv.id = c.advocate_id
       WHERE h.outcome = 'pending' AND h.scheduled_date >= CURRENT_DATE AND ${scope}
       ORDER BY h.scheduled_date ASC, h.hearing_number ASC
       LIMIT 200`,
      params
    );
    return res.json({ success: true, hearings: r.rows });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

// ── GET /api/admin/monitoring  (admin) ──────────────────────────
// Every case on the platform with its plan progress, for the Monitoring page.
const getMonitoring = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT c.id, c.title, c.status, c.created_at, c.updated_at,
              cu.name AS user_name, adv.name AS advocate_name,
              COALESCE(ps.total, 0)     AS stages_total,
              COALESCE(ps.completed, 0) AS stages_completed,
              COALESCE(ps.amount, 0)    AS total_amount,
              ps.current_title,
              nh.next_hearing_date
       FROM cases c
       JOIN users cu  ON cu.id  = c.user_id
       JOIN users adv ON adv.id = c.advocate_id
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COALESCE(SUM(amount), 0)::float8 AS amount,
                (SELECT title FROM case_plan_stages
                 WHERE case_id = c.id AND status <> 'completed' ORDER BY stage_order LIMIT 1) AS current_title
         FROM case_plan_stages WHERE case_id = c.id
       ) ps ON TRUE
       LEFT JOIN LATERAL (
         SELECT to_char(MIN(h.scheduled_date), 'YYYY-MM-DD') AS next_hearing_date
         FROM hearings h
         WHERE h.case_id = c.id AND h.outcome = 'pending' AND h.scheduled_date >= CURRENT_DATE
       ) nh ON TRUE
       ORDER BY c.updated_at DESC
       LIMIT 500`
    );

    const counts = { total: r.rows.length, pending: 0, approved: 0, in_progress: 0, closed: 0, rejected: 0 };
    r.rows.forEach((c) => { if (c.status in counts) counts[c.status] += 1; });

    return res.json({ success: true, counts, cases: r.rows });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

module.exports = { getUpcomingHearings, getMonitoring };
