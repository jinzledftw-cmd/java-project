const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../config/database');

/**
 * Register new user
 */
exports.register = (req, res) => {
  const { email, password, role, employee_id } = req.body;

  // Hash password
  bcrypt.hash(password, 10, (err, hashedPassword) => {
    if (err) {
      return res.status(500).json({ error: 'Error hashing password' });
    }

    // Insert user
    db.run(
      'INSERT INTO users (email, password, role, employee_id) VALUES (?, ?, ?, ?)',
      [email, hashedPassword, role || 'employee', employee_id || null],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Email already exists' });
          }
          return res.status(500).json({ error: 'Error creating user' });
        }

        res.status(201).json({
          message: 'User registered successfully',
          user: { id: this.lastID, email, role }
        });
      }
    );
  });
};

/**
 * Login user
 */
exports.login = (req, res) => {
  const { email, password } = req.body;

  // Find user
  db.get(
    `SELECT u.*, e.* 
     FROM users u 
     LEFT JOIN employees e ON u.employee_id = e.id 
     WHERE u.email = ?`,
    [email],
    async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Verify password
      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Generate JWT token
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          employee_id: user.employee_id
        },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '24h' }
      );

      // Remove password from response
      delete user.password;

      res.json({
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          employee_id: user.employee_id,
          name: user.name,
          department: user.department
        }
      });
    }
  );
};

/**
 * Get current user
 */
exports.getCurrentUser = (req, res) => {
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

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      delete user.password;
      res.json({ user });
    }
  );
};

