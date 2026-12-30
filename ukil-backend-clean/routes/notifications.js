const express = require('express');
const router  = express.Router();
const protect = require('../middleware/auth');
const { getNotifications, getUnreadCount, markRead, deleteNotification, clearAll } = require('../controllers/notificationController');

router.use(protect);
router.get('/',             getNotifications);
router.get('/unread-count', getUnreadCount);
router.post('/read',        markRead);
router.delete('/clear',     clearAll);
router.delete('/:id',       deleteNotification);
module.exports = router;
