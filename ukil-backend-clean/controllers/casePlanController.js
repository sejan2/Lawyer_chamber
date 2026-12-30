const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');
const { CASE_STAGES, STAGE_BY_KEY } = require('../constants/caseStages');

// ── helpers ─────────────────────────────────────────────────────

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Sends the right response for an error thrown anywhere in a handler.
const fail = (res, err) => {
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.code === '22P02') return res.status(404).json({ message: 'Not found' }); // malformed UUID in the URL
  return res.status(500).json({ message: err.message });
};

// DATE columns are returned as 'YYYY-MM-DD' text so the browser never has to
// guess a timezone (node-pg would otherwise hand back a JS Date).
const STAGE_COLS = `
  id, plan_id, case_id, stage_key, title, description, has_hearing,
  to_char(hearing_date, 'YYYY-MM-DD') AS hearing_date,
  hearing_id, amount::float8 AS amount, stage_order, status, completed_at,
  (SELECT COUNT(*)::int FROM case_stage_updates u WHERE u.stage_id = case_plan_stages.id) AS update_count`;

const isValidDate = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const summarize = (stages) => {
  const completed = stages.filter((s) => s.status === 'completed').length;
  const current   = stages.find((s) => s.status !== 'completed') || null;
  return {
    total: stages.length,
    completed,
    total_amount: stages.reduce((sum, s) => sum + (s.amount || 0), 0),
    current_stage: current ? { id: current.id, title: current.title } : null,
  };
};

const getAccessibleCase = async (caseId, userId) => {
  const r = await pool.query(
    `SELECT c.* FROM cases c
     WHERE c.id=$1 AND (c.user_id=$2 OR c.advocate_id=$2
                        OR (SELECT role FROM users WHERE id=$2)='admin')`,
    [caseId, userId]
  );
  return r.rows[0] || null;
};

const loadPlan = async (caseId) => {
  const planRes = await pool.query(
    `SELECT id, note, sent_at, updated_at FROM case_plans WHERE case_id=$1`, [caseId]
  );
  if (!planRes.rows.length) return null;
  const stagesRes = await pool.query(
    `SELECT ${STAGE_COLS} FROM case_plan_stages
     WHERE plan_id=$1 ORDER BY stage_order ASC, created_at ASC`,
    [planRes.rows[0].id]
  );
  return { ...planRes.rows[0], stages: stagesRes.rows, summary: summarize(stagesRes.rows) };
};

// Validates and cleans the stages array sent by the advocate's form.
const normalizeStages = (input) => {
  if (!Array.isArray(input) || input.length === 0)
    throw httpError(400, 'Select at least one stage for the plan');
  if (input.length > CASE_STAGES.length)
    throw httpError(400, 'Too many stages');

  const seen = new Set();
  return input.map((raw, i) => {
    const key = raw && raw.stage_key;
    const meta = STAGE_BY_KEY[key];
    if (!meta) throw httpError(400, `Stage ${i + 1}: unknown stage`);
    if (seen.has(key)) throw httpError(400, `"${meta.label}" was added twice`);
    seen.add(key);

    const title = String(raw.title ?? '').trim() || meta.label;
    if (title.length > 200) throw httpError(400, `"${meta.label}": title is too long (max 200 characters)`);

    const description = String(raw.description ?? '').trim();

    const has_hearing = raw.has_hearing === true || raw.has_hearing === 'true';
    let hearing_date = null;
    if (has_hearing) {
      if (!isValidDate(raw.hearing_date))
        throw httpError(400, `"${title}": choose a valid hearing date, or turn the hearing off`);
      hearing_date = raw.hearing_date;
    }

    const amount = raw.amount === '' || raw.amount == null ? 0 : Number(raw.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 99999999)
      throw httpError(400, `"${title}": amount must be a number, 0 or more`);

    return { id: raw.id || null, stage_key: key, title, description, has_hearing, hearing_date, amount };
  });
};

// Removes a stage's linked hearing — but only if nothing has happened on it yet.
const dropHearing = async (client, hearingId) => {
  if (!hearingId) return;
  await client.query(
    `DELETE FROM hearings h
     WHERE h.id=$1 AND h.outcome='pending'
       AND NOT EXISTS (SELECT 1 FROM hearing_documents WHERE hearing_id=h.id)
       AND NOT EXISTS (SELECT 1 FROM witnesses         WHERE hearing_id=h.id)
       AND NOT EXISTS (SELECT 1 FROM court_orders      WHERE hearing_id=h.id)
       AND NOT EXISTS (SELECT 1 FROM hearing_fees      WHERE hearing_id=h.id)`,
    [hearingId]
  );
};

