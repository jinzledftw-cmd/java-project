const { db } = require('../config/database');
const { calculatePayroll } = require('../services/salaryCalculator');
const { generatePayslipXML, savePayslipXML, generatePayrollLogXML, savePayrollLogXML, readXMLFile } = require('../services/xmlGenerator');
const { sendSalaryCreditNotification, sendPayslipNotification } = require('../services/emailService');
const path = require('path');
const fs = require('fs');

/**
 * Calculate payroll for an employee
 */
exports.calculatePayroll = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { month, year } = req.body;

    const currentDate = new Date();
    const payrollMonth = month || currentDate.getMonth() + 1;
    const payrollYear = year || currentDate.getFullYear();

    const payrollData = await calculatePayroll(parseInt(employeeId), payrollMonth, payrollYear);

    res.json({
      message: 'Payroll calculated successfully',
      payroll: payrollData
    });
  } catch (error) {
    console.error('Error calculating payroll:', error);
    res.status(500).json({ error: error.message || 'Error calculating payroll' });
  }
};

/**
 * Process payroll for an employee (save to database and generate XML)
 */
exports.processPayroll = async (req, res) => {
  try {
    const { employeeId, month, year } = req.body;
    const processedBy = req.user.id;

    const currentDate = new Date();
    const payrollMonth = month || currentDate.getMonth() + 1;
    const payrollYear = year || currentDate.getFullYear();

    // Check if payroll was processed within last 30 days
    const lastPayroll = await new Promise((resolve, reject) => {
      db.get(
        `SELECT processed_at FROM payroll 
         WHERE employee_id = ? 
         ORDER BY processed_at DESC LIMIT 1`,
        [employeeId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    if (lastPayroll && lastPayroll.processed_at) {
      const lastProcessedDate = new Date(lastPayroll.processed_at);
      const daysSinceLastPayment = Math.floor((new Date() - lastProcessedDate) / (1000 * 60 * 60 * 24));
      
      if (daysSinceLastPayment < 30) {
        const daysRemaining = 30 - daysSinceLastPayment;
        return res.status(403).json({ 
          error: `Payroll cannot be processed. Employee was paid ${daysSinceLastPayment} days ago. Please wait ${daysRemaining} more days.`,
          daysRemaining: daysRemaining
        });
      }
    }

    // Calculate payroll
    const payrollData = await calculatePayroll(parseInt(employeeId), payrollMonth, payrollYear);

    // Get employee details
    const employee = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM employees WHERE id = ?', [employeeId], (err, emp) => {
        if (err) reject(err);
        else resolve(emp);
      });
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Save to database
    db.run(
      `INSERT OR REPLACE INTO payroll 
       (employee_id, month, year, basic_salary, hra, transport_allowance, medical_allowance,
        overtime_pay, bonus, gross_salary, income_tax, pf_deduction, loan_deduction, 
        other_deductions, total_deductions, net_salary, working_days, present_days, 
        absent_days, leave_days, overtime_hours, status, processed_at, processed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payrollData.employee_id, payrollMonth, payrollYear,
        payrollData.basic_salary, payrollData.hra, payrollData.transport_allowance,
        payrollData.medical_allowance, payrollData.overtime_pay, payrollData.bonus,
        payrollData.gross_salary, payrollData.income_tax, payrollData.pf_deduction,
        payrollData.loan_deduction, payrollData.other_deductions, payrollData.total_deductions,
        payrollData.net_salary, payrollData.working_days, payrollData.present_days,
        payrollData.absent_days, payrollData.leave_days, payrollData.overtime_hours,
        'paid', new Date().toISOString(), processedBy
      ],
      async function(err) {
        if (err) {
          console.error('Error saving payroll:', err);
          return res.status(500).json({ error: 'Error saving payroll' });
        }

        try {
          // Generate and save payslip XML
          const payslipXML = await generatePayslipXML(payrollData, employee);
          const payslipPath = await savePayslipXML(payslipXML, employeeId, payrollMonth, payrollYear);

          // Generate and save payroll log XML
          const logXML = await generatePayrollLogXML(payrollData, employee, req.user.email);
          const logPath = await savePayrollLogXML(logXML, employeeId, payrollMonth, payrollYear);

          // Save log metadata to database
          db.run(
            `INSERT OR REPLACE INTO payroll_logs (employee_id, month, year, xml_file_path)
             VALUES (?, ?, ?, ?)`,
            [employeeId, payrollMonth, payrollYear, logPath]
          );

          // Send notifications
          const user = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM users WHERE employee_id = ?', [employeeId], (err, u) => {
              if (err) reject(err);
              else resolve(u);
            });
          });

          if (user) {
            await sendSalaryCreditNotification(employee.email, payrollData);
            await sendPayslipNotification(employee.email, payrollMonth, payrollYear);

            // Create notification record
            db.run(
              `INSERT INTO notifications (user_id, employee_id, type, title, message)
               VALUES (?, ?, ?, ?, ?)`,
              [
                user.id, employeeId, 'salary_credit',
                `Salary Credited - ${new Date(payrollYear, payrollMonth - 1).toLocaleString('default', { month: 'long' })} ${payrollYear}`,
                `Your salary of ₹${payrollData.net_salary.toFixed(2)} has been credited.`
              ]
            );
          }

          res.json({
            message: 'Payroll processed successfully',
            payroll: { ...payrollData, id: this.lastID },
            payslip_path: payslipPath,
            log_path: logPath
          });
        } catch (xmlError) {
          console.error('Error generating XML:', xmlError);
          res.status(500).json({ error: 'Error generating payslip XML' });
        }
      }
    );
  } catch (error) {
    console.error('Error processing payroll:', error);
    res.status(500).json({ error: error.message || 'Error processing payroll' });
  }
};

/**
 * Process payroll for all employees
 */
exports.processAllPayroll = async (req, res) => {
  try {
    const { month, year } = req.body;
    const currentDate = new Date();
    const payrollMonth = month || currentDate.getMonth() + 1;
    const payrollYear = year || currentDate.getFullYear();

    // Get all active employees
    db.all('SELECT id FROM employees WHERE status = ?', ['active'], async (err, employees) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      const results = [];
      const errors = [];

      for (const emp of employees) {
        try {
          const payrollData = await calculatePayroll(emp.id, payrollMonth, payrollYear);
          const employee = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM employees WHERE id = ?', [emp.id], (err, e) => {
              if (err) reject(err);
              else resolve(e);
            });
          });

          // Save to database
          await new Promise((resolve, reject) => {
            db.run(
              `INSERT OR REPLACE INTO payroll 
               (employee_id, month, year, basic_salary, hra, transport_allowance, medical_allowance,
                overtime_pay, bonus, gross_salary, income_tax, pf_deduction, loan_deduction, 
                other_deductions, total_deductions, net_salary, working_days, present_days, 
                absent_days, leave_days, overtime_hours, status, processed_at, processed_by)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                payrollData.employee_id, payrollMonth, payrollYear,
                payrollData.basic_salary, payrollData.hra, payrollData.transport_allowance,
                payrollData.medical_allowance, payrollData.overtime_pay, payrollData.bonus,
                payrollData.gross_salary, payrollData.income_tax, payrollData.pf_deduction,
                payrollData.loan_deduction, payrollData.other_deductions, payrollData.total_deductions,
                payrollData.net_salary, payrollData.working_days, payrollData.present_days,
                payrollData.absent_days, payrollData.leave_days, payrollData.overtime_hours,
                'paid', new Date().toISOString(), req.user.id
              ],
              async function(err) {
                if (err) {
                  reject(err);
                  return;
                }

                try {
                  // Generate XML files
                  const payslipXML = await generatePayslipXML(payrollData, employee);
                  await savePayslipXML(payslipXML, emp.id, payrollMonth, payrollYear);

                  const logXML = await generatePayrollLogXML(payrollData, employee, req.user.email);
                  const logPath = await savePayrollLogXML(logXML, emp.id, payrollMonth, payrollYear);

                  db.run(
                    `INSERT OR REPLACE INTO payroll_logs (employee_id, month, year, xml_file_path)
                     VALUES (?, ?, ?, ?)`,
                    [emp.id, payrollMonth, payrollYear, logPath]
                  );

                  results.push({ employee_id: emp.id, status: 'success' });
                  resolve();
                } catch (xmlErr) {
                  errors.push({ employee_id: emp.id, error: xmlErr.message });
                  resolve();
                }
              }
            );
          });
        } catch (error) {
          errors.push({ employee_id: emp.id, error: error.message });
        }
      }

      res.json({
        message: 'Bulk payroll processing completed',
        processed: results.length,
        errors: errors.length,
        results,
        errors
      });
    });
  } catch (error) {
    console.error('Error processing bulk payroll:', error);
    res.status(500).json({ error: error.message || 'Error processing bulk payroll' });
  }
};

