const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employeeController');
const { authenticate, authorize, canAccessEmployee } = require('../middleware/auth');
const { employeeValidation } = require('../middleware/validation');

/**
 * @route   GET /api/employees
 * @desc    Get all employees
 * @access  Admin/HR only
 */
router.get('/', authenticate, authorize('admin', 'hr'), employeeController.getAllEmployees);

/**
 * @route   GET /api/employees/:id
 * @desc    Get employee by ID
 * @access  Private (Admin/HR can access all, employees can access own)
 */
router.get('/:id', authenticate, canAccessEmployee, employeeController.getEmployeeById);

/**
 * @route   POST /api/employees
 * @desc    Create new employee
 * @access  Admin/HR only
 */
router.post('/', authenticate, authorize('admin', 'hr'), employeeValidation, employeeController.createEmployee);

/**
 * @route   PUT /api/employees/:id
 * @desc    Update employee
 * @access  Admin/HR only
 */
router.put('/:id', authenticate, authorize('admin', 'hr'), employeeController.updateEmployee);

/**
 * @route   DELETE /api/employees/:id
 * @desc    Delete employee
 * @access  HR only
 */
router.delete('/:id', authenticate, authorize('admin', 'hr'), employeeController.deleteEmployee);

module.exports = router;

