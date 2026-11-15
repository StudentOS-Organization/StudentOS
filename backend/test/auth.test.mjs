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
    // Port 0 picks a free dynamic port to avoid collision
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
  console.log('\n=============================================');
  console.log('   StudentOS Core Authentication Test Suite   ');
  console.log('=============================================\n');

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

  await startTestServer();

  let scholarshipDept;
  let testStudentEmail = `test.student.${Date.now()}@college.edu`;
  let testStudentPassword = 'SecurePassword2026!';
  let adminToken = '';
  let studentId = '';

  try {
    // Test 1: Fetch public departments
    await test('GET /api/auth/departments returns active college departments', async () => {
      const res = await fetch(`${baseUrl}/auth/departments`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data.departments));
      assert.ok(json.data.departments.length >= 6);

      scholarshipDept = json.data.departments.find((d) => d.code === 'SCHOLARSHIP');
      assert.ok(scholarshipDept, 'Scholarship department should be present');
    });

    // Test 2: Validation on student registration
    await test('POST /api/auth/register-student validates required fields and formats', async () => {
      // Empty body
      const resEmpty = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(resEmpty.status, 400);

      // Short password (< 8 chars)
      const resShortPass = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jane Doe',
          email: 'jane@college.edu',
          password: 'short',
          departmentId: scholarshipDept._id,
          rollNumber: 'SCH-01',
        }),
      });
      assert.equal(resShortPass.status, 400);
      const jsonShort = await resShortPass.json();
      assert.match(jsonShort.error.message, /at least 8 characters/);

      // Invalid academic branch
      const resInvalidDept = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jane Doe',
          email: 'jane@college.edu',
          password: 'SecurePassword123!',
          confirmPassword: 'SecurePassword123!',
          academicBranch: 'Invalid Branch NonExistent',
          rollNumber: 'SCH-01',
        }),
      });
      assert.equal(resInvalidDept.status, 400);
    });

    // Test 3: Successful student registration
    await test('POST /api/auth/register-student creates unverified, pending student', async () => {
      const payload = {
        name: 'Jane Student',
        email: testStudentEmail,
        password: testStudentPassword,
        confirmPassword: testStudentPassword,
        academicBranch: 'Computer Science & Engineering',
        rollNumber: 'SCH-2026-001',
        academicYear: '2nd Year',
        division: 'A',
        prn: 'PRN998877',
      };

      const res = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.data.user);
      assert.equal(json.data.user.email, testStudentEmail);
      assert.equal(json.data.user.role, 'student');
      assert.equal(json.data.user.isEmailVerified, false);
      assert.equal(json.data.user.isApproved, false);
      assert.equal(json.data.user.accountStatus, 'pending');
      assert.equal(json.data.user.passwordHash, undefined, 'passwordHash must never be exposed');
      studentId = json.data.user.id;
    });

    // Test 4: Duplicate email rejection
    await test('POST /api/auth/register-student rejects duplicate email (Conflict 409)', async () => {
      const res = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jane Duplicate',
          email: testStudentEmail,
          password: testStudentPassword,
          confirmPassword: testStudentPassword,
          academicBranch: 'Computer Science & Engineering',
          rollNumber: 'SCH-2026-002',
        }),
      });

      assert.equal(res.status, 409);
      const json = await res.json();
      assert.match(json.error.message, /already exists/);
    });

    // Test 5: Login with unverified email blocked
    await test('POST /api/auth/login blocks unverified student account', async () => {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testStudentEmail,
          password: testStudentPassword,
        }),
      });

      assert.equal(res.status, 403);
      const json = await res.json();
      assert.match(json.error.message, /email address has not been verified/i);
    });

    // Test 6: Login with verified email but unapproved status blocked
    await test('POST /api/auth/login blocks unapproved student account', async () => {
      // Simulate student email verification (e.g. after OTP)
      await User.findByIdAndUpdate(studentId, { isEmailVerified: true });

      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testStudentEmail,
          password: testStudentPassword,
        }),
      });

      assert.equal(res.status, 403);
      const json = await res.json();
      assert.match(json.error.message, /awaiting approval/i);
    });

    // Test 7: Invalid credentials handling (non-existent email and wrong password)
    await test('POST /api/auth/login returns 401 with generic message for invalid credentials', async () => {
      // Non-existent email
      const resNoUser = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent.user@college.edu',
          password: 'SomePassword123!',
        }),
      });
      assert.equal(resNoUser.status, 401);
      const jsonNoUser = await resNoUser.json();
      assert.equal(jsonNoUser.error.message, 'Invalid email or password.');

      // Wrong password for Admin
      const resWrongPass = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: config.admin.defaultEmail,
          password: 'WrongPassword!',
        }),
      });
      assert.equal(resWrongPass.status, 401);
      const jsonWrongPass = await resWrongPass.json();
      assert.equal(jsonWrongPass.error.message, 'Invalid email or password.');
    });

    // Test 8: Main Admin Login
    await test('POST /api/auth/login successfully logs in bootstrapped Main Admin', async () => {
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
      assert.equal(json.success, true);
      assert.ok(json.data.token, 'JWT token must be returned');
      assert.equal(json.data.user.email, config.admin.defaultEmail);
      assert.equal(json.data.user.role, 'admin');
      assert.equal(json.data.user.isEmailVerified, true);
      assert.equal(json.data.user.isApproved, true);
      assert.equal(json.data.user.accountStatus, 'active');
      assert.equal(json.data.user.passwordHash, undefined);

      adminToken = json.data.token;
    });

    // Test 9: Access protected GET /api/auth/me without token
    await test('GET /api/auth/me rejects requests without token (401 Unauthorized)', async () => {
      const res = await fetch(`${baseUrl}/auth/me`);
      assert.equal(res.status, 401);
    });

    // Test 10: Access protected GET /api/auth/me with invalid token
    await test('GET /api/auth/me rejects invalid token (401 Unauthorized)', async () => {
      const res = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: 'Bearer invalid.token.payload' },
      });
      assert.equal(res.status, 401);
    });

    // Test 11: Access protected GET /api/auth/me with valid Admin token
    await test('GET /api/auth/me returns authenticated user profile with valid Bearer token', async () => {
      const res = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(json.data.user.email, config.admin.defaultEmail);
      assert.equal(json.data.user.role, 'admin');
    });

    // Test 12: Approved student login
    await test('POST /api/auth/login succeeds after admin approval', async () => {
      // Simulate Admin approving the student
      await User.findByIdAndUpdate(studentId, {
        isApproved: true,
        accountStatus: 'active',
        approvedAt: new Date(),
      });

      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testStudentEmail,
          password: testStudentPassword,
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.data.token);
      assert.equal(json.data.user.role, 'student');
      assert.equal(json.data.user.email, testStudentEmail);

      // Verify GET /api/auth/me with student token
      const meRes = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${json.data.token}` },
      });
      assert.equal(meRes.status, 200);
      const meJson = await meRes.json();
      assert.equal(meJson.data.user.role, 'student');
      assert.equal(meJson.data.user.academicBranch, 'Computer Science & Engineering');
    });

    // Test 13: Logout endpoint
    await test('POST /api/auth/logout responds with success and logs audit', async () => {
      const res = await fetch(`${baseUrl}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
    });

    // Test 14: Audit logs inspection
    await test('AuditLog records security and authentication events', async () => {
      const logs = await AuditLog.find({ category: 'auth' }).sort({ timestamp: -1 });
      assert.ok(logs.length >= 4, `Expected at least 4 auth audit logs, found ${logs.length}`);

      const actions = logs.map((l) => l.action);
      assert.ok(actions.includes('STUDENT_REGISTERED'), 'Must record STUDENT_REGISTERED');
      assert.ok(actions.includes('AUTH_LOGIN_SUCCESS'), 'Must record AUTH_LOGIN_SUCCESS');
      assert.ok(actions.includes('AUTH_LOGIN_FAILED'), 'Must record AUTH_LOGIN_FAILED');
    });

    // Test 15: Health check includes MongoDB state
    await test('GET /api/health includes healthy MongoDB database status', async () => {
      const res = await fetch(`${baseUrl}/health`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.status, 'ok');
      assert.ok(json.database);
      assert.equal(json.database.connected, true);
      assert.equal(json.database.state, 'connected');
      assert.equal(json.database.name, 'studentos');
    });
  } finally {
    await stopTestServer();
  }

  console.log('\n---------------------------------------------');
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log('---------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
