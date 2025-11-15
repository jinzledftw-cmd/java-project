// Authentication utilities

const API_BASE = '/api';

/**
 * Check if user is logged in
 */
function isLoggedIn() {
  return localStorage.getItem('token') !== null;
}

/**
 * Get auth token
 */
function getToken() {
  return localStorage.getItem('token');
}

/**
 * Get current user
 */
function getCurrentUser() {
  const userStr = localStorage.getItem('user');
  return userStr ? JSON.parse(userStr) : null;
}

/**
 * Save auth data
 */
function saveAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

/**
 * Clear auth data
 */
function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

/**
 * Make authenticated API request
 */
async function apiRequest(url, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }

    return data;
  } catch (error) {
    console.error('API request error:', error);
    throw error;
  }
}

/**
 * Login
 */
async function login(email, password) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

  saveAuth(data.token, data.user);
  return data;
}

/**
 * Logout
 */
function logout() {
  clearAuth();
  window.location.href = '/';
}

/**
 * Redirect based on role
 */
function redirectByRole(role) {
  // Admin users redirected to HR page
  if (role === 'admin' || role === 'hr') {
    window.location.href = '/admin';
  } else if (role === 'employee') {
    window.location.href = '/employee';
  } else {
    window.location.href = '/';
  }
}

