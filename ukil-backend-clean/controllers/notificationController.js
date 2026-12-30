const pool = require('../config/db');

const getNotifications = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50`, [req.user.id]
    );
    return res.json({ success: true, unread: result.rows.filter(n => !n.is_read).length, notifications: result.rows });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*) FROM notifications WHERE user_id=$1 AND is_read=FALSE`, [req.user.id]
    );
    return res.json({ success: true, unread: parseInt(result.rows[0].count) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const markRead = async (req, res) => {
  const { notification_id } = req.body;
  try {
    if (notification_id) {
      await pool.query(`UPDATE notifications SET is_read=TRUE WHERE id=$1 AND user_id=$2`, [notification_id, req.user.id]);
    } else {
      await pool.query(`UPDATE notifications SET is_read=TRUE WHERE user_id=$1`, [req.user.id]);
    }
    return res.json({ success: true, message: 'Marked as read' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const deleteNotification = async (req, res) => {
  try {
    await pool.query(`DELETE FROM notifications WHERE id=$1 AND user_id=$2`, [req.params.id, req.user.id]);
    return res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const clearAll = async (req, res) => {
  try {
    await pool.query(`DELETE FROM notifications WHERE user_id=$1`, [req.user.id]);
    return res.json({ success: true, message: 'All cleared' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { getNotifications, getUnreadCount, markRead, deleteNotification, clearAll };
