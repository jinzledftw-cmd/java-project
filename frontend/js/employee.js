// Employee Dashboard JavaScript

let currentUser = null;
let employeeId = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    if (!isLoggedIn()) {
        window.location.href = '/';
        return;
    }

    currentUser = getCurrentUser();
    employeeId = currentUser.employee_id;
    
    // Check if user is employee
    if (currentUser.role !== 'employee') {
        window.location.href = '/admin';
        return;
    }

    if (!employeeId) {
        alert('Employee ID not found. Please contact HR.');
        logout();
        return;
    }

    // Setup header
    setupHeader();
    
    // Setup tabs
    setupTabs();
    
    // Load dashboard stats
    loadEmployeeDashboard();
    
    // Load initial data
    loadPayslips();
});

function setupHeader() {
    const userInfo = document.querySelector('.user-info');
    if (userInfo) {
        userInfo.innerHTML = `
            <span>Welcome, ${currentUser.name || currentUser.email}</span>
            <span style="color: #667eea; font-weight: 600;">EMPLOYEE</span>
            <button class="btn btn-logout" onclick="logout()">Logout</button>
        `;
    }
}

async function loadEmployeeDashboard() {
    try {
        // Load payslips count
        const payrollData = await apiRequest(`/payroll/history/${employeeId}`);
        const payslipCount = payrollData.payrolls ? payrollData.payrolls.length : 0;
        
        // Get current month salary
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1;
        const currentYear = currentDate.getFullYear();
        const currentMonthPayroll = payrollData.payrolls ? payrollData.payrolls.find(p => 
            p.month === currentMonth && p.year === currentYear
        ) : null;
        const monthlySalary = currentMonthPayroll ? currentMonthPayroll.net_salary : 0;
        
        // Load attendance for current month
        const attendanceData = await apiRequest(`/attendance/${employeeId}/${currentMonth}/${currentYear}`);
        const presentDays = attendanceData.summary ? attendanceData.summary.present_days : 0;
        
        // Update dashboard cards
        const payslipCountEl = document.getElementById('payslip-count');
        const monthlySalaryEl = document.getElementById('monthly-salary');
        const attendanceDaysEl = document.getElementById('attendance-days');
        
        if (payslipCountEl) payslipCountEl.textContent = payslipCount;
        if (monthlySalaryEl) monthlySalaryEl.textContent = '₹' + monthlySalary.toLocaleString('en-IN');
        if (attendanceDaysEl) attendanceDaysEl.textContent = presentDays;
    } catch (error) {
        console.error('Error loading employee dashboard:', error);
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
            if (targetId === 'payslips-tab') {
                loadPayslips();
                loadEmployeeDashboard(); // Refresh dashboard
            } else if (targetId === 'summary-tab') {
                loadSummary();
            } else if (targetId === 'attendance-tab') {
                loadAttendance();
                loadEmployeeDashboard(); // Refresh dashboard
            } else if (targetId === 'notifications-tab') {
                loadNotifications();
            }
        });
    });
}

