const pool             = require('../config/db');
const sendNotification = require('../utils/sendNotification');

const STAGE_LABELS = {
  finalize:'Finalize', filing:'Filing', consult:'Consult', advice:'Advice',
  review:'Review', evaluate:'Evaluate', strategy:'Strategy', prep:'Prep',
  evidence:'Evidence', doc_review:'Doc Review', research:'Research', other:'Other',
};

const notifyParties = async (case_id, payload) => {
  const c = await pool.query(`SELECT user_id, advocate_id FROM cases WHERE id=$1`, [case_id]);
  if (!c.rows.length) return;
  const { user_id, advocate_id } = c.rows[0];
  const admins = await pool.query(`SELECT id FROM users WHERE role='admin'`);
  const ids = [...new Set([user_id, advocate_id, ...admins.rows.map(a => a.id)])];
  for (const uid of ids) await sendNotification({ userId: uid, ...payload });
};

const getTimeline = async (req, res) => {
  const { id: case_id } = req.params;
  try {
    const access = await pool.query(
      `SELECT id FROM cases WHERE id=$1 AND (user_id=$2 OR advocate_id=$2 OR (SELECT role FROM users WHERE id=$2)='admin')`,
      [case_id, req.user.id]
    );
    if (!access.rows.length) return res.status(404).json({ message: 'Case not found or access denied' });

    const stages = await pool.query(
      `SELECT ts.*, u.name AS created_by_name FROM timeline_stages ts
       JOIN users u ON u.id=ts.created_by WHERE ts.case_id=$1 ORDER BY ts.stage_order ASC`,
      [case_id]
    );

    const stagesWithUpdates = await Promise.all(stages.rows.map(async (stage) => {
      const updates = await pool.query(
        `SELECT tu.*, u.name AS added_by_name, u.role AS added_by_role
         FROM timeline_updates tu JOIN users u ON u.id=tu.added_by
         WHERE tu.stage_id=$1 ORDER BY tu.created_at ASC`,
        [stage.id]
      );
      return { ...stage, updates: updates.rows };
    }));

    const feeStats = await pool.query(
      `SELECT COALESCE(SUM(fee_amount),0) AS total_fees,
              COUNT(*) FILTER (WHERE status='in_progress' AND fee_amount>0) AS pending_fee_stages
       FROM timeline_stages WHERE case_id=$1`,
      [case_id]
    );

    return res.json({ success: true, total_stages: stagesWithUpdates.length, fee_stats: feeStats.rows[0], timeline: stagesWithUpdates });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const addStage = async (req, res) => {
  const { stage_type, title, description, fee_amount, fee_note } = req.body;
  const { id: case_id } = req.params;
  if (!stage_type || !title) return res.status(400).json({ message: 'stage_type and title are required' });
  if (!STAGE_LABELS[stage_type]) return res.status(400).json({ message: `Invalid stage_type. Choose from: ${Object.keys(STAGE_LABELS).join(', ')}` });
  try {
    const caseCheck = await pool.query(`SELECT * FROM cases WHERE id=$1 AND advocate_id=$2 AND status IN ('approved','in_progress')`, [case_id, req.user.id]);
    if (!caseCheck.rows.length) return res.status(404).json({ message: 'Approved case not found or not yours' });
    const orderRes = await pool.query(`SELECT COALESCE(MAX(stage_order),0)+1 AS next FROM timeline_stages WHERE case_id=$1`, [case_id]);
    const result = await pool.query(
      `INSERT INTO timeline_stages (case_id,stage_type,title,description,fee_amount,fee_note,stage_order,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [case_id, stage_type, title, description, fee_amount||0, fee_note, orderRes.rows[0].next, req.user.id]
    );
    const stage = result.rows[0];
    let notifBody = title;
    if (fee_amount && parseFloat(fee_amount) > 0) notifBody += ` — Fee: ${fee_amount}${fee_note ? ' ('+fee_note+')' : ''}`;
    await notifyParties(case_id, { type:'timeline_stage_added', title:`New stage: ${STAGE_LABELS[stage_type]}`, body:notifBody, meta:{ caseId:case_id, stageId:stage.id, stage_type, fee_amount } });
    return res.status(201).json({ success:true, stage });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const updateStage = async (req, res) => {
  const { title, description, status, fee_amount, fee_note } = req.body;
  const { stageId } = req.params;
  try {
    const result = await pool.query(
      `UPDATE timeline_stages SET title=COALESCE($1,title), description=COALESCE($2,description),
       status=COALESCE($3,status), fee_amount=COALESCE($4,fee_amount), fee_note=COALESCE($5,fee_note),
       updated_at=NOW() WHERE id=$6 AND created_by=$7 RETURNING *`,
      [title, description, status, fee_amount, fee_note, stageId, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Stage not found or not yours' });
    const stage = result.rows[0];
    if (status === 'completed') {
      await notifyParties(stage.case_id, { type:'timeline_stage_completed', title:`Stage completed: ${STAGE_LABELS[stage.stage_type]}`, body:stage.title, meta:{ caseId:stage.case_id, stageId:stage.id } });
    }
    return res.json({ success:true, stage });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const reorderStage = async (req, res) => {
  const { direction } = req.body;
  const { stageId } = req.params;
  if (!['up','down'].includes(direction)) return res.status(400).json({ message: 'direction must be up or down' });
  try {
    const stageRes = await pool.query(`SELECT * FROM timeline_stages WHERE id=$1 AND created_by=$2`, [stageId, req.user.id]);
    if (!stageRes.rows.length) return res.status(404).json({ message: 'Stage not found' });
    const stage = stageRes.rows[0];
    const targetOrder = direction === 'up' ? stage.stage_order-1 : stage.stage_order+1;
    const swapRes = await pool.query(`SELECT * FROM timeline_stages WHERE case_id=$1 AND stage_order=$2`, [stage.case_id, targetOrder]);
    if (!swapRes.rows.length) return res.status(400).json({ message: `Cannot move ${direction} — already at edge` });
    const swap = swapRes.rows[0];
    await pool.query(`UPDATE timeline_stages SET stage_order=$1, updated_at=NOW() WHERE id=$2`, [targetOrder, stage.id]);
    await pool.query(`UPDATE timeline_stages SET stage_order=$1, updated_at=NOW() WHERE id=$2`, [stage.stage_order, swap.id]);
    return res.json({ success:true, message:`Stage moved ${direction}` });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const deleteStage = async (req, res) => {
  try {
    const result = await pool.query(`DELETE FROM timeline_stages WHERE id=$1 AND created_by=$2 RETURNING case_id`, [req.params.stageId, req.user.id]);
    if (!result.rows.length) return res.status(404).json({ message: 'Stage not found or not yours' });
    return res.json({ success:true, message:'Stage deleted' });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const addUpdate = async (req, res) => {
  const { note } = req.body;
  const { stageId } = req.params;
  const file_url  = req.file ? `/uploads/${req.file.filename}` : null;
  const file_name = req.file ? req.file.originalname : null;
  if (!note && !file_url) return res.status(400).json({ message: 'note or file is required' });
  try {
    const stageRes = await pool.query(
      `SELECT ts.*, c.user_id, c.advocate_id FROM timeline_stages ts JOIN cases c ON c.id=ts.case_id WHERE ts.id=$1`, [stageId]
    );
    if (!stageRes.rows.length) return res.status(404).json({ message: 'Stage not found' });
    const stage = stageRes.rows[0];
    if (req.user.id !== stage.user_id && req.user.id !== stage.advocate_id && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Access denied' });
    const result = await pool.query(
      `INSERT INTO timeline_updates (stage_id,case_id,note,file_url,file_name,added_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [stageId, stage.case_id, note||'', file_url, file_name, req.user.id]
    );
    await pool.query(`UPDATE timeline_stages SET updated_at=NOW() WHERE id=$1`, [stageId]);
    const sender = await pool.query(`SELECT name, role FROM users WHERE id=$1`, [req.user.id]);
    const s = sender.rows[0];
    await notifyParties(stage.case_id, {
      type:'timeline_update', title:`Update in: ${STAGE_LABELS[stage.stage_type]}`,
      body:`${s.name}: ${note || (file_name ? 'Sent a file: '+file_name : 'Sent a file')}`,
      meta:{ caseId:stage.case_id, stageId, updateId:result.rows[0].id }
    });
    return res.status(201).json({ success:true, update:result.rows[0] });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

const deleteUpdate = async (req, res) => {
  try {
    await pool.query(`DELETE FROM timeline_updates WHERE id=$1 AND added_by=$2`, [req.params.updateId, req.user.id]);
    return res.json({ success:true, message:'Update deleted' });
  } catch (err) { return res.status(500).json({ message: err.message }); }
};

module.exports = { getTimeline, addStage, updateStage, reorderStage, deleteStage, addUpdate, deleteUpdate };
