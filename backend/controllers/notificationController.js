const { db } = require('../config/database');
const { sendEmail, sendDeductionNotification } = require('../services/emailService');

/**
 * Send notification
 */
exports.sendNotification = async (req, res) => {
  const { user_id, employee_id, type, title, message } = req.body;

  db.run(
    `INSERT INTO notifications (user_id, employee_id, type, title, message)
     VALUES (?, ?, ?, ?, ?)`,
    [user_id, employee_id, type, title, message],
    async function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error creating notification' });
      }

      // Send email if employee_id is provided
      if (employee_id) {
        db.get('SELECT email FROM employees WHERE id = ?', [employee_id], async (err, employee) => {
          if (!err && employee) {
            await sendEmail(
              employee.email,
              title,
              `<p>${message}</p>`
            );
          }
        });
      }

      res.status(201).json({
        message: 'Notification sent successfully',
        notification: {
          id: this.lastID,
          user_id,
          employee_id,
          type,
          title,
          message
        }
      });
    }
  );
};

/**
 * Get user notifications
 */
exports.getNotifications = (req, res) => {
  const userId = req.user.id;
  const { read, limit = 50 } = req.query;

  let query = 'SELECT * FROM notifications WHERE user_id = ?';
  const params = [userId];

  if (read !== undefined) {
    query += ' AND read = ?';
    params.push(read === 'true' ? 1 : 0);
  }

  query += ' ORDER BY created_at DESC LIMIT ?';
  params.push(parseInt(limit));

  db.all(query, params, (err, notifications) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({ notifications });
  });
};

/**
 * Mark notification as read
 */
exports.markAsRead = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  db.run(
    'UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?',
    [id, userId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Notification not found' });
      }

      res.json({ message: 'Notification marked as read' });
    }
  );
};

/**
 * Mark all notifications as read
 */
exports.markAllAsRead = (req, res) => {
  const userId = req.user.id;

  db.run(
    'UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0',
    [userId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        message: 'All notifications marked as read',
        updated: this.changes
      });
    }
  );
};

