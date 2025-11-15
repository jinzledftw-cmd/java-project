const express = require('express');
const router = express.Router();
const payrollController = require('../controllers/payrollController');
const { authenticate, authorize, canAccessEmployee } = require('../middleware/auth');

/**
 * @route   POST /api/payroll/calculate/:employeeId
 * @desc    Calculate payroll for employee
 * @access  Admin/HR only
 */
router.post('/calculate/:employeeId', authenticate, authorize('admin', 'hr'), payrollController.calculatePayroll);

/**
 * @route   POST /api/payroll/process
 * @desc    Process payroll for an employee
 * @access  Admin/HR only
 */
router.post('/process', authenticate, authorize('admin', 'hr'), payrollController.processPayroll);

/**
 * @route   POST /api/payroll/process-all
 * @desc    Process payroll for all employees
 * @access  HR only
 */
router.post('/process-all', authenticate, authorize('admin', 'hr'), payrollController.processAllPayroll);

/**
 * @route   GET /api/payroll/history/:employeeId
 * @desc    Get payroll history
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/history/:employeeId', authenticate, canAccessEmployee, payrollController.getPayrollHistory);

/**
 * @route   GET /api/payroll/payslip/:employeeId/:month/:year
 * @desc    Get payslip XML
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/payslip/:employeeId/:month/:year', authenticate, canAccessEmployee, payrollController.getPayslip);

/**
 * @route   GET /api/payroll/download/:employeeId/:month/:year
 * @desc    Download payslip
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/download/:employeeId/:month/:year', authenticate, canAccessEmployee, payrollController.downloadPayslip);

/**
 * @route   POST /api/payroll/reset-lock
 * @desc    Reset payroll lock for demo (clears processed_at dates)
 * @access  HR only
 */
router.post('/reset-lock', authenticate, authorize('admin', 'hr'), payrollController.resetPayrollLock);

module.exports = router;

