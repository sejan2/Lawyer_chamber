const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const upload    = require('../middleware/upload');
const authorize = require('../middleware/roles');
const { getAllAdvocates, updateAdvocateStatus, editAdvocateProfile, getAllUsers, deactivateUser, getDashboard } = require('../controllers/adminController');

router.use(protect, authorize('admin'));
router.get('/dashboard',               getDashboard);
router.get('/advocates',               getAllAdvocates);
router.patch('/advocates/:id',         updateAdvocateStatus);
router.put('/advocates/:id',           upload.single('photo'), editAdvocateProfile);
router.get('/users',                   getAllUsers);
router.patch('/users/:id/deactivate',  deactivateUser);
module.exports = router;
