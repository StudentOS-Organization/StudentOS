import assert from 'assert/strict';
import app from '../src/app.js';
import config from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { runBootstrap } from '../src/config/bootstrap.js';
import { User } from '../src/models/user.model.js';
import { Department } from '../src/models/department.model.js';
import { AuditLog } from '../src/models/auditLog.model.js';

let server;
let baseUrl;

async function startTestServer() {
  await connectDatabase();
  await runBootstrap();
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
}

async function stopTestServer() {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
}

async function runTests() {
  console.log('\n=====================================================================');
  console.log('   StudentOS Phase 5: Admin Approvals, Staff & Department Management  ');
  console.log('=====================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`FAIL: ${name}`);
      console.error(err);
      failed++;
    }
  }

  config.nodeEnv = 'test';
  await startTestServer();

  let adminToken = '';
  let studentToken = '';
  let staffToken = '';

  let scholarshipDept;
  let placementDept;
  let createdStaffId = '';
  let studentId = '';
  const studentEmail = `student.p5.${Date.now()}@college.edu`;
  const studentPass = 'StudentPass2026!';
  const staffEmail = `staff.p5.${Date.now()}@college.edu`;
  const staffPass = 'StaffInitialPass2026!';

  try {
    // Setup 1: Log in Admin
    await test('Admin logs in and obtains JWT token with role "admin"', async () => {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: config.admin.defaultEmail,
          password: config.admin.defaultPassword,
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.data.user.role, 'admin');
      adminToken = json.data.token;
      assert.ok(adminToken);
    });

    // Setup 2: Fetch departments
    await test('Initial 6 college departments are seeded and available', async () => {
      const res = await fetch(`${baseUrl}/departments`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(json.data.departments.length >= 6);

      const codes = json.data.departments.map((d) => d.code);
      assert.ok(codes.includes('SCHOLARSHIP'));
      assert.ok(codes.includes('SPORTS'));
      assert.ok(codes.includes('BUS'));
      assert.ok(codes.includes('PLACEMENT'));
      assert.ok(codes.includes('LIBRARY'));
      assert.ok(codes.includes('OFFICE'));

      scholarshipDept = json.data.departments.find((d) => d.code === 'SCHOLARSHIP');
      placementDept = json.data.departments.find((d) => d.code === 'PLACEMENT');
    });

    // Setup 3: Register a student
    await test('Student registers publicly and is initially unapproved', async () => {
      const regRes = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'P5 Candidate Student',
          email: studentEmail,
          password: studentPass,
          confirmPassword: studentPass,
          academicBranch: 'Computer Science & Engineering',
          rollNumber: 'SCH-P5-99',
          academicYear: '3rd Year',
        }),
      });

      assert.equal(regRes.status, 201);
      const regJson = await regRes.json();
      studentId = regJson.data.user.id;
      assert.equal(regJson.data.user.isApproved, false);
      assert.equal(regJson.data.user.accountStatus, 'pending');
    });

    // Test 1: Access Control on /api/admin/*
    await test('Access Control: Non-admin users cannot access /api/admin/* endpoints', async () => {
      // 1. Anonymous (no token)
      const resAnon = await fetch(`${baseUrl}/admin/students`);
      assert.equal(resAnon.status, 401, 'Anonymous request must be rejected (401)');

      // 2. Student token (temporarily approved to get token)
      await User.findByIdAndUpdate(studentId, { isEmailVerified: true, isApproved: true, accountStatus: 'active' });
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: studentEmail, password: studentPass }),
      });
      studentToken = (await loginRes.json()).data.token;

      // Student tries to access admin routes
      const resStudent = await fetch(`${baseUrl}/admin/students`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.equal(resStudent.status, 403, 'Student access to /api/admin must be forbidden (403)');

      const resStudentAudit = await fetch(`${baseUrl}/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.equal(resStudentAudit.status, 403);

      // Revert student back to unverified / unapproved state for testing approval workflow
      await User.findByIdAndUpdate(studentId, { isEmailVerified: false, isApproved: false, accountStatus: 'pending' });
    });

    // Test 2: List and search students
    await test('GET /api/admin/students lists registered students with filters and search', async () => {
      const res = await fetch(`${baseUrl}/admin/students?search=P5-99`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data.students));
      assert.ok(json.data.students.length >= 1);
      assert.equal(json.data.students[0].email, studentEmail);
      assert.equal(json.data.students[0].academicBranch, 'Computer Science & Engineering');
    });

    // Test 3: Cannot approve student before email verification
    await test('POST /api/admin/students/:id/approve rejects unverified student', async () => {
      const res = await fetch(`${baseUrl}/admin/students/${studentId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.match(json.error.message, /before their email address has been verified/i);
    });

    // Test 4: Approve student after email verification
    await test('POST /api/admin/students/:id/approve approves verified student with manual_verified', async () => {
      // Simulate student email verification
      await User.findByIdAndUpdate(studentId, { isEmailVerified: true });

      const res = await fetch(`${baseUrl}/admin/students/${studentId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(json.data.student.isApproved, true);
      assert.equal(json.data.student.accountStatus, 'active');
      assert.equal(json.data.student.verificationType, 'manual_verified', 'Must use manual_verified');

      // Student can now log in
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: studentEmail, password: studentPass }),
      });
      assert.equal(loginRes.status, 200);
    });

    // Test 5: Reject student
    await test('POST /api/admin/students/:id/reject marks student rejected and logs reason', async () => {
      const rejectRes = await fetch(`${baseUrl}/admin/students/${studentId}/reject`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reason: 'Invalid college enrollment roll number provided.' }),
      });

      assert.equal(rejectRes.status, 200);
      const json = await rejectRes.json();
      assert.equal(json.data.student.isApproved, false);
      assert.equal(json.data.student.accountStatus, 'rejected');
      assert.equal(json.data.student.rejectionReason, 'Invalid college enrollment roll number provided.');

      // Login is now blocked with 403
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: studentEmail, password: studentPass }),
      });
      assert.equal(loginRes.status, 403);
      const loginJson = await loginRes.json();
      assert.match(loginJson.error.message, /Invalid college enrollment roll number/);
    });

    // Test 6: Activate / deactivate student account
    await test('PATCH /api/admin/students/:id/status updates student account status', async () => {
      // Reactivate
      const res = await fetch(`${baseUrl}/admin/students/${studentId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'active' }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.data.student.accountStatus, 'active');
    });

    // Test 7: Create Staff Account
    await test('POST /api/admin/staff creates pre-approved department staff account', async () => {
      const res = await fetch(`${baseUrl}/admin/staff`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Placement Officer',
          email: staffEmail,
          departmentId: placementDept._id,
          designation: 'Training & Placement Officer',
          employeeId: 'EMP-TPO-01',
          initialPassword: staffPass,
        }),
      });

      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(json.data.staff.role, 'staff');
      assert.equal(json.data.staff.department.code, 'PLACEMENT');
      assert.equal(json.data.staff.passwordHash, undefined, 'Never expose password hash');

      createdStaffId = json.data.staff.id;

      // Staff logs in with initial password
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: staffEmail, password: staffPass }),
      });
      assert.equal(loginRes.status, 200);
      const loginJson = await loginRes.json();
      staffToken = loginJson.data.token;
      assert.equal(loginJson.data.user.role, 'staff');
      assert.equal(loginJson.data.user.department.name, placementDept.name);

      // Staff cannot access admin routes
      const adminAttempt = await fetch(`${baseUrl}/admin/staff`, {
        headers: { Authorization: `Bearer ${staffToken}` },
      });
      assert.equal(adminAttempt.status, 403, 'Staff cannot access admin routes (403)');
    });

    // Test 8: List staff accounts
    await test('GET /api/admin/staff lists staff accounts with department information', async () => {
      const res = await fetch(`${baseUrl}/admin/staff`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(json.data.staffList.length >= 1);
      const staffMember = json.data.staffList.find((s) => s.email === staffEmail);
      assert.ok(staffMember);
      assert.equal(staffMember.department.code, 'PLACEMENT');
    });

    // Test 9: Update staff details
    await test('PUT /api/admin/staff/:id updates permitted staff details', async () => {
      const res = await fetch(`${baseUrl}/admin/staff/${createdStaffId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          designation: 'Senior Placement Coordinator',
          employeeId: 'EMP-TPO-99',
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.data.staff.staffProfile.designation, 'Senior Placement Coordinator');
      assert.equal(json.data.staff.staffProfile.employeeId, 'EMP-TPO-99');
    });

    // Test 10: Department Management (Create, Edit, Toggle Status)
    let newDeptId = '';
    const testDeptCode = `DEPT_${Date.now()}`;
    const testDeptName = `Test Department ${Date.now()}`;

    await test('Admin creates, updates, and safely toggles department status without deleting records', async () => {
      // 1. Create department
      const createRes = await fetch(`${baseUrl}/departments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: testDeptName,
          code: testDeptCode,
          description: 'Hostel room allocations, fee schedules, and mess circulars.',
          location: 'Hostel Block B, Office 1',
        }),
      });

      assert.equal(createRes.status, 201);
      const createJson = await createRes.json();
      assert.equal(createJson.data.department.code, testDeptCode);
      newDeptId = createJson.data.department._id;

      // 2. Update department
      const updateRes = await fetch(`${baseUrl}/departments/${newDeptId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          location: 'Hostel Block A, Ground Floor',
        }),
      });
      assert.equal(updateRes.status, 200);
      const updateJson = await updateRes.json();
      assert.equal(updateJson.data.department.location, 'Hostel Block A, Ground Floor');

      // 3. Deactivate department safely
      const statusRes = await fetch(`${baseUrl}/departments/${newDeptId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(statusRes.status, 200);
      const statusJson = await statusRes.json();
      assert.equal(statusJson.data.department.isActive, false);

      // Verify department still exists in database and is not deleted
      const deptInDb = await Department.findById(newDeptId);
      assert.ok(deptInDb, 'Department record must remain in database');
      assert.equal(deptInDb.isActive, false);

      // Public /api/departments (which filters isActive: true) no longer includes this deactivated department
      const publicRes = await fetch(`${baseUrl}/departments`);
      const publicJson = await publicRes.json();
      const codes = publicJson.data.departments.map((d) => d.code);
      assert.equal(codes.includes(testDeptCode), false, 'Inactive department must not show in active public list');
    });

    // Test 11: Audit Logging of Admin Actions
    await test('AuditLog records all sensitive Admin actions', async () => {
      const res = await fetch(`${baseUrl}/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(json.data.logs.length >= 4);

      const actions = json.data.logs.map((l) => l.action);
      assert.ok(actions.includes('STUDENT_APPROVED'), 'Must record STUDENT_APPROVED');
      assert.ok(actions.includes('STUDENT_REJECTED'), 'Must record STUDENT_REJECTED');
      assert.ok(actions.includes('STAFF_CREATED'), 'Must record STAFF_CREATED');
      assert.ok(actions.includes('DEPARTMENT_CREATED'), 'Must record DEPARTMENT_CREATED');

      // Ensure no passwords or secrets are recorded in audit logs
      const logDetailsStr = JSON.stringify(json.data.logs);
      assert.equal(logDetailsStr.includes(staffPass), false, 'Audit logs must NEVER contain passwords');
      assert.equal(logDetailsStr.includes(studentPass), false, 'Audit logs must NEVER contain passwords');
    });
  } finally {
    await stopTestServer();
  }

  console.log('\n---------------------------------------------------------------------');
  console.log(`Phase 5 Results: ${passed} passed, ${failed} failed.`);
  console.log('---------------------------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error in Phase 5 test suite:', err);
  process.exit(1);
});
