const jwt = require('jsonwebtoken');
const { db } = require('../config/database');

/**
 * Authentication middleware - Verify JWT token
 */
function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Role-based authorization middleware
 * @param {...string} allowedRoles - Roles allowed to access
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

/**
 * Check if user can access employee data
 * Admin/HR can access all, employees can only access their own
 */
function canAccessEmployee(req, res, next) {
  const { role, employee_id } = req.user;
  const requestedEmployeeId = parseInt(req.params.id || req.params.employeeId);

  // Admin (treated as HR) and HR can access any employee
  if (role === 'admin' || role === 'hr') {
    return next();
  }

  // Employees can only access their own data
  if (role === 'employee' && employee_id === requestedEmployeeId) {
    return next();
  }

  return res.status(403).json({ error: 'Access denied' });
}

/**
 * Get current user from database
 */
function getCurrentUser(req, res, next) {
  if (!req.user) {
    return next();
  }

  db.get(
    `SELECT u.*, e.* 
     FROM users u 
     LEFT JOIN employees e ON u.employee_id = e.id 
     WHERE u.id = ?`,
    [req.user.id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (user) {
        req.currentUser = user;
      }
      next();
    }
  );
}

module.exports = {
  authenticate,
  authorize,
  canAccessEmployee,
  getCurrentUser
};

