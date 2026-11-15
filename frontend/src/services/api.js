/**
 * StudentOS API Client
 * Manages HTTP communication with the Express backend on VITE_API_URL.
 * Automatically injects authentication tokens and handles error responses.
 */

const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  'http://localhost:5000/api';

import { DEFAULT_ACADEMIC_BRANCHES } from '../config/academicBranches.js';

let inMemoryToken = null;

/**
 * Returns stored authentication token from localStorage or in-memory fallback.
 */
export function getStoredToken() {
  if (typeof localStorage !== 'undefined') {
    try {
      return localStorage.getItem('studentos_token') || inMemoryToken;
    } catch (e) {
      return inMemoryToken;
    }
  }
  return inMemoryToken;
}

/**
 * Persists authentication token in localStorage and in-memory.
 */
export function setStoredToken(token) {
  inMemoryToken = token || null;
  if (typeof localStorage !== 'undefined') {
    try {
      if (token) {
        localStorage.setItem('studentos_token', token);
      } else {
        localStorage.removeItem('studentos_token');
      }
    } catch (e) {
      console.warn('Could not write token to localStorage:', e);
    }
  }
}

/**
 * Generic fetch wrapper with token injection and structured error handling.
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getStoredToken();

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    const errorMessage =
      data?.error?.message ||
      data?.message ||
      `Request failed with status ${response.status}: ${response.statusText}`;

    const error = new Error(errorMessage);
    error.status = response.status;
    error.data = data;
    error.details = data?.error?.details || null;
    throw error;
  }

  return data;
}

// ==========================================
// SYSTEM & HEALTH
// ==========================================

export async function checkBackendHealth() {
  try {
    const data = await request('/health');
    return { connected: true, data };
  } catch (error) {
    return { connected: false, error: error.message };
  }
}

// ==========================================
// AUTHENTICATION & ONBOARDING
// ==========================================

export async function loginUser(email, password) {
  const result = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (result?.data?.token) {
    setStoredToken(result.data.token);
  }
  return result;
}

export async function fetchAcademicBranches() {
  try {
    const data = await request('/academic-branches');
    return data?.data?.branches || data?.branches || DEFAULT_ACADEMIC_BRANCHES;
  } catch (e) {
    return DEFAULT_ACADEMIC_BRANCHES;
  }
}

export async function registerStudent(studentData) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(studentData),
  });
}

export async function verifyEmailOtp(email, otp) {
  return request('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  });
}

export async function resendOtp(email, purpose = 'email_verification') {
  return request('/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify({ email, purpose }),
  });
}

export async function forgotPassword(email) {
  return request('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function verifyResetOtp(email, otp) {
  return request('/auth/verify-reset-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  });
}

export async function resetPassword(resetToken, newPassword, confirmPassword) {
  return request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ resetToken, newPassword, confirmPassword }),
  });
}

export async function fetchCurrentUser() {
  return request('/auth/me');
}

export async function logoutUser() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    setStoredToken(null);
  }
}

// ==========================================
// DEPARTMENTS (PUBLIC READ)
// ==========================================

export async function fetchDepartments() {
  return request('/departments');
}

// ==========================================
// ADMIN DASHBOARD & MANAGEMENT
// ==========================================

export async function fetchPendingStudents(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  return request(`/admin/students/pending${query.toString() ? `?${query.toString()}` : ''}`);
}

export async function fetchAdminStudents(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.approvalStatus) query.set('approvalStatus', params.approvalStatus);
  if (params.isApproved !== undefined) query.set('isApproved', params.isApproved);
  if (params.accountStatus) query.set('accountStatus', params.accountStatus);
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  return request(`/admin/students${query.toString() ? `?${query.toString()}` : ''}`);
}

export async function approveStudent(studentId) {
  return request(`/admin/students/${encodeURIComponent(studentId)}/approve`, {
    method: 'POST',
  });
}

export async function rejectStudent(studentId, reason) {
  return request(`/admin/students/${encodeURIComponent(studentId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function updateStudentAccountStatus(studentId, status) {
  return request(`/admin/students/${encodeURIComponent(studentId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchAdminStaff(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.departmentId) query.set('departmentId', params.departmentId);
  if (params.accountStatus) query.set('accountStatus', params.accountStatus);

  return request(`/admin/staff${query.toString() ? `?${query.toString()}` : ''}`);
}

export async function createAdminStaff(staffData) {
  return request('/admin/staff', {
    method: 'POST',
    body: JSON.stringify(staffData),
  });
}

export async function updateAdminStaff(staffId, data) {
  return request(`/admin/staff/${encodeURIComponent(staffId)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function updateAdminStaffStatus(staffId, status) {
  return request(`/admin/staff/${encodeURIComponent(staffId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function createDepartment(departmentData) {
  return request('/departments', {
    method: 'POST',
    body: JSON.stringify(departmentData),
  });
}

export async function updateDepartment(departmentId, data) {
  return request(`/departments/${encodeURIComponent(departmentId)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function toggleDepartmentStatus(departmentId, isActive) {
  return request(`/departments/${encodeURIComponent(departmentId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function fetchAuditLogs(params = {}) {
  const query = new URLSearchParams();
  if (params.category) query.set('category', params.category);
  if (params.action) query.set('action', params.action);
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  return request(`/admin/audit-logs${query.toString() ? `?${query.toString()}` : ''}`);
}

// ==========================================
// STAFF DASHBOARD & DOCUMENTS
// ==========================================

export async function fetchStaffProfile() {
  return request('/staff/profile');
}

export async function updateStaffProfile(profileData) {
  return request('/staff/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData),
  });
}

export async function fetchStaffDepartment() {
  return request('/staff/department');
}

export async function fetchStaffDashboard() {
  return request('/staff/dashboard');
}

export async function fetchStaffDocuments(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category) query.set('category', params.category);
  if (params.visibility) query.set('visibility', params.visibility);
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  return request(`/staff/documents${query.toString() ? `?${query.toString()}` : ''}`);
}

export async function uploadStaffDocument(formData) {
  return request('/staff/documents', {
    method: 'POST',
    body: formData,
  });
}

export async function updateStaffDocument(docId, updateData) {
  return request(`/staff/documents/${encodeURIComponent(docId)}`, {
    method: 'PUT',
    body: JSON.stringify(updateData),
  });
}

export async function deleteStaffDocument(docId) {
  return request(`/staff/documents/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
  });
}

// ==========================================
// STUDENT DASHBOARD & RESOURCES
// ==========================================

export async function fetchStudentProfile() {
  return request('/student/profile');
}

export async function updateStudentProfile(profileData) {
  return request('/student/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData),
  });
}

export async function fetchStudentDashboard() {
  return request('/student/dashboard');
}

export async function fetchStudentDepartments() {
  return request('/student/departments');
}

export async function fetchStudentDocuments(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.department) query.set('department', params.department);
  if (params.category) query.set('category', params.category);
  if (params.page) query.set('page', params.page);
  if (params.limit) query.set('limit', params.limit);

  return request(`/student/documents${query.toString() ? `?${query.toString()}` : ''}`);
}

export async function fetchStudentDocumentById(docId) {
  return request(`/student/documents/${encodeURIComponent(docId)}`);
}

export async function queryStudentAi(payload) {
  return request('/student/ai/query', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// LEGACY CHAT, RAG & DOCUMENTS (COMPATIBILITY)
// ==========================================

export async function sendChatMessage(payload) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function queryRag(payload) {
  return request('/rag/query', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchRagStatus() {
  return request('/rag/status');
}

export async function fetchDocuments(filters = {}) {
  const params = new URLSearchParams();
  if (filters.course && filters.course !== 'ALL') params.set('course', filters.course);
  if (filters.search) params.set('search', filters.search);

  return request(`/documents${params.toString() ? `?${params.toString()}` : ''}`);
}

export async function uploadDocument(data) {
  return request('/documents/upload', {
    method: 'POST',
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
}

export async function fetchDocumentText(id) {
  return request(`/documents/${encodeURIComponent(id)}/text`);
}

export async function deleteDocument(id) {
  return request(`/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export { API_BASE_URL };
