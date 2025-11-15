const xml2js = require('xml2js');
const fs = require('fs');
const path = require('path');

/**
 * Generate XML payslip for an employee
 * @param {Object} payrollData - Payroll calculation data
 * @param {Object} employee - Employee details
 * @returns {Promise<string>} XML string
 */
function generatePayslipXML(payrollData, employee) {
  return new Promise((resolve, reject) => {
    try {
      const builder = new xml2js.Builder({
        xmldec: { version: '1.0', encoding: 'UTF-8' },
        renderOpts: { pretty: true, indent: '  ', newline: '\n' }
      });

      const payslip = {
        payslip: {
          employee: {
            id: employee.employee_id,
            name: employee.name,
            email: employee.email,
            department: employee.department,
            designation: employee.designation,
            joining_date: employee.joining_date
          },
          period: {
            month: payrollData.month,
            year: payrollData.year,
            month_name: new Date(payrollData.year, payrollData.month - 1).toLocaleString('default', { month: 'long' })
          },
          earnings: {
            basic: payrollData.basic_salary.toFixed(2),
            hra: payrollData.hra.toFixed(2),
            transport_allowance: payrollData.transport_allowance.toFixed(2),
            medical_allowance: payrollData.medical_allowance.toFixed(2),
            overtime: payrollData.overtime_pay.toFixed(2),
            bonus: payrollData.bonus.toFixed(2),
            total: payrollData.gross_salary.toFixed(2)
          },
          deductions: {
            income_tax: payrollData.income_tax.toFixed(2),
            pf: payrollData.pf_deduction.toFixed(2),
            professional_tax: (payrollData.professional_tax || 0).toFixed(2),
            loan: payrollData.loan_deduction.toFixed(2),
            other: (payrollData.other_deductions || 0).toFixed(2),
            total: payrollData.total_deductions.toFixed(2)
          },
          summary: {
            gross_salary: payrollData.gross_salary.toFixed(2),
            total_deductions: payrollData.total_deductions.toFixed(2),
            net_salary: payrollData.net_salary.toFixed(2)
          },
          attendance: {
            working_days: payrollData.working_days,
            present_days: payrollData.present_days,
            absent_days: payrollData.absent_days,
            leave_days: payrollData.leave_days,
            overtime_hours: payrollData.overtime_hours.toFixed(2)
          },
          generated_at: new Date().toISOString()
        }
      };

      const xml = builder.buildObject(payslip);
      resolve(xml);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Save payslip XML to file
 * @param {string} xmlContent - XML content
 * @param {number} employeeId - Employee ID
 * @param {number} month - Month
 * @param {number} year - Year
 * @returns {Promise<string>} File path
 */
function savePayslipXML(xmlContent, employeeId, month, year) {
  return new Promise((resolve, reject) => {
    const payslipsDir = path.join(__dirname, '../../xml/payslips');
    
    // Ensure directory exists
    if (!fs.existsSync(payslipsDir)) {
      fs.mkdirSync(payslipsDir, { recursive: true });
    }

    const filename = `payslip_${employeeId}_${year}_${String(month).padStart(2, '0')}.xml`;
    const filepath = path.join(payslipsDir, filename);

    fs.writeFile(filepath, xmlContent, 'utf8', (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(filepath);
      }
    });
  });
}

/**
 * Generate payroll log XML
 * @param {Object} payrollData - Payroll data
 * @param {Object} employee - Employee details
 * @param {string} processedBy - Processed by user
 * @returns {Promise<string>} XML string
 */
function generatePayrollLogXML(payrollData, employee, processedBy) {
  return new Promise((resolve, reject) => {
    try {
      const builder = new xml2js.Builder({
        xmldec: { version: '1.0', encoding: 'UTF-8' },
        renderOpts: { pretty: true, indent: '  ', newline: '\n' }
      });

      const log = {
        payroll_log: {
          employee: {
            id: employee.employee_id,
            name: employee.name,
            department: employee.department
          },
          period: {
            month: payrollData.month,
            year: payrollData.year
          },
          calculation: {
            basic_salary: payrollData.basic_salary,
            allowances: {
              hra: payrollData.hra,
              transport: payrollData.transport_allowance,
              medical: payrollData.medical_allowance
            },
            additional: {
              overtime: payrollData.overtime_pay,
              bonus: payrollData.bonus
            },
            gross_salary: payrollData.gross_salary
          },
          deductions: {
            income_tax: payrollData.income_tax,
            pf: payrollData.pf_deduction,
            professional_tax: payrollData.professional_tax || 0,
            loan: payrollData.loan_deduction,
            other: payrollData.other_deductions,
            total: payrollData.total_deductions
          },
          net_salary: payrollData.net_salary,
          attendance_summary: {
            working_days: payrollData.working_days,
            present_days: payrollData.present_days,
            absent_days: payrollData.absent_days,
            leave_days: payrollData.leave_days,
            overtime_hours: payrollData.overtime_hours
          },
          metadata: {
            status: payrollData.status || 'processed',
            processed_by: processedBy,
            processed_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          }
        }
      };

      const xml = builder.buildObject(log);
      resolve(xml);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Save payroll log XML to file
 * @param {string} xmlContent - XML content
 * @param {number} employeeId - Employee ID
 * @param {number} month - Month
 * @param {number} year - Year
 * @returns {Promise<string>} File path
 */
function savePayrollLogXML(xmlContent, employeeId, month, year) {
  return new Promise((resolve, reject) => {
    const logsDir = path.join(__dirname, '../../xml/logs');
    
    // Ensure directory exists
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    const filename = `log_${employeeId}_${year}_${String(month).padStart(2, '0')}.xml`;
    const filepath = path.join(logsDir, filename);

    fs.writeFile(filepath, xmlContent, 'utf8', (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(filepath);
      }
    });
  });
}

/**
 * Read and parse XML file
 * @param {string} filepath - Path to XML file
 * @returns {Promise<Object>} Parsed XML object
 */
function readXMLFile(filepath) {
  return new Promise((resolve, reject) => {
    fs.readFile(filepath, 'utf8', (err, data) => {
      if (err) {
        reject(err);
        return;
      }

      xml2js.parseString(data, (err, result) => {
        if (err) {
          reject(err);
        } else {
          resolve(result);
        }
      });
    });
  });
}

module.exports = {
  generatePayslipXML,
  savePayslipXML,
  generatePayrollLogXML,
  savePayrollLogXML,
  readXMLFile
};