async function loadPayslips() {
    const container = document.getElementById('payslips-list');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const data = await apiRequest(`/payroll/history/${employeeId}`);
        displayPayslips(data.payrolls);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayPayslips(payrolls) {
    const container = document.getElementById('payslips-list');
    
    if (payrolls.length === 0) {
        container.innerHTML = '<p>No payslips available yet.</p>';
        return;
    }
    
    const html = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Period</th>
                        <th>Gross Salary</th>
                        <th>Deductions</th>
                        <th>Net Salary</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${payrolls.map(p => {
                        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                        const monthName = monthNames[p.month - 1];
                        // Determine status: 'paid' or 'processed' = Paid, 'pending' = Pending
                        const isPaid = p.status === 'paid' || p.status === 'processed';
                        const statusText = isPaid ? 'Paid' : 'Pending';
                        const statusColor = isPaid ? '#28a745' : '#ffc107';
                        const canView = isPaid; // Only show view/download if paid
                        
                        return `
                            <tr>
                                <td>${monthName} ${p.year}</td>
                                <td>₹${p.gross_salary.toLocaleString('en-IN')}</td>
                                <td>₹${p.total_deductions.toLocaleString('en-IN')}</td>
                                <td>₹${p.net_salary.toLocaleString('en-IN')}</td>
                                <td><span style="color: ${statusColor}; font-weight: 600;">${statusText}</span></td>
                                <td>
                                    ${canView 
                                        ? `<button class="btn btn-primary" onclick="viewPayslip(${p.month}, ${p.year})">View</button>
                                           <button class="btn btn-secondary" onclick="downloadPayslip(${p.month}, ${p.year})">Download</button>`
                                        : `<span style="color: #999; font-style: italic;">Payslip will be available after payment</span>`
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

async function viewPayslip(month, year) {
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

function downloadPayslip(month, year) {
    window.location.href = `/api/payroll/download/${employeeId}/${month}/${year}`;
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

async function loadSummary() {
    const container = document.getElementById('summary-content');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const data = await apiRequest(`/reports/employee/${employeeId}`);
        displaySummary(data.summary);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displaySummary(summary) {
    const container = document.getElementById('summary-content');
    
    const html = `
        <div class="card" style="margin-bottom: 20px;">
            <h3>Employee Information</h3>
            <p><strong>Name:</strong> ${summary.employee.name}</p>
            <p><strong>Employee ID:</strong> ${summary.employee.employee_id}</p>
            <p><strong>Department:</strong> ${summary.employee.department}</p>
            <p><strong>Designation:</strong> ${summary.employee.designation}</p>
        </div>
        
        <div class="card">
            <h3>Annual Summary - ${summary.year}</h3>
            <div class="payslip-row">
                <span>Total Gross Salary</span>
                <span>₹${summary.annual_summary.total_gross.toLocaleString('en-IN')}</span>
            </div>
            <div class="payslip-row">
                <span>Total Deductions</span>
                <span>₹${summary.annual_summary.total_deductions.toLocaleString('en-IN')}</span>
            </div>
            <div class="payslip-row total">
                <span>Total Net Salary</span>
                <span>₹${summary.annual_summary.total_net.toLocaleString('en-IN')}</span>
            </div>
            <div style="margin-top: 20px;">
                <p><strong>Total Present Days:</strong> ${summary.annual_summary.total_present_days}</p>
                <p><strong>Total Leave Days:</strong> ${summary.annual_summary.total_leave_days}</p>
                <p><strong>Total Overtime Hours:</strong> ${summary.annual_summary.total_overtime_hours.toFixed(2)}</p>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
}

async function loadAttendance() {
    const container = document.getElementById('attendance-content');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const currentDate = new Date();
        const month = currentDate.getMonth() + 1;
        const year = currentDate.getFullYear();
        
        const data = await apiRequest(`/attendance/${employeeId}/${month}/${year}`);
        displayAttendance(data.attendance, data.summary);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayAttendance(records, summary) {
    const container = document.getElementById('attendance-content');
    
    const html = `
        <div class="card" style="margin-bottom: 20px;">
            <h3>Monthly Summary</h3>
            <p><strong>Total Days:</strong> ${summary.total_days}</p>
            <p><strong>Present Days:</strong> ${summary.present_days}</p>
            <p><strong>Absent Days:</strong> ${summary.absent_days}</p>
            <p><strong>Leave Days:</strong> ${summary.leave_days}</p>
            <p><strong>Total Hours:</strong> ${summary.total_hours.toFixed(2)}</p>
            <p><strong>Overtime Hours:</strong> ${summary.total_overtime.toFixed(2)}</p>
        </div>
        
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Check In</th>
                        <th>Check Out</th>
                        <th>Hours Worked</th>
                        <th>Overtime</th>
                    </tr>
                </thead>
                <tbody>
                    ${records.map(r => `
                        <tr>
                            <td>${r.date}</td>
                            <td><span style="color: ${r.status === 'present' ? '#28a745' : r.status === 'absent' ? '#dc3545' : '#ffc107'}">${r.status}</span></td>
                            <td>${r.check_in || '-'}</td>
                            <td>${r.check_out || '-'}</td>
                            <td>${r.hours_worked ? r.hours_worked.toFixed(2) : '-'}</td>
                            <td>${r.overtime_hours ? r.overtime_hours.toFixed(2) : '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

async function loadNotifications() {
    const container = document.getElementById('notifications-content');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const data = await apiRequest('/notifications');
        displayNotifications(data.notifications);
    } catch (error) {
        container.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayNotifications(notifications) {
    const container = document.getElementById('notifications-content');
    
    if (notifications.length === 0) {
        container.innerHTML = '<p>No notifications.</p>';
        return;
    }
    
    const html = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Title</th>
                        <th>Message</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${notifications.map(n => `
                        <tr style="${n.read ? '' : 'background: #f0f8ff;'}">
                            <td>${new Date(n.created_at).toLocaleDateString()}</td>
                            <td>${n.type}</td>
                            <td>${n.title}</td>
                            <td>${n.message}</td>
                            <td>${n.read ? 'Read' : '<button class="btn btn-primary" onclick="markAsRead(' + n.id + ')">Mark as Read</button>'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

async function markAsRead(id) {
    try {
        await apiRequest(`/notifications/${id}/read`, {
            method: 'PUT'
        });
        loadNotifications();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

