import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { bootstrapAdmin, seedDepartments } from '../src/config/bootstrap.js';
import { User } from '../src/models/user.model.js';
import { Department } from '../src/models/department.model.js';
import { Document } from '../src/models/document.model.js';
import { AuditLog } from '../src/models/auditLog.model.js';
import { AuthService } from '../src/services/auth.service.js';
import { AdminService } from '../src/services/admin.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 5105;
let server;
let baseUrl;

async function startServer() {
  await connectDatabase();
  await bootstrapAdmin();
  await seedDepartments();

  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      baseUrl = `http://localhost:${PORT}`;
      resolve();
    });
  });
}

async function stopServer() {
  return new Promise((resolve) => {
    if (server) {
      server.close(async () => {
        await disconnectDatabase();
        resolve();
      });
    } else {
      disconnectDatabase().then(resolve);
    }
  });
}

async function request(endpoint, options = {}) {
  const url = `${baseUrl}${endpoint}`;
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  let body = null;
  try {
    body = await response.json();
  } catch (e) {
    body = null;
  }

  return { status: response.status, body };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.error(`FAIL: ${message}`);
    failed++;
  }
}

async function runPhase6Tests() {
  console.log('=====================================================================');
  console.log('   StudentOS Phase 6: Staff and Student Backend Test Suite           ');
  console.log('=====================================================================\n');

  await startServer();

  try {
    const timestamp = Date.now();

    // 1. Setup Departments
    const deptScholarship = await Department.findOne({ code: 'SCHOLARSHIP' });
    const deptSports = await Department.findOne({ code: 'SPORTS' });
    assert(deptScholarship && deptSports, 'Verified Scholarship and Sports departments exist');

    // 2. Fetch Admin
    const adminUser = await User.findOne({ role: 'admin' });
    assert(adminUser !== null, 'Admin user found for management actions');
    const adminToken = AuthService.generateToken(adminUser);

    // 3. Create Staff A (Scholarship) & Staff B (Sports)
    const staffEmailA = `staff.scholarship.${timestamp}@college.edu`;
    const staffEmailB = `staff.sports.${timestamp}@college.edu`;
    const defaultPassword = 'StaffPassword123!';

    const staffARes = await AdminService.createStaff({
      name: 'Scholarship Officer',
      email: staffEmailA,
      departmentId: deptScholarship._id,
      designation: 'Scholarship Coordinator',
      employeeId: `EMP-${timestamp}-A`,
      initialPassword: defaultPassword,
      adminUser,
    });
    const staffAUser = staffARes.staff;
    const staffAToken = AuthService.generateToken(staffAUser);

    const staffBRes = await AdminService.createStaff({
      name: 'Sports Officer',
      email: staffEmailB,
      departmentId: deptSports._id,
      designation: 'Sports Director',
      employeeId: `EMP-${timestamp}-B`,
      initialPassword: defaultPassword,
      adminUser,
    });
    const staffBUser = staffBRes.staff;
    const staffBToken = AuthService.generateToken(staffBUser);

    assert(staffAUser && staffBUser, 'Created Staff A (Scholarship) and Staff B (Sports)');

    // 4. Setup Students: Approved, Pending, Suspended, Unverified
    const approvedStudentEmail = `approved.student.${timestamp}@college.edu`;
    const approvedStudent = await User.create({
      name: 'Approved Student',
      email: approvedStudentEmail,
      passwordHash: await AuthService.hashPassword(defaultPassword),
      role: 'student',
      isEmailVerified: true,
      isApproved: true,
      accountStatus: 'active',
      verificationType: 'manual_verified',
      studentProfile: {
        prn: `PRN-${timestamp}`,
        academicYear: '3rd Year',
        division: 'A',
      },
      tokenVersion: 0,
    });
    const studentToken = AuthService.generateToken(approvedStudent);

    const pendingStudent = await User.create({
      name: 'Pending Student',
      email: `pending.student.${timestamp}@college.edu`,
      passwordHash: await AuthService.hashPassword(defaultPassword),
      role: 'student',
      isEmailVerified: true,
      isApproved: false,
      accountStatus: 'pending',
      tokenVersion: 0,
    });
    const pendingStudentToken = AuthService.generateToken(pendingStudent);

    const suspendedStudent = await User.create({
      name: 'Suspended Student',
      email: `suspended.student.${timestamp}@college.edu`,
      passwordHash: await AuthService.hashPassword(defaultPassword),
      role: 'student',
      isEmailVerified: true,
      isApproved: true,
      accountStatus: 'suspended',
      tokenVersion: 0,
    });
    const suspendedStudentToken = AuthService.generateToken(suspendedStudent);

    const unverifiedStudent = await User.create({
      name: 'Unverified Student',
      email: `unverified.student.${timestamp}@college.edu`,
      passwordHash: await AuthService.hashPassword(defaultPassword),
      role: 'student',
      isEmailVerified: false,
      isApproved: false,
      accountStatus: 'pending',
      tokenVersion: 0,
    });
    const unverifiedStudentToken = AuthService.generateToken(unverifiedStudent);

    // ==========================================
    // TEST 1: Staff Profile & Department View
    // ==========================================
    console.log('\n--- Test Group 1: Staff Profile & Department ---');
    const profileRes = await request('/api/staff/profile', {
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(profileRes.status === 200, 'GET /api/staff/profile returns HTTP 200 OK');
    assert(profileRes.body.data.profile.role === 'staff', 'Staff profile confirms role: "staff"');
    assert(
      profileRes.body.data.profile.department._id === deptScholarship._id.toString(),
      'Staff profile correctly populates assigned Scholarship department'
    );

    const deptRes = await request('/api/staff/department', {
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(deptRes.status === 200, 'GET /api/staff/department returns HTTP 200 OK');
    assert(deptRes.body.data.department.code === 'SCHOLARSHIP', 'Department details match SCHOLARSHIP');
    assert(typeof deptRes.body.data.stats.totalDocumentsCount === 'number', 'Reports department stats');

    // ==========================================
    // TEST 2: Staff Dashboard
    // ==========================================
    console.log('\n--- Test Group 2: Staff Dashboard ---');
    const staffDashRes = await request('/api/staff/dashboard', {
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(staffDashRes.status === 200, 'GET /api/staff/dashboard returns HTTP 200 OK');
    assert(staffDashRes.body.data.metrics !== undefined, 'Dashboard provides department metrics');

    // ==========================================
    // TEST 3: Staff Profile Update & Security Guards
    // ==========================================
    console.log('\n--- Test Group 3: Staff Profile Update & Security Guards ---');
    const updateProfileRes = await request('/api/staff/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: JSON.stringify({
        name: 'Updated Scholarship Coordinator',
        staffProfile: { designation: 'Head Coordinator' },
      }),
    });
    assert(updateProfileRes.status === 200, 'PUT /api/staff/profile succeeds for permitted fields');
    assert(updateProfileRes.body.data.profile.name === 'Updated Scholarship Coordinator', 'Name updated');

    // Forbidden: staff attempting to change role or department
    const exploitRoleRes = await request('/api/staff/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert(exploitRoleRes.status === 403, 'Staff cannot change own role (HTTP 403 Forbidden)');

    const exploitDeptRes = await request('/api/staff/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: JSON.stringify({ department: deptSports._id }),
    });
    assert(exploitDeptRes.status === 403, 'Staff cannot change own department (HTTP 403 Forbidden)');

    // Forbidden: staff accessing admin routes
    const adminAccessRes = await request('/api/admin/students', {
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(adminAccessRes.status === 403, 'Staff cannot access Admin routes (HTTP 403 Forbidden)');

    // ==========================================
    // TEST 4: Staff Document Upload & Mandatory Department Derivation
    // ==========================================
    console.log('\n--- Test Group 4: Document Upload & Department Derivation ---');
    const noticePdfPath = path.resolve(__dirname, '../test-assets/College_Notice_Exam_Schedule.pdf');
    const pdfBuffer = fs.readFileSync(noticePdfPath);

    // Document 1: Public/Student-facing document uploaded by Staff A
    const pdfBlob1 = new Blob([pdfBuffer], { type: 'application/pdf' });
    const formData1 = new FormData();
    formData1.append('file', pdfBlob1, 'Scholarship_Notice_2026.pdf');
    formData1.append('title', 'State Merit Scholarship Application Guidelines 2026');
    formData1.append('category', 'Scholarship');
    formData1.append('visibility', 'student');
    // Attempt exploit: Staff A tries to claim this document is for SPORTS department
    formData1.append('department', deptSports._id.toString());
    formData1.append('departmentId', deptSports._id.toString());

    const upload1Res = await request('/api/staff/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: formData1,
    });

    assert(upload1Res.status === 201, 'POST /api/staff/documents returns HTTP 201 Created');
    const doc1 = upload1Res.body.data.document;
    assert(doc1.title === 'State Merit Scholarship Application Guidelines 2026', 'Document title preserved');
    assert(
      doc1.department._id === deptScholarship._id.toString(),
      'MANDATORY SECURITY: Department strictly derived from Staff A (Scholarship), ignoring submitted Sports ID'
    );
    assert(doc1.visibility === 'student', 'Visibility set to "student"');

    // Document 2: Internal department-only document uploaded by Staff A
    const pdfBlob2 = new Blob([pdfBuffer], { type: 'application/pdf' });
    const formData2 = new FormData();
    formData2.append('file', pdfBlob2, 'Internal_Scholarship_Audit.pdf');
    formData2.append('title', 'Internal Scholarship Verification Protocol');
    formData2.append('category', 'Internal Memo');
    formData2.append('visibility', 'department');

    const upload2Res = await request('/api/staff/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: formData2,
    });
    assert(upload2Res.status === 201, 'POST /api/staff/documents (internal) returns HTTP 201 Created');
    const doc2 = upload2Res.body.data.document;
    assert(doc2.visibility === 'department', 'Document 2 visibility set to "department"');

    // Verify Staff A sees both documents
    const staffDocsRes = await request('/api/staff/documents', {
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(staffDocsRes.status === 200, 'GET /api/staff/documents returns HTTP 200 OK');
    assert(staffDocsRes.body.data.documents.length >= 2, 'Staff A sees their department documents');

    // ==========================================
    // TEST 5: Cross-Department Isolation (Staff B cannot access Staff A's docs)
    // ==========================================
    console.log('\n--- Test Group 5: Cross-Department Isolation ---');
    const staffBDocsRes = await request('/api/staff/documents', {
      headers: { Authorization: `Bearer ${staffBToken}` },
    });
    assert(staffBDocsRes.status === 200, 'GET /api/staff/documents for Staff B returns HTTP 200 OK');
    const staffBDocIds = staffBDocsRes.body.data.documents.map((d) => d._id);
    assert(!staffBDocIds.includes(doc1._id), 'Staff B list does NOT include Staff A document 1');
    assert(!staffBDocIds.includes(doc2._id), 'Staff B list does NOT include Staff A document 2');

    // Staff B attempts GET Staff A's document
    const crossGetRes = await request(`/api/staff/documents/${doc1._id}`, {
      headers: { Authorization: `Bearer ${staffBToken}` },
    });
    assert(crossGetRes.status === 403, 'Staff B GET cross-department document is blocked (HTTP 403 Forbidden)');

    // Staff B attempts PUT Staff A's document
    const crossPutRes = await request(`/api/staff/documents/${doc1._id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffBToken}` },
      body: JSON.stringify({ title: 'Tampered Title by Sports Staff' }),
    });
    assert(crossPutRes.status === 403, 'Staff B PUT cross-department document is blocked (HTTP 403 Forbidden)');

    // Staff B attempts DELETE Staff A's document
    const crossDelRes = await request(`/api/staff/documents/${doc1._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffBToken}` },
    });
    assert(crossDelRes.status === 403, 'Staff B DELETE cross-department document is blocked (HTTP 403 Forbidden)');

    // ==========================================
    // TEST 6: Staff A Updates & Deletes with Retention Policy
    // ==========================================
    console.log('\n--- Test Group 6: Update & Retention Policy ---');
    const updateDocRes = await request(`/api/staff/documents/${doc1._id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffAToken}` },
      body: JSON.stringify({ title: 'State Merit Scholarship Application Guidelines 2026 (Updated)' }),
    });
    assert(updateDocRes.status === 200, 'Staff A updates own document successfully');
    assert(
      updateDocRes.body.data.document.title === 'State Merit Scholarship Application Guidelines 2026 (Updated)',
      'Document title updated'
    );

    // Delete doc2 (internal doc)
    const deleteDocRes = await request(`/api/staff/documents/${doc2._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffAToken}` },
    });
    assert(deleteDocRes.status === 200, 'DELETE /api/staff/documents/:id returns HTTP 200 OK');

    // Verify soft-delete in database
    const dbDoc2 = await Document.findById(doc2._id);
    assert(dbDoc2.isDeleted === true, 'Retention policy: Document is marked isDeleted: true');
    assert(dbDoc2.deletedAt !== null, 'Retention policy: deletedAt timestamp recorded');
    assert(dbDoc2.deletedBy.toString() === staffAUser._id.toString(), 'Retention policy: deletedBy staff recorded');

    // ==========================================
    // TEST 7: Student Backend Dashboard & Permissions
    // ==========================================
    console.log('\n--- Test Group 7: Student Dashboard & Permissions ---');
    const studentProfileRes = await request('/api/student/profile', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentProfileRes.status === 200, 'GET /api/student/profile returns HTTP 200 OK');
    assert(studentProfileRes.body.data.profile.role === 'student', 'Student profile confirms role: "student"');

    // Student updates permitted fields
    const studentUpdateRes = await request('/api/student/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({
        studentProfile: { rollNumber: 'CS-2026-42', division: 'B' },
      }),
    });
    assert(studentUpdateRes.status === 200, 'PUT /api/student/profile succeeds for permitted fields');
    assert(studentUpdateRes.body.data.profile.studentProfile.rollNumber === 'CS-2026-42', 'Roll number updated');

    // Student forbidden from modifying PRN, role, approval
    const studentPrnRes = await request('/api/student/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ prn: 'TAMPERED_PRN' }),
    });
    assert(studentPrnRes.status === 403, 'Student cannot modify own PRN (HTTP 403 Forbidden)');

    const studentDashRes = await request('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentDashRes.status === 200, 'GET /api/student/dashboard returns HTTP 200 OK');
    assert(Array.isArray(studentDashRes.body.data.departments), 'Student dashboard lists active departments');
    assert(Array.isArray(studentDashRes.body.data.quickServices), 'Student dashboard provides quick college services');

    // ==========================================
    // TEST 8: Document Visibility Rules for Students
    // ==========================================
    console.log('\n--- Test Group 8: Document Visibility Rules ---');
    const studentDocsRes = await request('/api/student/documents', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentDocsRes.status === 200, 'GET /api/student/documents returns HTTP 200 OK');
    const studentVisibleIds = studentDocsRes.body.data.documents.map((d) => d._id);

    // Rule: Student sees document with visibility: 'student'
    assert(studentVisibleIds.includes(doc1._id), 'Student can access document with visibility: "student"');

    // Rule: Student does NOT see document with visibility: 'department' or deleted docs
    assert(!studentVisibleIds.includes(doc2._id), 'Student CANNOT access department-only or deleted document');

    // Direct access restriction test: student attempts GET on internal doc
    const directDocRes = await request(`/api/student/documents/${doc2._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(
      directDocRes.status === 403 || directDocRes.status === 404,
      'Direct GET on department-only document is blocked (HTTP 403 or 404)'
    );

    // Student cannot access staff or admin routes
    const studentStaffRes = await request('/api/staff/profile', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentStaffRes.status === 403, 'Student cannot access Staff APIs (HTTP 403 Forbidden)');

    const studentAdminRes = await request('/api/admin/students', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentAdminRes.status === 403, 'Student cannot access Admin APIs (HTTP 403 Forbidden)');

    // ==========================================
    // TEST 9: Pending / Suspended / Unverified Students Blocked
    // ==========================================
    console.log('\n--- Test Group 9: Inactive Students Blocked ---');
    const pendingRes = await request('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${pendingStudentToken}` },
    });
    assert(pendingRes.status === 403, 'Pending student is blocked from Student APIs (HTTP 403 Forbidden)');

    const suspendedRes = await request('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${suspendedStudentToken}` },
    });
    assert(suspendedRes.status === 403, 'Suspended student is blocked from Student APIs (HTTP 403 Forbidden)');

    const unverifiedRes = await request('/api/student/dashboard', {
      headers: { Authorization: `Bearer ${unverifiedStudentToken}` },
    });
    assert(unverifiedRes.status === 403, 'Unverified student is blocked from Student APIs (HTTP 403 Forbidden)');

    // ==========================================
    // TEST 10: Student AI Query Functionality
    // ==========================================
    console.log('\n--- Test Group 10: Student AI Integration ---');
    const aiQueryRes = await request('/api/student/ai/query', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ question: 'What is the scholarship policy?' }),
    });
    assert(aiQueryRes.status === 200, 'POST /api/student/ai/query returns HTTP 200 OK');
    assert(aiQueryRes.body.data !== undefined, 'AI query returned grounded response payload');

    // ==========================================
    // TEST 11: Audit Logging Verification
    // ==========================================
    console.log('\n--- Test Group 11: Audit Logging ---');
    const uploadAudit = await AuditLog.findOne({ action: 'DOCUMENT_UPLOADED', 'details.documentId': doc1._id.toString() });
    assert(uploadAudit !== null, 'AuditLog recorded DOCUMENT_UPLOADED');

    const updateAudit = await AuditLog.findOne({ action: 'DOCUMENT_UPDATED', 'details.documentId': doc1._id.toString() });
    assert(updateAudit !== null, 'AuditLog recorded DOCUMENT_UPDATED');

    const deleteAudit = await AuditLog.findOne({ action: 'DOCUMENT_DELETED', 'details.documentId': doc2._id.toString() });
    assert(deleteAudit !== null, 'AuditLog recorded DOCUMENT_DELETED with retention metadata');

    console.log('\n---------------------------------------------------------------------');
    console.log(`Phase 6 Results: ${passed} passed, ${failed} failed.`);
    console.log('---------------------------------------------------------------------\n');
  } catch (error) {
    console.error('Test execution failed with unhandled exception:', error);
    failed++;
  } finally {
    await stopServer();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runPhase6Tests();