// A stage with a hearing date is mirrored as a real row in `hearings`, so it
// shows up in the advocate's "Upcoming hearings", the case summary, etc.
// Returns the hearing id to store on the stage (or null).
const syncHearing = async (client, { caseId, advocateId, prevHearingId, stage }) => {
  if (!stage.has_hearing) {
    await dropHearing(client, prevHearingId);
    return null;
  }
  const hearingType = STAGE_BY_KEY[stage.stage_key].hearing_type;

  if (prevHearingId) {
    const upd = await client.query(
      `UPDATE hearings SET scheduled_date=$1, hearing_type=$2, updated_at=NOW()
       WHERE id=$3 AND outcome='pending' RETURNING id`,
      [stage.hearing_date, hearingType, prevHearingId]
    );
    if (upd.rows.length) return prevHearingId;
    // Hearing already took place / was adjourned — leave it exactly as it is.
    const still = await client.query(`SELECT id FROM hearings WHERE id=$1`, [prevHearingId]);
    if (still.rows.length) return prevHearingId;
  }

  const next = await client.query(
    `SELECT COALESCE(MAX(hearing_number),0)+1 AS next FROM hearings WHERE case_id=$1`, [caseId]
  );
  const ins = await client.query(
    `INSERT INTO hearings (case_id, hearing_number, hearing_type, scheduled_date, court_note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [caseId, next.rows[0].next, hearingType, stage.hearing_date, `Stage: ${stage.title}`, advocateId]
  );
  return ins.rows[0].id;
};

// ── GET /api/case-stage-catalog ─────────────────────────────────
const getCatalog = (req, res) =>
  res.json({ success: true, stages: CASE_STAGES.map(({ key, label, bn }) => ({ key, label, bn })) });

// ── GET /api/cases/:id/plan ─────────────────────────────────────
// Client, advocate or admin. `plan` is null until the advocate sends one.
const getPlan = async (req, res) => {
  try {
    const c = await getAccessibleCase(req.params.id, req.user.id);
    if (!c) return res.status(404).json({ message: 'Case not found or access denied' });
    return res.json({ success: true, plan: await loadPlan(c.id) });
  } catch (err) { return fail(res, err); }
};

// ── PUT /api/cases/:id/plan  (advocate) ─────────────────────────
// Creates the plan, or updates + re-sends it. The body carries the whole plan:
//   { note, stages: [{ id?, stage_key, title, description, has_hearing, hearing_date, amount }] }
// Completed stages can't be changed or removed; everything else can.
const savePlan = async (req, res) => {
  const { id: caseId } = req.params;
  let client;
  try {
    const stages = normalizeStages(req.body.stages);
    const note   = String(req.body.note ?? '').trim();

    const caseRes = await pool.query(
      `SELECT * FROM cases WHERE id=$1 AND advocate_id=$2`, [caseId, req.user.id]
    );
    const c = caseRes.rows[0];
    if (!c) throw httpError(404, 'Case not found or not yours');
    if (!['approved', 'in_progress'].includes(c.status))
      throw httpError(400, 'Accept the case before sending a plan');

    client = await pool.connect();
    await client.query('BEGIN');

    const prior    = await client.query(`SELECT id FROM case_plans WHERE case_id=$1`, [caseId]);
    const isUpdate = prior.rows.length > 0;

    const planRes = await client.query(
      `INSERT INTO case_plans (case_id, note, created_by) VALUES ($1,$2,$3)
       ON CONFLICT (case_id) DO UPDATE SET note=EXCLUDED.note, sent_at=NOW(), updated_at=NOW()
       RETURNING *`,
      [caseId, note, req.user.id]
    );
    const plan = planRes.rows[0];

    const existingRes = await client.query(`SELECT * FROM case_plan_stages WHERE plan_id=$1`, [plan.id]);
    const existing    = new Map(existingRes.rows.map((s) => [s.id, s]));
    const incomingIds = new Set(stages.filter((s) => s.id).map((s) => s.id));

    for (const s of stages) {
      if (!s.id) continue;
      const prev = existing.get(s.id);
      if (!prev) throw httpError(400, 'Unknown stage in plan');
      if (prev.stage_key !== s.stage_key) throw httpError(400, 'A stage\'s type cannot be changed');
    }
    for (const s of existing.values()) {
      if (s.status === 'completed' && !incomingIds.has(s.id))
        throw httpError(400, `"${s.title}" is already completed and can't be removed`);
    }

    // Remove stages the advocate un-ticked.
    for (const s of existing.values()) {
      if (incomingIds.has(s.id)) continue;
      await dropHearing(client, s.hearing_id);
      await client.query(`DELETE FROM case_plan_stages WHERE id=$1`, [s.id]);
    }

    // Insert / update the rest, in the order sent.
    for (let i = 0; i < stages.length; i++) {
      const s     = stages[i];
      const order = i + 1;
      const prev  = s.id ? existing.get(s.id) : null;

      if (prev && prev.status === 'completed') {
        await client.query(`UPDATE case_plan_stages SET stage_order=$1 WHERE id=$2`, [order, prev.id]);
        continue;
      }

      const hearingId = await syncHearing(client, {
        caseId, advocateId: req.user.id, prevHearingId: prev ? prev.hearing_id : null, stage: s,
      });

      if (prev) {
        await client.query(
          `UPDATE case_plan_stages SET title=$1, description=$2, has_hearing=$3, hearing_date=$4,
                  hearing_id=$5, amount=$6, stage_order=$7, updated_at=NOW()
           WHERE id=$8`,
          [s.title, s.description, s.has_hearing, s.hearing_date, hearingId, s.amount, order, prev.id]
        );
      } else {
        await client.query(
          `INSERT INTO case_plan_stages
             (plan_id, case_id, stage_key, title, description, has_hearing, hearing_date, hearing_id, amount, stage_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [plan.id, caseId, s.stage_key, s.title, s.description, s.has_hearing, s.hearing_date, hearingId, s.amount, order]
        );
      }
    }

    await client.query(`UPDATE cases SET updated_at=NOW() WHERE id=$1`, [caseId]);
    await client.query('COMMIT');

    const total = stages.reduce((sum, s) => sum + s.amount, 0);
    await sendNotification({
      userId: c.user_id,
      type:   isUpdate ? 'case_plan_updated' : 'case_plan_sent',
      title:  isUpdate ? 'Case plan updated' : 'Case plan received',
      body:   `"${c.title}" — ${stages.length} stage${stages.length > 1 ? 's' : ''}, total ৳${total.toLocaleString()}`,
      meta:   { caseId },
    });

    return res.json({ success: true, plan: await loadPlan(caseId) });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    return fail(res, err);
  } finally {
    if (client) client.release();
  }
};

// ── PATCH /api/plan-stages/:stageId/status  (advocate) ──────────
// body: { status: 'completed' | 'pending' }
// Stages are completed one by one, in order. 'pending' re-opens the most
// recently completed stage (an undo for a mis-click).
const setStageStatus = async (req, res) => {
  const { stageId } = req.params;
  const { status }  = req.body;
  if (!['completed', 'pending'].includes(status))
    return res.status(400).json({ message: 'status must be completed or pending' });

  try {
    const r = await pool.query(
      `SELECT s.*, c.user_id, c.title AS case_title, c.status AS case_status
       FROM case_plan_stages s JOIN cases c ON c.id = s.case_id
       WHERE s.id=$1 AND c.advocate_id=$2`,
      [stageId, req.user.id]
    );
    const stage = r.rows[0];
    if (!stage) throw httpError(404, 'Stage not found or not yours');
    if (!['approved', 'in_progress'].includes(stage.case_status))
      throw httpError(400, 'This case is not active');

    if (stage.status !== status) {
      if (status === 'completed') {
        const blocker = await pool.query(
          `SELECT title FROM case_plan_stages
           WHERE plan_id=$1 AND stage_order < $2 AND status <> 'completed'
           ORDER BY stage_order LIMIT 1`,
          [stage.plan_id, stage.stage_order]
        );
        if (blocker.rows.length) throw httpError(400, `Complete "${blocker.rows[0].title}" first`);

        await pool.query(
          `UPDATE case_plan_stages SET status='completed', completed_at=NOW(), updated_at=NOW() WHERE id=$1`,
          [stage.id]
        );
        await pool.query(
          `UPDATE cases SET status = CASE WHEN status='approved' THEN 'in_progress' ELSE status END,
                  updated_at = NOW()
           WHERE id=$1`,
          [stage.case_id]
        );

        const prog = await pool.query(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE status='completed')::int AS done,
                  (SELECT title FROM case_plan_stages
                   WHERE plan_id=$1 AND status <> 'completed' ORDER BY stage_order LIMIT 1) AS next_title
           FROM case_plan_stages WHERE plan_id=$1`,
          [stage.plan_id]
        );
        const { total, done, next_title } = prog.rows[0];
        const allDone = done === total;
        await sendNotification({
          userId: stage.user_id,
          type:   'case_stage_completed',
          title:  allDone ? 'All stages completed' : `Stage completed: ${stage.title}`,
          body:   allDone
            ? `Every stage of "${stage.case_title}" is done.`
            : `"${stage.case_title}" — ${done} of ${total} stages done${next_title ? ` · Next: ${next_title}` : ''}`,
          meta:   { caseId: stage.case_id, stageId: stage.id },
        });
      } else {
        const later = await pool.query(
          `SELECT title FROM case_plan_stages
           WHERE plan_id=$1 AND stage_order > $2 AND status = 'completed'
           ORDER BY stage_order DESC LIMIT 1`,
          [stage.plan_id, stage.stage_order]
        );
        if (later.rows.length) throw httpError(400, `Re-open "${later.rows[0].title}" first`);

        await pool.query(
          `UPDATE case_plan_stages SET status='pending', completed_at=NULL, updated_at=NOW() WHERE id=$1`,
          [stage.id]
        );
        await pool.query(`UPDATE cases SET updated_at=NOW() WHERE id=$1`, [stage.case_id]);
        await sendNotification({
          userId: stage.user_id,
          type:   'case_stage_reopened',
          title:  `Stage re-opened: ${stage.title}`,
          body:   `"${stage.case_title}" — your advocate marked this stage as not yet complete.`,
          meta:   { caseId: stage.case_id, stageId: stage.id },
        });
      }
    }

    return res.json({ success: true, plan: await loadPlan(stage.case_id) });
  } catch (err) { return fail(res, err); }
};

