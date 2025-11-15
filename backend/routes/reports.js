const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

/**
 * @route   GET /api/reports/salary-expense
 * @desc    Get salary expense report
 * @access  Admin/HR only
 */
router.get('/salary-expense', authenticate, authorize('admin', 'hr'), reportController.getSalaryExpenseReport);

/**
 * @route   GET /api/reports/departmental
 * @desc    Get departmental report
 * @access  Admin/HR only
 */
router.get('/departmental', authenticate, authorize('admin', 'hr'), reportController.getDepartmentalReport);

/**
 * @route   GET /api/reports/employee/:employeeId
 * @desc    Get employee summary report
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/employee/:employeeId', authenticate, reportController.getEmployeeSummary);

/**
 * @route   GET /api/reports/tax-compliance
 * @desc    Get tax compliance report
 * @access  Admin/HR only
 */
router.get('/tax-compliance', authenticate, authorize('admin', 'hr'), reportController.getTaxComplianceReport);

module.exports = router;

