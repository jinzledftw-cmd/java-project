const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure database directory exists
const dbDir = path.join(__dirname, '../../database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dbDir, 'payroll.db');

/**
 * Database connection instance
 */
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

/**
 * Initialize database with all tables
 */
function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table (for authentication)
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('admin', 'hr', 'employee')),
          employee_id INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL
        )
      `);

      // Employees table
      db.run(`
        CREATE TABLE IF NOT EXISTS employees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          department TEXT NOT NULL,
          designation TEXT NOT NULL,
          joining_date DATE NOT NULL,
          basic_salary REAL NOT NULL,
          hra REAL DEFAULT 0,
          transport_allowance REAL DEFAULT 0,
          medical_allowance REAL DEFAULT 0,
          pf_percentage REAL DEFAULT 12,
          tax_id TEXT,
          bank_account TEXT,
          phone TEXT,
          address TEXT,
          status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'terminated')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Attendance table
      db.run(`
        CREATE TABLE IF NOT EXISTS attendance (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id INTEGER NOT NULL,
          date DATE NOT NULL,
          check_in TIME,
          check_out TIME,
          hours_worked REAL DEFAULT 0,
          overtime_hours REAL DEFAULT 0,
          status TEXT DEFAULT 'present' CHECK(status IN ('present', 'absent', 'leave', 'holiday')),
          leave_type TEXT,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
          UNIQUE(employee_id, date)
        )
      `);

      // Leave records table
      db.run(`
        CREATE TABLE IF NOT EXISTS leave_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id INTEGER NOT NULL,
          leave_type TEXT NOT NULL CHECK(leave_type IN ('sick', 'casual', 'annual', 'unpaid')),
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          days INTEGER NOT NULL,
          status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
          reason TEXT,
          applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
        )
      `);

      // Payroll table
      db.run(`
        CREATE TABLE IF NOT EXISTS payroll (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id INTEGER NOT NULL,
          month INTEGER NOT NULL CHECK(month >= 1 AND month <= 12),
          year INTEGER NOT NULL,
          basic_salary REAL NOT NULL,
          hra REAL DEFAULT 0,
          transport_allowance REAL DEFAULT 0,
          medical_allowance REAL DEFAULT 0,
          overtime_pay REAL DEFAULT 0,
          bonus REAL DEFAULT 0,
          gross_salary REAL NOT NULL,
          income_tax REAL DEFAULT 0,
          pf_deduction REAL DEFAULT 0,
          loan_deduction REAL DEFAULT 0,
          other_deductions REAL DEFAULT 0,
          total_deductions REAL DEFAULT 0,
          net_salary REAL NOT NULL,
          working_days INTEGER DEFAULT 0,
          present_days INTEGER DEFAULT 0,
          absent_days INTEGER DEFAULT 0,
          leave_days INTEGER DEFAULT 0,
          overtime_hours REAL DEFAULT 0,
          status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'processed', 'paid')),
          processed_at DATETIME,
          processed_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
          FOREIGN KEY (processed_by) REFERENCES users(id),
          UNIQUE(employee_id, month, year)
        )
      `);

      // Loans table
      db.run(`
        CREATE TABLE IF NOT EXISTS loans (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id INTEGER NOT NULL,
          loan_amount REAL NOT NULL,
          remaining_amount REAL NOT NULL,
          monthly_deduction REAL NOT NULL,
          start_date DATE NOT NULL,
          end_date DATE,
          status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed', 'cancelled')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
        )
      `);

      // Notifications table
      db.run(`
        CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          employee_id INTEGER,
          type TEXT NOT NULL CHECK(type IN ('salary_credit', 'deduction', 'payslip', 'general')),
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          read BOOLEAN DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
        )
      `);

      // Payroll logs table (metadata for XML logs)
      db.run(`
        CREATE TABLE IF NOT EXISTS payroll_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id INTEGER NOT NULL,
          month INTEGER NOT NULL,
          year INTEGER NOT NULL,
          xml_file_path TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
        )
      `);

      console.log('Database tables initialized successfully');
      resolve();
    });
  });
}

module.exports = { db, initializeDatabase };

