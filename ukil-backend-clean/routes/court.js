const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/upload');

const { setCourtInfo, getCourtInfo }           = require('../controllers/courtController');
const { createHearing, getHearings, getHearing, updateHearing } = require('../controllers/hearingController');
const { getCaseSummary }                       = require('../controllers/caseSummaryController');
const {
  uploadDocument, getCaseDocuments,
  addWitness, examineWitness,
  addOrder, getCaseOrders,
  addJudgment, getJudgment,
  fileAppeal,
  setHearingFee, payHearingFee,
} = require('../controllers/caseWorkflowController');

router.use(protect);

// ── CASE SUMMARY (one call = everything client needs) ──────────
router.get('/cases/:id/summary',      getCaseSummary);

// ── COURT INFO ─────────────────────────────────────────────────
router.post('/cases/:id/court',       authorize('advocate'), setCourtInfo);
router.get('/cases/:id/court',        getCourtInfo);

// ── HEARINGS ───────────────────────────────────────────────────
router.post('/cases/:id/hearings',    authorize('advocate'), createHearing);
router.get('/cases/:id/hearings',     getHearings);
router.get('/hearings/:id',           getHearing);
router.patch('/hearings/:id',         authorize('advocate'), updateHearing);

// ── DOCUMENTS ──────────────────────────────────────────────────
// Both advocate AND user can upload documents
router.post('/hearings/:id/documents',  upload.single('file'), uploadDocument);
router.get('/cases/:id/documents',      getCaseDocuments);

// ── WITNESSES ──────────────────────────────────────────────────
router.post('/hearings/:id/witnesses',   authorize('advocate'), upload.single('affidavit'), addWitness);
router.patch('/witnesses/:id',           authorize('advocate'), examineWitness);

// ── COURT ORDERS ───────────────────────────────────────────────
router.post('/hearings/:id/orders',      authorize('advocate'), upload.single('file'), addOrder);
router.get('/cases/:id/orders',          getCaseOrders);

// ── JUDGMENT ───────────────────────────────────────────────────
router.post('/cases/:id/judgment',       authorize('advocate'), upload.single('file'), addJudgment);
router.get('/cases/:id/judgment',        getJudgment);

// ── APPEAL ─────────────────────────────────────────────────────
router.post('/cases/:id/appeal',         fileAppeal);

// ── HEARING FEES ───────────────────────────────────────────────
router.post('/hearings/:id/fee',         authorize('advocate'), setHearingFee);
router.patch('/hearings/:id/fee/pay',    authorize('user'), payHearingFee);

module.exports = router;