// ── GET /api/tracking  (client or advocate) ─────────────────────
// Everything the "Case Tracking" sidebar page needs in one call: the user's
// accepted/active/closed cases, each with its plan stages and progress.
const getTracking = async (req, res) => {
  try {
    const col = req.user.role === 'advocate' ? 'c.advocate_id' : 'c.user_id';

    // case_number: the court's official number once the advocate has entered it,
    // otherwise a stable platform number like LC-2026-1007 (per-year running count).
    const casesRes = await pool.query(
      `WITH numbered AS (
         SELECT c.*,
                'LC-' || to_char(c.created_at, 'YYYY') || '-' ||
                lpad((1000 + ROW_NUMBER() OVER (
                        PARTITION BY date_part('year', c.created_at) ORDER BY c.created_at, c.id))::text, 4, '0')
                  AS generated_number
         FROM cases c
       )
       SELECT c.id, c.title, c.status, c.created_at, c.updated_at,
              COALESCE(NULLIF(ci.case_number, ''), c.generated_number) AS case_number,
              to_char(COALESCE(ci.filing_date, c.created_at::date), 'YYYY-MM-DD') AS filed_date,
              ci.court_name, ci.district AS court_district,
              cu.name AS user_name, adv.name AS advocate_name, ap.photo_url AS advocate_photo,
              nh.next_hearing_date, nh.next_hearing_type,
              (SELECT sender_role FROM case_stage_updates
               WHERE case_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_update_role
       FROM numbered c
       JOIN users cu  ON cu.id  = c.user_id
       JOIN users adv ON adv.id = c.advocate_id
       LEFT JOIN advocate_profiles ap ON ap.user_id = c.advocate_id
       LEFT JOIN case_court_info ci   ON ci.case_id = c.id
       LEFT JOIN LATERAL (
         SELECT to_char(h.scheduled_date, 'YYYY-MM-DD') AS next_hearing_date,
                h.hearing_type AS next_hearing_type
         FROM hearings h
         WHERE h.case_id = c.id AND h.outcome = 'pending' AND h.scheduled_date >= CURRENT_DATE
         ORDER BY h.scheduled_date ASC, h.hearing_number ASC
         LIMIT 1
       ) nh ON TRUE
       WHERE ${col} = $1 AND c.status IN ('approved','in_progress','closed')
       ORDER BY c.updated_at DESC`,
      [req.user.id]
    );

    const ids = casesRes.rows.map((r) => r.id);
    let plans = [];
    let stages = [];
    if (ids.length) {
      plans = (await pool.query(
        `SELECT case_id, note, sent_at FROM case_plans WHERE case_id = ANY($1::uuid[])`, [ids]
      )).rows;
      stages = (await pool.query(
        `SELECT ${STAGE_COLS} FROM case_plan_stages
         WHERE case_id = ANY($1::uuid[]) ORDER BY stage_order ASC, created_at ASC`, [ids]
      )).rows;
    }

    const planByCase = new Map(plans.map((p) => [p.case_id, p]));
    const stagesByCase = new Map();
    for (const s of stages) {
      if (!stagesByCase.has(s.case_id)) stagesByCase.set(s.case_id, []);
      stagesByCase.get(s.case_id).push(s);
    }

    const cases = casesRes.rows.map((c) => {
      const list = stagesByCase.get(c.id) || [];
      const p = planByCase.get(c.id);
      return {
        ...c,
        plan: p ? { note: p.note, sent_at: p.sent_at } : null,
        stages: list,
        summary: summarize(list),
      };
    });

    return res.json({ success: true, cases });
  } catch (err) { return fail(res, err); }
};

module.exports = { getCatalog, getPlan, savePlan, setStageStatus, getTracking };
