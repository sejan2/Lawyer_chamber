const pool = require('../config/db');

// GET /api/cases/:id/summary
// Returns everything the client needs to know about their case in ONE call
const getCaseSummary = async (req, res) => {
  const { id: case_id } = req.params;
  const user_id = req.user.id;

  try {
    // ── 1. Case basic info ─────────────────────────────────────
    const caseResult = await pool.query(
      `SELECT c.*,
              adv.name        AS advocate_name,
              adv.email       AS advocate_email,
              ap.phone        AS advocate_phone,
              ap.photo_url    AS advocate_photo,
              ap.court_name   AS advocate_court,
              ap.practice_areas,
              u.name          AS user_name,
              u.email         AS user_email
       FROM cases c
       JOIN users adv ON adv.id = c.advocate_id
       JOIN users u   ON u.id   = c.user_id
       LEFT JOIN advocate_profiles ap ON ap.user_id = c.advocate_id
       WHERE c.id = $1
         AND (c.user_id = $2 OR c.advocate_id = $2
              OR (SELECT role FROM users WHERE id = $2) = 'admin')`,
      [case_id, user_id]
    );

    if (!caseResult.rows.length) {
      return res.status(404).json({ message: 'Case not found or access denied' });
    }

    const caseData = caseResult.rows[0];

    // ── 2. Court info ─────────────────────────────────────────
    const courtResult = await pool.query(
      `SELECT * FROM case_court_info WHERE case_id = $1`, [case_id]
    );

    // ── 3. Hearing stats + next upcoming hearing ──────────────
    const hearingStats = await pool.query(
      `SELECT
         COUNT(*)                                                   AS total_hearings,
         COUNT(*) FILTER (WHERE outcome = 'adjourned')             AS total_adjourned,
         COUNT(*) FILTER (WHERE outcome = 'pending')               AS upcoming_count,
         MIN(scheduled_date) FILTER (WHERE outcome = 'pending'
           AND scheduled_date >= CURRENT_DATE)                     AS next_hearing_date
       FROM hearings WHERE case_id = $1`,
      [case_id]
    );

    const nextHearing = await pool.query(
      `SELECT * FROM hearings
       WHERE case_id = $1
         AND outcome = 'pending'
         AND scheduled_date >= CURRENT_DATE
       ORDER BY scheduled_date ASC
       LIMIT 1`,
      [case_id]
    );

    const lastHearing = await pool.query(
      `SELECT * FROM hearings
       WHERE case_id = $1
       ORDER BY hearing_number DESC
       LIMIT 1`,
      [case_id]
    );

    // ── 4. Documents count ────────────────────────────────────
    const docsCount = await pool.query(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE uploader_role = 'user')     AS user_docs,
              COUNT(*) FILTER (WHERE uploader_role = 'advocate') AS advocate_docs
       FROM hearing_documents WHERE case_id = $1`,
      [case_id]
    );

    // Recent documents (last 3)
    const recentDocs = await pool.query(
      `SELECT hd.id, hd.title, hd.doc_type, hd.file_url, hd.created_at,
              u.name AS uploader_name, hd.uploader_role
       FROM hearing_documents hd
       JOIN users u ON u.id = hd.uploaded_by
       WHERE hd.case_id = $1
       ORDER BY hd.created_at DESC LIMIT 3`,
      [case_id]
    );

    // ── 5. Latest court order ─────────────────────────────────
    const latestOrder = await pool.query(
      `SELECT * FROM court_orders WHERE case_id = $1
       ORDER BY created_at DESC LIMIT 1`,
      [case_id]
    );

    // ── 6. Pending fees ───────────────────────────────────────
    const pendingFees = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'unpaid')  AS unpaid_count,
         SUM(amount) FILTER (WHERE status = 'unpaid') AS unpaid_total,
         SUM(amount) FILTER (WHERE status = 'paid')   AS paid_total
       FROM hearing_fees WHERE case_id = $1`,
      [case_id]
    );

    const caseFee = await pool.query(
      `SELECT * FROM payments WHERE case_id = $1`, [case_id]
    );

    // ── 7. Judgment ───────────────────────────────────────────
    const judgment = await pool.query(
      `SELECT * FROM judgments WHERE case_id = $1`, [case_id]
    );

    // ── 8. Witnesses count ────────────────────────────────────
    const witnesses = await pool.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE side = 'plaintiff') AS plaintiff_witnesses,
         COUNT(*) FILTER (WHERE side = 'defendant') AS defendant_witnesses,
         COUNT(*) FILTER (WHERE examined = TRUE)    AS examined
       FROM witnesses WHERE case_id = $1`,
      [case_id]
    );

    // ── 9. Unread notifications for this case ─────────────────
    const unreadNotifs = await pool.query(
      `SELECT COUNT(*) AS unread
       FROM notifications
       WHERE user_id = $1
         AND is_read = FALSE
         AND meta->>'caseId' = $2`,
      [user_id, case_id]
    );

    // ── Build response ────────────────────────────────────────
    const stats = hearingStats.rows[0];
    const fees  = pendingFees.rows[0];

    return res.json({
      success: true,
      summary: {

        // Basic case info
        case: {
          id:           caseData.id,
          title:        caseData.title,
          description:  caseData.description,
          status:       caseData.status,
          files:        caseData.files,
          created_at:   caseData.created_at,
          updated_at:   caseData.updated_at,
        },

        // Advocate info
        advocate: {
          id:             caseData.advocate_id,
          name:           caseData.advocate_name,
          email:          caseData.advocate_email,
          phone:          caseData.advocate_phone,
          photo:          caseData.advocate_photo,
          court:          caseData.advocate_court,
          practice_areas: caseData.practice_areas,
        },

        // Court details (set after arzi filing)
        court: courtResult.rows[0] || null,

        // Hearing overview
        hearings: {
          total:           parseInt(stats.total_hearings),
          adjourned:       parseInt(stats.total_adjourned),
          upcoming:        parseInt(stats.upcoming_count),
          next_hearing:    nextHearing.rows[0] || null,
          last_hearing:    lastHearing.rows[0] || null,
        },

        // Documents
        documents: {
          total:         parseInt(docsCount.rows[0].total),
          user_uploaded: parseInt(docsCount.rows[0].user_docs),
          adv_uploaded:  parseInt(docsCount.rows[0].advocate_docs),
          recent:        recentDocs.rows,
        },

        // Witnesses
        witnesses: {
          total:              parseInt(witnesses.rows[0].total),
          plaintiff_witnesses: parseInt(witnesses.rows[0].plaintiff_witnesses),
          defendant_witnesses: parseInt(witnesses.rows[0].defendant_witnesses),
          examined:           parseInt(witnesses.rows[0].examined),
        },

        // Latest court order (urgent info)
        latest_order: latestOrder.rows[0] || null,

        // Fees
        fees: {
          case_fee:      caseFee.rows[0] || null,
          unpaid_hearing_fees:   parseInt(fees.unpaid_count  || 0),
          unpaid_total:          parseFloat(fees.unpaid_total || 0),
          total_paid:            parseFloat(fees.paid_total   || 0),
        },

        // Judgment (null until delivered)
        judgment: judgment.rows[0] || null,

        // Unread notifications for this case
        unread_notifications: parseInt(unreadNotifs.rows[0].unread),
      }
    });

  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { getCaseSummary };
