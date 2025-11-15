// Admin/HR Dashboard JavaScript

let currentUser = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    if (!isLoggedIn()) {
        window.location.href = '/';
        return;
    }

    currentUser = getCurrentUser();
    
    // Redirect admin to HR page (admin role removed, use HR instead)
    if (currentUser.role === 'admin') {
        // Admin users should use HR interface
        currentUser.role = 'hr';
    }
    
    // Check if user has hr role
    if (currentUser.role !== 'hr') {
        window.location.href = '/employee';
        return;
    }

    // Setup header
    setupHeader();
    
    // Setup tabs
    setupTabs();
    
    // Load initial data
    loadDashboard();
});

function setupHeader() {
    const userInfo = document.querySelector('.user-info');
    if (userInfo) {
        userInfo.innerHTML = `
            <span>Welcome, ${currentUser.name || currentUser.email}</span>
            <span style="color: #667eea; font-weight: 600;">HR</span>
            <button class="btn btn-logout" onclick="logout()">Logout</button>
        `;
    }
}

function setupTabs() {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs and contents
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            // Add active class to clicked tab
            tab.classList.add('active');
            
            // Show corresponding content
            const targetId = tab.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
            
            // Load data for the tab
            if (targetId === 'employees-tab') {
                loadEmployees();
                // Refresh dashboard stats when viewing employees (where payroll is processed)
                loadDashboard();
            } else if (targetId === 'payroll-tab') {
                loadPayroll();
                // Refresh dashboard stats when viewing payroll
                loadDashboard();
            } else if (targetId === 'attendance-tab') {
                loadAttendance();
            } else if (targetId === 'reports-tab') {
                loadReports();
            }
        });
    });
}

async function loadDashboard() {
    try {
        // Load summary statistics
        const employees = await apiRequest('/employees');
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1;
        const currentYear = currentDate.getFullYear();
        const reports = await apiRequest(`/reports/salary-expense?month=${currentMonth}&year=${currentYear}`);
        
        // Get monthly expense from reports, default to 0 if no data
        let monthlyExpense = 0;
        if (reports && reports.report && reports.report.length > 0) {
            // Find the report for current month/year
            const currentMonthReport = reports.report.find(r => 
                parseInt(r.month) === currentMonth && parseInt(r.year) === currentYear
            );
            monthlyExpense = currentMonthReport ? (currentMonthReport.total_net || 0) : 0;
        }
        
        const stats = {
            totalEmployees: employees.employees ? employees.employees.length : 0,
            activeEmployees: employees.employees ? employees.employees.filter(e => e.status === 'active').length : 0,
            monthlyExpense: monthlyExpense
        };
        
        updateDashboardStats(stats);
    } catch (error) {
        console.error('Error loading dashboard:', error);
        // Update with default values on error
        updateDashboardStats({
            totalEmployees: 0,
            activeEmployees: 0,
            monthlyExpense: 0
        });
    }
}

function updateDashboardStats(stats) {
    const cards = document.querySelectorAll('.card');
    if (cards.length >= 3) {
        cards[0].querySelector('.card-value').textContent = stats.totalEmployees;
        cards[1].querySelector('.card-value').textContent = stats.activeEmployees;
        cards[2].querySelector('.card-value').textContent = '₹' + stats.monthlyExpense.toLocaleString('en-IN');
    }
}

