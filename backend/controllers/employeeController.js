const { db } = require('../config/database');
const { encrypt } = require('../utils/encryption');

/**
 * Get all employees (Admin/HR only)
 */
exports.getAllEmployees = (req, res) => {
  const { department, status } = req.query;
  let query = 'SELECT * FROM employees WHERE 1=1';
  const params = [];

  if (department) {
    query += ' AND department = ?';
    params.push(department);
  }

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY name';

  db.all(query, params, (err, employees) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Decrypt sensitive data if needed
    const sanitizedEmployees = employees.map(emp => {
      const { ...employee } = emp;
      if (employee.bank_account) {
        // In production, you might want to decrypt here
        // employee.bank_account = decrypt(employee.bank_account);
      }
      return employee;
    });

    res.json({ employees: sanitizedEmployees });
  });
};

/**
 * Get employee by ID
 */
exports.getEmployeeById = (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM employees WHERE id = ?', [id], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json({ employee });
  });
};

/**
 * Create new employee (Admin/HR only)
 */
exports.createEmployee = (req, res) => {
  const {
    employee_id,
    name,
    email,
    department,
    designation,
    joining_date,
    basic_salary,
    hra,
    transport_allowance,
    medical_allowance,
    pf_percentage,
    phone,
    address,
    bank_account
  } = req.body;

  // Encrypt sensitive data
  const encryptedBankAccount = bank_account ? encrypt(bank_account) : null;

  db.run(
    `INSERT INTO employees 
     (employee_id, name, email, department, designation, joining_date, 
      basic_salary, hra, transport_allowance, medical_allowance, pf_percentage, 
      phone, address, bank_account)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      employee_id, name, email, department, designation, joining_date,
      basic_salary, hra || 0, transport_allowance || 0, medical_allowance || 0,
      pf_percentage || 12, phone, address, encryptedBankAccount
    ],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint')) {
          return res.status(400).json({ error: 'Employee ID or email already exists' });
        }
        return res.status(500).json({ error: 'Error creating employee' });
      }

      res.status(201).json({
        message: 'Employee created successfully',
        employee: { id: this.lastID, employee_id, name, email }
      });
    }
  );
};

/**
 * Update employee (Admin/HR only)
 */
exports.updateEmployee = (req, res) => {
  const { id } = req.params;
  const {
    name,
    email,
    department,
    designation,
    basic_salary,
    hra,
    transport_allowance,
    medical_allowance,
    pf_percentage,
    phone,
    address,
    bank_account,
    status
  } = req.body;

  // Build update query dynamically
  const updates = [];
  const params = [];

  if (name) { updates.push('name = ?'); params.push(name); }
  if (email) { updates.push('email = ?'); params.push(email); }
  if (department) { updates.push('department = ?'); params.push(department); }
  if (designation) { updates.push('designation = ?'); params.push(designation); }
  if (basic_salary !== undefined) { updates.push('basic_salary = ?'); params.push(basic_salary); }
  if (hra !== undefined) { updates.push('hra = ?'); params.push(hra); }
  if (transport_allowance !== undefined) { updates.push('transport_allowance = ?'); params.push(transport_allowance); }
  if (medical_allowance !== undefined) { updates.push('medical_allowance = ?'); params.push(medical_allowance); }
  if (pf_percentage !== undefined) { updates.push('pf_percentage = ?'); params.push(pf_percentage); }
  if (phone) { updates.push('phone = ?'); params.push(phone); }
  if (address) { updates.push('address = ?'); params.push(address); }
  if (bank_account) { updates.push('bank_account = ?'); params.push(encrypt(bank_account)); }
  if (status) { updates.push('status = ?'); params.push(status); }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);

  const query = `UPDATE employees SET ${updates.join(', ')} WHERE id = ?`;

  db.run(query, params, function(err) {
    if (err) {
      return res.status(500).json({ error: 'Error updating employee' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json({ message: 'Employee updated successfully' });
  });
};

/**
 * Delete employee (Admin only)
 */
exports.deleteEmployee = (req, res) => {
  const { id } = req.params;

  db.run('UPDATE employees SET status = ? WHERE id = ?', ['terminated', id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Error deleting employee' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json({ message: 'Employee deleted successfully' });
  });
};

