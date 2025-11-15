const { db } = require('../config/database');

/**
 * Mark attendance
 */
exports.markAttendance = (req, res) => {
  const { employee_id, date, check_in, check_out, status, leave_type } = req.body;

  // Calculate hours worked if check_in and check_out are provided
  let hours_worked = 0;
  let overtime_hours = 0;

  if (check_in && check_out) {
    const [inHour, inMin] = check_in.split(':').map(Number);
    const [outHour, outMin] = check_out.split(':').map(Number);
    const inMinutes = inHour * 60 + inMin;
    const outMinutes = outHour * 60 + outMin;
    hours_worked = (outMinutes - inMinutes) / 60;

    // Calculate overtime (more than 8 hours)
    if (hours_worked > 8) {
      overtime_hours = hours_worked - 8;
    }
  }

  db.run(
    `INSERT OR REPLACE INTO attendance 
     (employee_id, date, check_in, check_out, hours_worked, overtime_hours, status, leave_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [employee_id, date, check_in, check_out, hours_worked, overtime_hours, status || 'present', leave_type],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error marking attendance' });
      }

      res.json({
        message: 'Attendance marked successfully',
        attendance: {
          id: this.lastID,
          employee_id,
          date,
          hours_worked,
          overtime_hours,
          status
        }
      });
    }
  );
};

/**
 * Get attendance records for an employee
 */
exports.getAttendance = (req, res) => {
  const { employeeId } = req.params;
  const { start_date, end_date } = req.query;

  let query = 'SELECT * FROM attendance WHERE employee_id = ?';
  const params = [employeeId];

  if (start_date && end_date) {
    query += ' AND date >= ? AND date <= ?';
    params.push(start_date, end_date);
  }

  query += ' ORDER BY date DESC';

  db.all(query, params, (err, records) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({ attendance: records });
  });
};

/**
 * Get monthly attendance
 */
exports.getMonthlyAttendance = (req, res) => {
  const { employeeId, month, year } = req.params;

  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(month).padStart(2, '0')}-31`;

  db.all(
    `SELECT * FROM attendance 
     WHERE employee_id = ? AND date >= ? AND date <= ?
     ORDER BY date`,
    [employeeId, startDate, endDate],
    (err, records) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      const summary = {
        total_days: records.length,
        present_days: records.filter(r => r.status === 'present').length,
        absent_days: records.filter(r => r.status === 'absent').length,
        leave_days: records.filter(r => r.status === 'leave').length,
        total_hours: records.reduce((sum, r) => sum + (r.hours_worked || 0), 0),
        total_overtime: records.reduce((sum, r) => sum + (r.overtime_hours || 0), 0)
      };

      res.json({ attendance: records, summary });
    }
  );
};

/**
 * Apply for leave
 */
exports.applyLeave = (req, res) => {
  const { employee_id, leave_type, start_date, end_date, reason } = req.body;

  // Calculate days
  const start = new Date(start_date);
  const end = new Date(end_date);
  const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

  db.run(
    `INSERT INTO leave_records 
     (employee_id, leave_type, start_date, end_date, days, reason)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [employee_id, leave_type, start_date, end_date, days, reason],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error applying for leave' });
      }

      res.status(201).json({
        message: 'Leave application submitted successfully',
        leave: {
          id: this.lastID,
          employee_id,
          leave_type,
          start_date,
          end_date,
          days,
          status: 'pending'
        }
      });
    }
  );
};

/**
 * Get leave records
 */
exports.getLeaveRecords = (req, res) => {
  const { employeeId } = req.params;
  const { status } = req.query;

  let query = 'SELECT * FROM leave_records WHERE employee_id = ?';
  const params = [employeeId];

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY start_date DESC';

  db.all(query, params, (err, leaves) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({ leaves });
  });
};

