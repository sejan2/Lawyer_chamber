const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/upload');
const approvedAdvocate = require('../middleware/approvedAdvocate');
const { updateProfile, getMyProfile, getMyCases, getDashboard } = require('../controllers/advocateController');

router.use(protect, authorize('advocate', 'admin'), approvedAdvocate);
router.get('/profile',   getMyProfile);
router.put('/profile',   upload.single('photo'), updateProfile);
router.get('/cases',     getMyCases);
router.get('/dashboard', getDashboard);
module.exports = router;
