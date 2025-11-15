const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticate, authorize, canAccessEmployee } = require('../middleware/auth');
const { attendanceValidation } = require('../middleware/validation');

/**
 * @route   POST /api/attendance
 * @desc    Mark attendance
 * @access  Admin/HR only
 */
router.post('/', authenticate, authorize('admin', 'hr'), attendanceValidation, attendanceController.markAttendance);

/**
 * @route   GET /api/attendance/:employeeId
 * @desc    Get attendance records
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/:employeeId', authenticate, canAccessEmployee, attendanceController.getAttendance);

/**
 * @route   GET /api/attendance/:employeeId/:month/:year
 * @desc    Get monthly attendance
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/:employeeId/:month/:year', authenticate, canAccessEmployee, attendanceController.getMonthlyAttendance);

/**
 * @route   POST /api/attendance/leave
 * @desc    Apply for leave
 * @access  Private
 */
router.post('/leave', authenticate, attendanceController.applyLeave);

/**
 * @route   GET /api/attendance/leave/:employeeId
 * @desc    Get leave records
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/leave/:employeeId', authenticate, canAccessEmployee, attendanceController.getLeaveRecords);

module.exports = router;

