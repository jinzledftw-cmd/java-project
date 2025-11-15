const { db } = require('../config/database');
const { calculateIncomeTax, calculateMonthlyTax, calculatePF, calculateProfessionalTax } = require('./taxCalculator');

/**
 * Calculate complete payroll for an employee for a given month/year
 * @param {number} employeeId - Employee ID
 * @param {number} month - Month (1-12)
 * @param {number} year - Year
 * @returns {Promise<Object>} Payroll calculation result
 */
function calculatePayroll(employeeId, month, year) {
  return new Promise((resolve, reject) => {
    // Get employee details
    db.get(
      'SELECT * FROM employees WHERE id = ?',
      [employeeId],
      (err, employee) => {
        if (err) {
          reject(err);
          return;
        }
        if (!employee) {
          reject(new Error('Employee not found'));
          return;
        }

        // Get attendance data for the month
        getAttendanceData(employeeId, month, year)
          .then(attendance => {
            // Get leave data
            return getLeaveData(employeeId, month, year)
              .then(leaves => {
                // Get loan deductions
                return getLoanDeductions(employeeId)
                  .then(loanDeduction => {
                    // Calculate all components
                    const result = performCalculation(
                      employee,
                      attendance,
                      leaves,
                      loanDeduction,
                      month,
                      year
                    );
                    resolve(result);
                  });
              });
          })
          .catch(reject);
      }
    );
  });
}

/**
 * Get attendance data for a month
 */
function getAttendanceData(employeeId, month, year) {
  return new Promise((resolve, reject) => {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-31`;

    db.all(
      `SELECT * FROM attendance 
       WHERE employee_id = ? AND date >= ? AND date <= ?`,
      [employeeId, startDate, endDate],
      (err, rows) => {
        if (err) {
          reject(err);
          return;
        }

        const workingDays = new Date(year, month, 0).getDate();
        const presentDays = rows.filter(r => r.status === 'present').length;
        const absentDays = rows.filter(r => r.status === 'absent').length;
        const leaveDays = rows.filter(r => r.status === 'leave').length;
        const totalOvertimeHours = rows.reduce((sum, r) => sum + (r.overtime_hours || 0), 0);

        resolve({
          records: rows,
          workingDays,
          presentDays,
          absentDays,
          leaveDays,
          totalOvertimeHours
        });
      }
    );
  });
}

/**
 * Get leave data for a month
 */
function getLeaveData(employeeId, month, year) {
  return new Promise((resolve, reject) => {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-31`;

    db.all(
      `SELECT * FROM leave_records 
       WHERE employee_id = ? AND status = 'approved' 
       AND ((start_date >= ? AND start_date <= ?) 
       OR (end_date >= ? AND end_date <= ?)
       OR (start_date <= ? AND end_date >= ?))`,
      [employeeId, startDate, endDate, startDate, endDate, startDate, endDate],
      (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      }
    );
  });
}

/**
 * Get active loan deductions
 */
function getLoanDeductions(employeeId) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT SUM(monthly_deduction) as total_deduction 
       FROM loans 
       WHERE employee_id = ? AND status = 'active'`,
      [employeeId],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row?.total_deduction || 0);
        }
      }
    );
  });
}

/**
 * Perform the actual salary calculation
 */
function performCalculation(employee, attendance, leaves, loanDeduction, month, year) {
  const basicSalary = employee.basic_salary;
  const hra = employee.hra || 0;
  const transportAllowance = employee.transport_allowance || 0;
  const medicalAllowance = employee.medical_allowance || 0;

  // Calculate prorated salary based on attendance
  const workingDays = attendance.workingDays;
  const presentDays = attendance.presentDays;
  const absentDays = attendance.absentDays;
  const leaveDays = attendance.leaveDays;
  const unpaidLeaveDays = leaves.filter(l => l.leave_type === 'unpaid').length;

  // Calculate daily rate
  const dailyRate = basicSalary / workingDays;
  
  // Adjust basic salary for unpaid leaves and absences
  const adjustedBasic = basicSalary - (absentDays * dailyRate) - (unpaidLeaveDays * dailyRate);
  
  // Adjust allowances proportionally
  const attendanceRatio = presentDays / workingDays;
  const adjustedHRA = hra * attendanceRatio;
  const adjustedTransport = transportAllowance * attendanceRatio;
  const adjustedMedical = medicalAllowance * attendanceRatio;

  // Calculate overtime pay (assuming overtime rate is 1.5x hourly rate)
  const hourlyRate = basicSalary / (workingDays * 8);
  const overtimePay = attendance.totalOvertimeHours * hourlyRate * 1.5;

  // Bonus (can be configured per employee or month)
  const bonus = 0; // Can be added based on performance or other criteria

  // Calculate gross salary
  const grossSalary = adjustedBasic + adjustedHRA + adjustedTransport + 
                      adjustedMedical + overtimePay + bonus;

  // Calculate deductions
  // Income tax (based on annual income)
  const annualGross = grossSalary * 12;
  const annualTax = calculateIncomeTax(annualGross);
  const monthlyTax = calculateMonthlyTax(annualTax);

  // PF deduction
  const pfDeduction = calculatePF(adjustedBasic, employee.pf_percentage || 12);

  // Professional tax
  const professionalTax = calculateProfessionalTax(grossSalary);

  // Loan deduction
  const loanDeductionAmount = loanDeduction || 0;

  // Other deductions
  const otherDeductions = 0; // Can be configured

  // Total deductions
  const totalDeductions = monthlyTax + pfDeduction + professionalTax + 
                          loanDeductionAmount + otherDeductions;

  // Net salary
  const netSalary = grossSalary - totalDeductions;

  return {
    employee_id: employee.id,
    month,
    year,
    basic_salary: Math.round(adjustedBasic),
    hra: Math.round(adjustedHRA),
    transport_allowance: Math.round(adjustedTransport),
    medical_allowance: Math.round(adjustedMedical),
    overtime_pay: Math.round(overtimePay),
    bonus: Math.round(bonus),
    gross_salary: Math.round(grossSalary),
    income_tax: Math.round(monthlyTax),
    pf_deduction: Math.round(pfDeduction),
    professional_tax: Math.round(professionalTax),
    loan_deduction: Math.round(loanDeductionAmount),
    other_deductions: Math.round(otherDeductions),
    total_deductions: Math.round(totalDeductions),
    net_salary: Math.round(netSalary),
    working_days: workingDays,
    present_days: presentDays,
    absent_days: absentDays,
    leave_days: leaveDays,
    overtime_hours: Math.round(attendance.totalOvertimeHours * 100) / 100
  };
}

module.exports = { calculatePayroll };

