require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, initializeDatabase } = require('../backend/config/database');

/**
 * Seed database with sample data
 */
async function seedDatabase() {
  try {
    console.log('Initializing database...');
    await initializeDatabase();

    console.log('Seeding database with sample data...');

    // Hash passwords
    const adminPassword = await bcrypt.hash('admin123', 10);
    const hrPassword = await bcrypt.hash('hr123', 10);
    const empPassword = await bcrypt.hash('emp123', 10);

    // Create employees first
    const employees = [
      {
        employee_id: 'EMP001',
        name: 'John Doe',
        email: 'employee1@payroll.com',
        department: 'Engineering',
        designation: 'Software Developer',
        joining_date: '2023-01-15',
        basic_salary: 50000,
        hra: 15000,
        transport_allowance: 2000,
        medical_allowance: 1500,
        phone: '9876543210',
        address: '123 Main St, City'
      },
      {
        employee_id: 'EMP002',
        name: 'Jane Smith',
        email: 'employee2@payroll.com',
        department: 'Marketing',
        designation: 'Marketing Manager',
        joining_date: '2022-06-01',
        basic_salary: 60000,
        hra: 18000,
        transport_allowance: 2000,
        medical_allowance: 1500,
        phone: '9876543211',
        address: '456 Oak Ave, City'
      },
      {
        employee_id: 'EMP003',
        name: 'Bob Johnson',
        email: 'employee3@payroll.com',
        department: 'Sales',
        designation: 'Sales Executive',
        joining_date: '2023-03-20',
        basic_salary: 40000,
        hra: 12000,
        transport_allowance: 2000,
        medical_allowance: 1500,
        phone: '9876543212',
        address: '789 Pine Rd, City'
      }
    ];

    // Insert employees
    for (const emp of employees) {
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT OR IGNORE INTO employees 
           (employee_id, name, email, department, designation, joining_date, 
            basic_salary, hra, transport_allowance, medical_allowance, phone, address)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            emp.employee_id, emp.name, emp.email, emp.department, emp.designation,
            emp.joining_date, emp.basic_salary, emp.hra, emp.transport_allowance,
            emp.medical_allowance, emp.phone, emp.address
          ],
          function(err) {
            if (err) {
              if (err.message.includes('UNIQUE constraint')) {
                console.log(`Employee ${emp.email} already exists, skipping...`);
                resolve();
              } else {
                reject(err);
              }
            } else {
              console.log(`Created employee: ${emp.name} (${emp.email})`);
              resolve();
            }
          }
        );
      });
    }

    // Get employee IDs for user creation
    const employee1 = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM employees WHERE email = ?', ['employee1@payroll.com'], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    // Create users
    const users = [
      {
        email: 'admin@payroll.com',
        password: adminPassword,
        role: 'admin',
        employee_id: null
      },
      {
        email: 'hr@payroll.com',
        password: hrPassword,
        role: 'hr',
        employee_id: null
      },
      {
        email: 'employee1@payroll.com',
        password: empPassword,
        role: 'employee',
        employee_id: employee1 ? employee1.id : null
      }
    ];

    // Insert users
    for (const user of users) {
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT OR IGNORE INTO users (email, password, role, employee_id) VALUES (?, ?, ?, ?)',
          [user.email, user.password, user.role, user.employee_id],
          function(err) {
            if (err) {
              if (err.message.includes('UNIQUE constraint')) {
                console.log(`User ${user.email} already exists, skipping...`);
                resolve();
              } else {
                reject(err);
              }
            } else {
              console.log(`Created user: ${user.email} (${user.role})`);
              resolve();
            }
          }
        );
      });
    }

    // Create some sample attendance records for current month
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

    if (employee1) {
      // Add attendance for employee1 for the current month
      for (let day = 1; day <= Math.min(20, daysInMonth); day++) {
        const date = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayOfWeek = new Date(currentYear, currentMonth - 1, day).getDay();
        
        // Skip weekends (Saturday = 6, Sunday = 0)
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
          await new Promise((resolve, reject) => {
            db.run(
              `INSERT OR IGNORE INTO attendance 
               (employee_id, date, check_in, check_out, hours_worked, status)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [employee1.id, date, '09:00:00', '18:00:00', 8, 'present'],
              function(err) {
                if (err && !err.message.includes('UNIQUE constraint')) {
                  reject(err);
                } else {
                  resolve();
                }
              }
            );
          });
        }
      }
      console.log(`Created attendance records for employee1`);
    }

    console.log('\n✅ Database seeded successfully!');
    console.log('\nDemo Credentials:');
    console.log('Admin: admin@payroll.com / admin123');
    console.log('HR: hr@payroll.com / hr123');
    console.log('Employee: employee1@payroll.com / emp123');
    console.log('\n');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

// Run seed
seedDatabase();