async function loadEmployees() {
    const container = document.getElementById('employees-list');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const data = await apiRequest('/employees');
        displayEmployees(data.employees);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

async function displayEmployees(employees) {
    const container = document.getElementById('employees-list');
    
    if (employees.length === 0) {
        container.innerHTML = '<p>No employees found.</p>';
        return;
    }
    
    // Check last payroll date for each employee
    const employeesWithLockStatus = await Promise.all(employees.map(async (emp) => {
        try {
            const payrollHistory = await apiRequest(`/payroll/history/${emp.id}?limit=1`);
            const lastPayroll = payrollHistory.payrolls && payrollHistory.payrolls.length > 0 ? payrollHistory.payrolls[0] : null;
            
            let canProcess = true;
            let lockReason = '';
            
            if (lastPayroll && lastPayroll.processed_at) {
                const lastProcessedDate = new Date(lastPayroll.processed_at);
                const daysSinceLastPayment = Math.floor((new Date() - lastProcessedDate) / (1000 * 60 * 60 * 24));
                
                if (daysSinceLastPayment < 30) {
                    canProcess = false;
                    const daysRemaining = 30 - daysSinceLastPayment;
                    lockReason = `Locked (${daysRemaining} days remaining)`;
                }
            }
            
            return { ...emp, canProcess, lockReason, lastPayroll };
        } catch (error) {
            return { ...emp, canProcess: true, lockReason: '', lastPayroll: null };
        }
    }));
    
    const html = `
        <div style="margin-bottom: 20px;">
            <button class="btn btn-warning" onclick="resetPayrollLock()" style="background: #ffc107; color: #000; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; font-weight: 600;">
                🔄 Reset Lock (Demo)
            </button>
            <small style="display: block; margin-top: 5px; color: #666;">Clears 30-day lock for all employees - Demo only</small>
        </div>
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Employee ID</th>
                        <th>Name</th>
                        <th>Department</th>
                        <th>Designation</th>
                        <th>Basic Salary</th>
                        <th>Status</th>
                        <th>Last Payment</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${employeesWithLockStatus.map(emp => {
                        const lastPaymentDate = emp.lastPayroll && emp.lastPayroll.processed_at 
                            ? new Date(emp.lastPayroll.processed_at).toLocaleDateString() 
                            : 'Never';
                        return `
                        <tr>
                            <td>${emp.employee_id}</td>
                            <td>${emp.name}</td>
                            <td>${emp.department}</td>
                            <td>${emp.designation}</td>
                            <td>₹${emp.basic_salary.toLocaleString('en-IN')}</td>
                            <td><span style="color: ${emp.status === 'active' ? '#28a745' : '#dc3545'}">${emp.status}</span></td>
                            <td>${lastPaymentDate}</td>
                            <td>
                                <button class="btn btn-primary" onclick="viewEmployee(${emp.id})">View</button>
                                ${emp.canProcess 
                                    ? `<button class="btn btn-success" onclick="processPayroll(${emp.id})">Process Payroll</button>`
                                    : `<button class="btn btn-secondary" disabled title="${emp.lockReason}">Process Payroll</button><br><small style="color: #dc3545;">${emp.lockReason}</small>`
                                }
                            </td>
                        </tr>
                    `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

async function resetPayrollLock() {
    if (!confirm('Reset payroll lock for all employees? This will allow processing payroll again immediately (Demo only).')) {
        return;
    }
    
    try {
        const data = await apiRequest('/payroll/reset-lock', {
            method: 'POST'
        });
        
        alert('Payroll lock reset successfully! You can now process payroll again.');
        loadEmployees(); // Reload to show updated lock status
    } catch (error) {
        alert('Error: ' + (error.message || 'Unknown error'));
    }
}

async function processPayroll(employeeId) {
    const month = new Date().getMonth() + 1;
    const year = new Date().getFullYear();
    
    if (!confirm(`Process payroll for this employee for ${month}/${year}?`)) {
        return;
    }
    
    try {
        const data = await apiRequest('/payroll/process', {
            method: 'POST',
            body: JSON.stringify({ employeeId, month, year })
        });
        
        alert('Payroll processed successfully!');
        loadEmployees(); // Reload employees to update lock status
        loadPayroll();
        // Refresh dashboard to update monthly expense
        loadDashboard();
    } catch (error) {
        const errorMessage = error.message || 'Unknown error';
        if (errorMessage.includes('days remaining') || errorMessage.includes('days ago')) {
            alert('Cannot process payroll: ' + errorMessage);
        } else {
            alert('Error: ' + errorMessage);
        }
    }
}

async function loadPayroll() {
    const container = document.getElementById('payroll-list');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        // Get all employees and their recent payroll
        const employees = await apiRequest('/employees');
        const payrollData = [];
        
        for (const emp of employees.employees.slice(0, 10)) {
            try {
                const history = await apiRequest(`/payroll/history/${emp.id}?limit=1`);
                if (history.payrolls.length > 0) {
                    payrollData.push({ employee: emp, payroll: history.payrolls[0] });
                }
            } catch (e) {
                // Skip if no payroll found
            }
        }
        
        displayPayroll(payrollData);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayPayroll(payrollData) {
    const container = document.getElementById('payroll-list');
    
    if (payrollData.length === 0) {
        container.innerHTML = '<p>No payroll records found.</p>';
        return;
    }
    
    const html = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Employee</th>
                        <th>Period</th>
                        <th>Gross Salary</th>
                        <th>Deductions</th>
                        <th>Net Salary</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${payrollData.map(item => `
                        <tr>
                            <td>${item.employee.name}</td>
                            <td>${item.payroll.month}/${item.payroll.year}</td>
                            <td>₹${item.payroll.gross_salary.toLocaleString('en-IN')}</td>
                            <td>₹${item.payroll.total_deductions.toLocaleString('en-IN')}</td>
                            <td>₹${item.payroll.net_salary.toLocaleString('en-IN')}</td>
                            <td>${item.payroll.status}</td>
                            <td>
                                <button class="btn btn-primary" onclick="viewPayslip(${item.employee.id}, ${item.payroll.month}, ${item.payroll.year})">View Payslip</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

async function viewPayslip(employeeId, month, year) {
    try {
        const response = await fetch(`/api/payroll/payslip/${employeeId}/${month}/${year}`, {
            headers: {
                'Authorization': `Bearer ${getToken()}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch payslip');
        }
        
        const xmlText = await response.text();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
        displayPayslipModal(xmlDoc);
    } catch (error) {
        alert('Error loading payslip: ' + error.message);
    }
}

function displayPayslipModal(xmlDoc) {
    const payslip = xmlDoc.querySelector('payslip');
    const employee = payslip.querySelector('employee');
    const period = payslip.querySelector('period');
    const earnings = payslip.querySelector('earnings');
    const deductions = payslip.querySelector('deductions');
    const summary = payslip.querySelector('summary');
    
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Payslip</h2>
                <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
            </div>
            <div class="payslip-container">
                <div class="payslip-header">
                    <h2>PAYSLIP</h2>
                    <p>${employee.querySelector('name').textContent}</p>
                    <p>${employee.querySelector('department').textContent} - ${employee.querySelector('designation').textContent}</p>
                    <p>${period.querySelector('month_name').textContent} ${period.querySelector('year').textContent}</p>
                </div>
                
                <div class="payslip-section">
                    <h3>Earnings</h3>
                    <div class="payslip-row">
                        <span>Basic Salary</span>
                        <span>₹${parseFloat(earnings.querySelector('basic').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>HRA</span>
                        <span>₹${parseFloat(earnings.querySelector('hra').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>Transport Allowance</span>
                        <span>₹${parseFloat(earnings.querySelector('transport_allowance').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>Medical Allowance</span>
                        <span>₹${parseFloat(earnings.querySelector('medical_allowance').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>Overtime</span>
                        <span>₹${parseFloat(earnings.querySelector('overtime').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>Bonus</span>
                        <span>₹${parseFloat(earnings.querySelector('bonus').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row total">
                        <span>Gross Salary</span>
                        <span>₹${parseFloat(earnings.querySelector('total').textContent).toLocaleString('en-IN')}</span>
                    </div>
                </div>
                
                <div class="payslip-section">
                    <h3>Deductions</h3>
                    <div class="payslip-row">
                        <span>Income Tax</span>
                        <span>₹${parseFloat(deductions.querySelector('income_tax').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>PF</span>
                        <span>₹${parseFloat(deductions.querySelector('pf').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row">
                        <span>Loan</span>
                        <span>₹${parseFloat(deductions.querySelector('loan').textContent).toLocaleString('en-IN')}</span>
                    </div>
                    <div class="payslip-row total">
                        <span>Total Deductions</span>
                        <span>₹${parseFloat(deductions.querySelector('total').textContent).toLocaleString('en-IN')}</span>
                    </div>
                </div>
                
                <div class="payslip-section">
                    <div class="payslip-row total">
                        <span>Net Salary</span>
                        <span>₹${parseFloat(summary.querySelector('net_salary').textContent).toLocaleString('en-IN')}</span>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

async function loadAttendance() {
    const container = document.getElementById('attendance-list');
    container.innerHTML = '<p>Attendance management coming soon...</p>';
}

async function loadReports() {
    const container = document.getElementById('reports-list');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const report = await apiRequest('/reports/departmental');
        displayReports(report.report);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayReports(reports) {
    const container = document.getElementById('reports-list');
    
    if (reports.length === 0) {
        container.innerHTML = '<p>No reports available.</p>';
        return;
    }
    
    const html = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Department</th>
                        <th>Employees</th>
                        <th>Total Gross</th>
                        <th>Total Deductions</th>
                        <th>Total Net</th>
                        <th>Average Salary</th>
                    </tr>
                </thead>
                <tbody>
                    ${reports.map(r => `
                        <tr>
                            <td>${r.department}</td>
                            <td>${r.employee_count}</td>
                            <td>₹${parseFloat(r.total_gross).toLocaleString('en-IN')}</td>
                            <td>₹${parseFloat(r.total_deductions).toLocaleString('en-IN')}</td>
                            <td>₹${parseFloat(r.total_net).toLocaleString('en-IN')}</td>
                            <td>₹${parseFloat(r.avg_salary).toLocaleString('en-IN')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

function viewEmployee(id) {
    // Implement employee view modal
    alert('Employee details view - ID: ' + id);
}

