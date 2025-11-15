const nodemailer = require('nodemailer');

/**
 * Email service for sending notifications
 */

let transporter = null;

/**
 * Initialize email transporter
 */
function initializeEmailService() {
  if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: parseInt(process.env.EMAIL_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
    console.log('Email service initialized');
  } else {
    console.log('Email service not configured. Notifications will be logged only.');
  }
}

/**
 * Send email notification
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} html - Email HTML content
 * @param {string} text - Email text content (optional)
 * @returns {Promise<boolean>} Success status
 */
async function sendEmail(to, subject, html, text = null) {
  if (!transporter) {
    console.log(`[EMAIL] Would send to ${to}: ${subject}`);
    console.log(`[EMAIL] Content: ${text || html}`);
    return false;
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text: text || html.replace(/<[^>]*>/g, ''),
      html
    });

    console.log('Email sent:', info.messageId);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
}

/**
 * Send salary credit notification
 * @param {string} employeeEmail - Employee email
 * @param {Object} payrollData - Payroll data
 * @returns {Promise<boolean>} Success status
 */
async function sendSalaryCreditNotification(employeeEmail, payrollData) {
  const subject = `Salary Credited - ${new Date(payrollData.year, payrollData.month - 1).toLocaleString('default', { month: 'long' })} ${payrollData.year}`;
  
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #2c3e50;">Salary Credited</h2>
          <p>Dear Employee,</p>
          <p>Your salary for <strong>${new Date(payrollData.year, payrollData.month - 1).toLocaleString('default', { month: 'long' })} ${payrollData.year}</strong> has been processed.</p>
          
          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="margin-top: 0;">Salary Summary</h3>
            <p><strong>Gross Salary:</strong> ₹${payrollData.gross_salary.toFixed(2)}</p>
            <p><strong>Total Deductions:</strong> ₹${payrollData.total_deductions.toFixed(2)}</p>
            <p><strong style="color: #27ae60; font-size: 18px;">Net Salary:</strong> ₹${payrollData.net_salary.toFixed(2)}</p>
          </div>
          
          <p>Your payslip is available in your dashboard. You can download it anytime.</p>
          <p>Thank you!</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #7f8c8d; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      </body>
    </html>
  `;

  return await sendEmail(employeeEmail, subject, html);
}

/**
 * Send deduction notification
 * @param {string} employeeEmail - Employee email
 * @param {Object} deductionData - Deduction details
 * @returns {Promise<boolean>} Success status
 */
async function sendDeductionNotification(employeeEmail, deductionData) {
  const subject = 'Payroll Deduction Notification';
  
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #e74c3c;">Deduction Notification</h2>
          <p>Dear Employee,</p>
          <p>A deduction has been applied to your payroll:</p>
          
          <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Type:</strong> ${deductionData.type}</p>
            <p><strong>Amount:</strong> ₹${deductionData.amount.toFixed(2)}</p>
            <p><strong>Reason:</strong> ${deductionData.reason || 'N/A'}</p>
            <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
          </div>
          
          <p>If you have any questions, please contact HR.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #7f8c8d; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      </body>
    </html>
  `;

  return await sendEmail(employeeEmail, subject, html);
}

/**
 * Send payslip notification
 * @param {string} employeeEmail - Employee email
 * @param {number} month - Month
 * @param {number} year - Year
 * @returns {Promise<boolean>} Success status
 */
async function sendPayslipNotification(employeeEmail, month, year) {
  const subject = `Payslip Available - ${new Date(year, month - 1).toLocaleString('default', { month: 'long' })} ${year}`;
  
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #3498db;">Payslip Available</h2>
          <p>Dear Employee,</p>
          <p>Your payslip for <strong>${new Date(year, month - 1).toLocaleString('default', { month: 'long' })} ${year}</strong> is now available.</p>
          <p>You can view and download it from your employee dashboard.</p>
          <p>Thank you!</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #7f8c8d; font-size: 12px;">This is an automated message. Please do not reply.</p>
        </div>
      </body>
    </html>
  `;

  return await sendEmail(employeeEmail, subject, html);
}

// Initialize on module load
initializeEmailService();

module.exports = {
  sendEmail,
  sendSalaryCreditNotification,
  sendDeductionNotification,
  sendPayslipNotification
};

