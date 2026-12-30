const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/upload');
const { createCase, getMyCases, updateCaseStatus, getCaseById } = require('../controllers/caseController');
const { setPayment, getPayment, updatePaymentStatus }           = require('../controllers/paymentController');

router.use(protect);

router.post('/',                       authorize('user'),     upload.array('files', 5), createCase);
router.get('/my',                      getMyCases);
router.get('/:id',                     getCaseById);
router.patch('/:id/status',            authorize('advocate'), updateCaseStatus);
router.post('/:id/payment',            authorize('advocate'), setPayment);
router.get('/:id/payment',             getPayment);
router.patch('/:id/payment/status',    authorize('user'),     updatePaymentStatus);

module.exports = router;
