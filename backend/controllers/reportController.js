const { db } = require('../config/database');

/**
 * Get salary expense report
 */
exports.getSalaryExpenseReport = (req, res) => {
  const { month, year, start_date, end_date } = req.query;

  let query = `
    SELECT 
      p.month,
      p.year,
      SUM(p.gross_salary) as total_gross,
      SUM(p.total_deductions) as total_deductions,
      SUM(p.net_salary) as total_net,
      COUNT(DISTINCT p.employee_id) as employee_count
    FROM payroll p
    WHERE 1=1
  `;
  const params = [];

  if (month && year) {
    query += ' AND p.month = ? AND p.year = ?';
    params.push(month, year);
  } else if (start_date && end_date) {
    query += ' AND (p.year * 100 + p.month) >= ? AND (p.year * 100 + p.month) <= ?';
    const start = parseInt(start_date.replace('-', ''));
    const end = parseInt(end_date.replace('-', ''));
    params.push(start, end);
  }

  query += ' GROUP BY p.month, p.year ORDER BY p.year DESC, p.month DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json({ report: rows });
  });
};

/**
 * Get departmental report
 */
exports.getDepartmentalReport = (req, res) => {
  const { month, year } = req.query;

  const currentDate = new Date();
  const reportMonth = month || currentDate.getMonth() + 1;
  const reportYear = year || currentDate.getFullYear();

  db.all(
    `SELECT 
      e.department,
      COUNT(DISTINCT p.employee_id) as employee_count,
      SUM(p.gross_salary) as total_gross,
      SUM(p.total_deductions) as total_deductions,
      SUM(p.net_salary) as total_net,
      AVG(p.net_salary) as avg_salary
    FROM payroll p
    JOIN employees e ON p.employee_id = e.id
    WHERE p.month = ? AND p.year = ?
    GROUP BY e.department
    ORDER BY total_net DESC`,
    [reportMonth, reportYear],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({ report: rows });
    }
  );
};

/**
 * Get employee summary report
 */
exports.getEmployeeSummary = (req, res) => {
  const { employeeId } = req.params;
  const { year } = req.query;

  const reportYear = year || new Date().getFullYear();

  // Get employee details
  db.get('SELECT * FROM employees WHERE id = ?', [employeeId], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Get payroll summary for the year
    db.all(
      `SELECT 
        month,
        gross_salary,
        total_deductions,
        net_salary,
        present_days,
        absent_days,
        leave_days,
        overtime_hours
      FROM payroll
      WHERE employee_id = ? AND year = ?
      ORDER BY month`,
      [employeeId, reportYear],
      (err, payrolls) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        const summary = {
          employee: {
            id: employee.id,
            employee_id: employee.employee_id,
            name: employee.name,
            department: employee.department,
            designation: employee.designation
          },
          year: reportYear,
          monthly_payrolls: payrolls,
          annual_summary: {
            total_gross: payrolls.reduce((sum, p) => sum + p.gross_salary, 0),
            total_deductions: payrolls.reduce((sum, p) => sum + p.total_deductions, 0),
            total_net: payrolls.reduce((sum, p) => sum + p.net_salary, 0),
            total_present_days: payrolls.reduce((sum, p) => sum + p.present_days, 0),
            total_absent_days: payrolls.reduce((sum, p) => sum + p.absent_days, 0),
            total_leave_days: payrolls.reduce((sum, p) => sum + p.leave_days, 0),
            total_overtime_hours: payrolls.reduce((sum, p) => sum + p.overtime_hours, 0)
          }
        };

        res.json({ summary });
      }
    );
  });
};

/**
 * Get tax compliance report
 */
exports.getTaxComplianceReport = (req, res) => {
  const { year } = req.query;
  const reportYear = year || new Date().getFullYear();

  db.all(
    `SELECT 
      e.employee_id,
      e.name,
      e.department,
      SUM(p.income_tax) as total_tax,
      SUM(p.pf_deduction) as total_pf,
      SUM(p.gross_salary * 12) as annual_gross
    FROM payroll p
    JOIN employees e ON p.employee_id = e.id
    WHERE p.year = ?
    GROUP BY p.employee_id
    ORDER BY total_tax DESC`,
    [reportYear],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({ report: rows });
    }
  );
};

