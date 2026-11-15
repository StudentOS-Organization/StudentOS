import assert from 'assert/strict';
import app from '../src/app.js';
import config from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { runBootstrap } from '../src/config/bootstrap.js';
import { User } from '../src/models/user.model.js';
import { Department } from '../src/models/department.model.js';
import { Otp } from '../src/models/otp.model.js';
import { AuditLog } from '../src/models/auditLog.model.js';
import { ACADEMIC_BRANCHES } from '../src/config/academicBranches.js';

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

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const response = await fetch(url, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => null);
  return {
    status: response.status,
    headers: response.headers,
    body: data,
  };
}

async function runTests() {
  console.log('\n=====================================================================');
  console.log('   StudentOS: Academic Branch & Student Registration Test Suite      ');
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

  // Set test environment so plainOtp is exposed for automated verification
  config.nodeEnv = 'test';

  await startTestServer();

  try {
    const timestamp = Date.now();
    let studentAEmail = `student.full.${timestamp}@college.edu`;
    let studentBEmail = `student.optional.${timestamp}@college.edu`;
    const studentPassword = 'SecureStudentPass2026!';
    let studentAOtp = null;
    let studentAId = null;
    let adminToken = null;

    // --- CASE 1: Student registration with all required fields ---
    await test('Case 1: Student registration with all required fields', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Arya Sharma',
          email: studentAEmail,
          password: studentPassword,
          confirmPassword: studentPassword,
          academicBranch: 'Computer Science and Engineering',
          academicYear: '2nd Year',
          prn: `PRN-CSE-${timestamp}`,
          rollNumber: '42',
          division: 'A',
        }),
      });

      assert.equal(res.status, 201, `Expected HTTP 201, got ${res.status}: ${JSON.stringify(res.body)}`);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.role, 'student');
      assert.equal(res.body.data.user.academicBranch, 'Computer Science and Engineering');
      assert.equal(res.body.data.user.department, null, 'Students must NOT be assigned administrative departments');
      assert.equal(res.body.data.user.studentProfile.rollNumber, '42');
      assert.equal(res.body.data.user.studentProfile.division, 'A');
      assert.equal(res.body.data.user.isEmailVerified, false);
      assert.equal(res.body.data.user.isApproved, false);
      assert.equal(res.body.data.user.accountStatus, 'pending');

      studentAId = res.body.data.user.id || res.body.data.user._id;
      studentAOtp = res.body.data.user.otp?.plainOtp;
    });

    // --- CASE 2: Student registration with PRN, Roll Number, and Division left blank ---
    await test('Case 2: Student registration with PRN, Roll Number, and Division left blank', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Bhavna Patel',
          email: studentBEmail,
          password: studentPassword,
          confirmPassword: studentPassword,
          academicBranch: 'Information Technology',
          academicYear: '1st Year',
          prn: '',
          rollNumber: '',
          division: '',
        }),
      });

      assert.equal(res.status, 201, `Expected HTTP 201, got ${res.status}`);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.studentProfile.prn, null);
      assert.equal(res.body.data.user.studentProfile.rollNumber, '');
      assert.equal(res.body.data.user.studentProfile.division, '');
      assert.equal(res.body.data.user.academicBranch, 'Information Technology');
    });

    // --- CASE 3: Missing required fields ---
    await test('Case 3a: Missing Full Name is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: '',
          email: `invalid.name.${timestamp}@college.edu`,
          password: studentPassword,
          academicBranch: 'Mechanical Engineering',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /Full name is required/i);
    });

    await test('Case 3b: Missing Email is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Test Student',
          email: '',
          password: studentPassword,
          academicBranch: 'Mechanical Engineering',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /email address is required/i);
    });

    await test('Case 3c: Missing Academic Branch is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Test Student',
          email: `missing.branch.${timestamp}@college.edu`,
          password: studentPassword,
          academicBranch: '',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /Academic Branch is required/i);
    });

    await test('Case 3d: Missing or short Password is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Test Student',
          email: `short.pwd.${timestamp}@college.edu`,
          password: 'short',
          academicBranch: 'Mechanical Engineering',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /Password must be at least 8 characters/i);
    });

    // --- CASE 4: Invalid email format ---
    await test('Case 4: Invalid email format is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Invalid Email User',
          email: 'not-a-valid-email-string',
          password: studentPassword,
          academicBranch: 'Mechanical Engineering',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /valid email address is required/i);
    });

    // --- CASE 5: Duplicate email registration ---
    await test('Case 5: Duplicate email registration is rejected with HTTP 409', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Duplicate User',
          email: studentAEmail, // already registered in Case 1
          password: studentPassword,
          academicBranch: 'Civil Engineering',
          academicYear: '3rd Year',
        }),
      });
      assert.equal(res.status, 409, `Expected HTTP 409 Conflict, got ${res.status}`);
      assert.match(res.body.error.message, /already exists/i);
    });

    // --- CASE 6: Password and Confirm Password mismatch ---
    await test('Case 6: Password and Confirm Password mismatch is rejected', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Mismatch User',
          email: `mismatch.${timestamp}@college.edu`,
          password: 'SecurePassword123!',
          confirmPassword: 'DifferentPassword456!',
          academicBranch: 'Electrical Engineering',
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /do not match/i);
    });

    // --- CASE 7: Academic Branch validation ---
    await test('Case 7a: Reject unrecognized or administrative department as branch', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Invalid Branch User',
          email: `invalid.branch.${timestamp}@college.edu`,
          password: studentPassword,
          academicBranch: 'Scholarship', // Administrative department, NOT an academic branch!
          academicYear: '1st Year',
        }),
      });
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, /Invalid Academic Branch/i);
    });

    await test('Case 7b: Valid configured branch or branch code is normalized and accepted', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'AIDS Student',
          email: `aids.student.${timestamp}@college.edu`,
          password: studentPassword,
          academicBranch: 'AIDS', // Recognized code
          academicYear: '3rd Year',
        }),
      });
      assert.equal(res.status, 201);
      assert.equal(
        res.body.data.user.academicBranch,
        'Artificial Intelligence and Data Science'
      );
    });

    // --- CASE 8: Student email OTP verification ---
    await test('Case 8: Student email OTP verification succeeds and marks emailVerified true', async () => {
      assert(studentAOtp, 'Student A plainOtp must be available in test environment');
      const res = await request('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          otp: studentAOtp,
        }),
      });

      assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.isEmailVerified, true);
      assert.equal(res.body.data.user.isApproved, false, 'Student must remain unapproved after OTP verification');

      // Verify in DB
      const userInDb = await User.findOne({ email: studentAEmail });
      assert.equal(userInDb.isEmailVerified, true);
      assert.equal(userInDb.isApproved, false);
      assert.equal(userInDb.accountStatus, 'pending');
    });

    // --- CASE 9: Student remains pending after email verification (cannot login) ---
    await test('Case 9: Pending student cannot log in before Admin approval', async () => {
      const res = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          password: studentPassword,
        }),
      });

      assert.equal(res.status, 403, `Expected HTTP 403 Forbidden, got ${res.status}`);
      assert.match(res.body.error.message, /awaiting approval/i);
    });

    // --- CASE 10: Admin can approve the student ---
    await test('Case 10: Admin approves student with manual_verified status', async () => {
      // 1. Admin login
      const adminLogin = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: config.admin.defaultEmail,
          password: config.admin.defaultPassword,
        }),
      });
      assert.equal(adminLogin.status, 200);
      adminToken = adminLogin.body.data.token;

      // 2. Approve Student A
      const approveRes = await request(`/admin/students/${studentAId}/approve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({}),
      });

      assert.equal(approveRes.status, 200, `Expected HTTP 200, got ${approveRes.status}`);
      assert.equal(approveRes.body.success, true);
      assert.equal(approveRes.body.data.student.isApproved, true);
      assert.equal(approveRes.body.data.student.verificationType, 'manual_verified');
      assert.equal(approveRes.body.data.student.accountStatus, 'active');
    });

    // --- CASE 11: Student can log in only after approval ---
    await test('Case 11: Approved student logs in, receives token, and accesses Student profile', async () => {
      const loginRes = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          password: studentPassword,
        }),
      });

      assert.equal(loginRes.status, 200);
      assert.equal(loginRes.body.success, true);
      assert.equal(loginRes.body.data.user.role, 'student');
      assert.equal(loginRes.body.data.user.academicBranch, 'Computer Science and Engineering');
      const studentToken = loginRes.body.data.token;

      // Access protected GET /api/student/profile
      const profileRes = await request('/student/profile', {
        method: 'GET',
        headers: { Authorization: `Bearer ${studentToken}` },
      });

      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.body.data.profile.role, 'student');
      assert.equal(
        profileRes.body.data.profile.academicBranch,
        'Computer Science and Engineering'
      );
    });

    // --- CASE 12: Existing Admin and Staff department functionality still works ---
    await test('Case 12: Administrative departments and Staff assignment remain intact and separate', async () => {
      // 1. Verify administrative departments exist in DB
      const depts = await Department.find({ isActive: true });
      const deptCodes = depts.map((d) => d.code);
      assert(deptCodes.includes('SCHOLARSHIP'), 'Scholarship administrative dept must exist');
      assert(deptCodes.includes('SPORTS'), 'Sports administrative dept must exist');
      assert(deptCodes.includes('PLACEMENT'), 'Placement administrative dept must exist');
      assert(deptCodes.includes('BUS'), 'Bus Transport administrative dept must exist');
      assert(deptCodes.includes('LIBRARY'), 'Library administrative dept must exist');
      assert(deptCodes.includes('OFFICE'), 'Office administrative dept must exist');

      const scholarshipDept = depts.find((d) => d.code === 'SCHOLARSHIP');

      // 2. Admin creates a Staff member assigned to Scholarship administrative department
      const staffEmail = `staff.scholarship.${timestamp}@college.edu`;
      const staffCreateRes = await request('/admin/staff', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: 'Scholarship Staff Officer',
          email: staffEmail,
          departmentId: scholarshipDept._id,
          initialPassword: 'StaffPasswordSecure123!',
          designation: 'Scholarship In-charge',
          employeeId: `EMP-${timestamp}`,
        }),
      });

      assert.equal(staffCreateRes.status, 201);
      assert.equal(staffCreateRes.body.data.staff.role, 'staff');
      assert.equal(
        staffCreateRes.body.data.staff.department.code,
        'SCHOLARSHIP',
        'Staff department strictly points to administrative department'
      );
    });

    // --- CASE 13: Existing login, Forgot Password, and Brevo OTP functionality still works ---
    await test('Case 13: Forgot Password, OTP reset, and password update works for student', async () => {
      // 1. Request forgot password
      const forgotRes = await request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: studentAEmail }),
      });
      assert.equal(forgotRes.status, 200);

      // In test mode, plainOtp is attached
      const resetOtp = forgotRes.body.data?.plainOtp;
      assert(resetOtp, 'Reset OTP must be returned in test mode');

      // 2. Verify reset OTP
      const verifyResetRes = await request('/auth/verify-reset-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          otp: resetOtp,
        }),
      });
      assert.equal(verifyResetRes.status, 200);
      const resetToken = verifyResetRes.body.data.resetToken;
      assert(resetToken, 'Must provide resetToken for password update');

      // 3. Reset password
      const newPassword = 'NewStudentSecurePass2026!';
      const resetPassRes = await request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          resetToken,
          newPassword,
          confirmPassword: newPassword,
        }),
      });
      assert.equal(resetPassRes.status, 200);

      // 4. Log in with new password
      const reLoginRes = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: studentAEmail,
          password: newPassword,
        }),
      });
      assert.equal(reLoginRes.status, 200);
      assert.equal(reLoginRes.body.data.user.email, studentAEmail);
    });

    console.log('\n---------------------------------------------------------------------');
    console.log(`Academic Branch Test Results: ${passed} passed, ${failed} failed.`);
    console.log('---------------------------------------------------------------------\n');
  } catch (error) {
    console.error('Test suite failed with unhandled error:', error);
    failed++;
  } finally {
    await stopTestServer();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