/**
 * Get payroll history for an employee
 */
exports.getPayrollHistory = (req, res) => {
  const { employeeId } = req.params;
  const { limit = 12 } = req.query;

  db.all(
    `SELECT * FROM payroll 
     WHERE employee_id = ? 
     ORDER BY year DESC, month DESC 
     LIMIT ?`,
    [employeeId, limit],
    (err, payrolls) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({ payrolls });
    }
  );
};

/**
 * Get payslip XML
 */
exports.getPayslip = async (req, res) => {
  try {
    const { employeeId, month, year } = req.params;
    const filename = `payslip_${employeeId}_${year}_${String(month).padStart(2, '0')}.xml`;
    const filepath = path.join(__dirname, '../../xml/payslips', filename);

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Payslip not found' });
    }

    const xmlContent = fs.readFileSync(filepath, 'utf8');
    res.setHeader('Content-Type', 'application/xml');
    res.send(xmlContent);
  } catch (error) {
    console.error('Error reading payslip:', error);
    res.status(500).json({ error: 'Error reading payslip' });
  }
};

/**
 * Download payslip
 */
exports.downloadPayslip = async (req, res) => {
  try {
    const { employeeId, month, year } = req.params;
    const filename = `payslip_${employeeId}_${year}_${String(month).padStart(2, '0')}.xml`;
    const filepath = path.join(__dirname, '../../xml/payslips', filename);

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Payslip not found' });
    }

    res.download(filepath, filename);
  } catch (error) {
    console.error('Error downloading payslip:', error);
    res.status(500).json({ error: 'Error downloading payslip' });
  }
};

/**
 * Reset payroll lock for demo purposes (clears processed_at for all employees)
 */
exports.resetPayrollLock = (req, res) => {
  db.run(
    `UPDATE payroll SET processed_at = NULL WHERE processed_at IS NOT NULL`,
    function(err) {
      if (err) {
        console.error('Error resetting payroll lock:', err);
        return res.status(500).json({ error: 'Error resetting payroll lock' });
      }

      res.json({
        message: 'Payroll lock reset successfully for demo',
        affectedRows: this.changes
      });
    }
  );
};

