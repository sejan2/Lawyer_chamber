const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/upload');
const { getCatalog, getPlan, savePlan, setStageStatus, getTracking } = require('../controllers/casePlanController');
const { getStageUpdates, postStageUpdate, getCaseFiles }                = require('../controllers/stageUpdateController');
const { getUpcomingHearings, getMonitoring }                         = require('../controllers/overviewController');

// Turns multer's errors (wrong file type, too big, too many files) into a
// clean 400 instead of the generic 500 from the global error handler.
const uploadFiles = (req, res, next) =>
  upload.array('files', 5)(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'A file is too large (max 10 MB each)' : err.message;
    return res.status(400).json({ message });
  });

router.use(protect);

// ── Case plan ───────────────────────────────────────────────────
router.get('/case-stage-catalog',            getCatalog);
router.get('/tracking',                      authorize('user', 'advocate'), getTracking);
router.get('/cases/:id/plan',                getPlan);
router.put('/cases/:id/plan',                authorize('advocate'), savePlan);
router.patch('/plan-stages/:stageId/status', authorize('advocate'), setStageStatus);

// ── Updates + files against a stage ─────────────────────────────
router.get('/cases/:id/shared-files',         getCaseFiles);
router.get('/plan-stages/:stageId/updates',  getStageUpdates);
router.post('/plan-stages/:stageId/updates', authorize('user', 'advocate'), uploadFiles, postStageUpdate);

// ── Overviews ───────────────────────────────────────────────────
router.get('/upcoming-hearings',             getUpcomingHearings);
router.get('/admin/monitoring',              authorize('admin'), getMonitoring);

module.exports = router;
