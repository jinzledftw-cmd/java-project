const { body, validationResult } = require('express-validator');

/**
 * Handle validation errors
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
}

/**
 * Employee validation rules
 */
const employeeValidation = [
  body('employee_id').notEmpty().withMessage('Employee ID is required'),
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('department').notEmpty().withMessage('Department is required'),
  body('designation').notEmpty().withMessage('Designation is required'),
  body('joining_date').isISO8601().withMessage('Valid joining date is required'),
  body('basic_salary').isFloat({ min: 0 }).withMessage('Basic salary must be a positive number'),
  handleValidationErrors
];

/**
 * Login validation rules
 */
const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidationErrors
];

/**
 * Attendance validation rules
 */
const attendanceValidation = [
  body('employee_id').isInt().withMessage('Valid employee ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('status').isIn(['present', 'absent', 'leave', 'holiday']).withMessage('Valid status is required'),
  handleValidationErrors
];

/**
 * Payroll calculation validation
 */
const payrollValidation = [
  body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year is required'),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  employeeValidation,
  loginValidation,
  attendanceValidation,
  payrollValidation
};

