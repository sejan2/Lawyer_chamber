const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/upload');

const {
  getTimeline, addStage, updateStage, reorderStage, deleteStage,
  addUpdate, deleteUpdate,
} = require('../controllers/timelineController');

const {
  getChat, sendMessage, getUnreadCount, deleteMessage, getAllCaseDocuments,
} = require('../controllers/chatController');

router.use(protect);

// ── TIMELINE STAGES ────────────────────────────────────────────
router.get('/cases/:id/timeline',           getTimeline);
router.post('/cases/:id/timeline',          authorize('advocate'), addStage);
router.patch('/timeline/:stageId',          authorize('advocate'), updateStage);
router.patch('/timeline/:stageId/reorder',  authorize('advocate'), reorderStage);
router.delete('/timeline/:stageId',         authorize('advocate'), deleteStage);

// ── STAGE UPDATES (both advocate and user can add updates/files)
router.post('/timeline/:stageId/updates',   upload.single('file'), addUpdate);
router.delete('/timeline/updates/:updateId', deleteUpdate);

// ── CHAT ───────────────────────────────────────────────────────
router.get('/cases/:id/chat',               getChat);
router.get('/cases/:id/chat/unread',        getUnreadCount);
router.post('/cases/:id/chat',              upload.single('file'), sendMessage);
router.delete('/chat/:messageId',           deleteMessage);

// ── ALL DOCUMENTS (initial + timeline + chat files) ────────────
router.get('/cases/:id/all-documents',      getAllCaseDocuments);

module.exports = router;
