import assert from 'assert/strict';
import app from '../src/app.js';
import config from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { runBootstrap } from '../src/config/bootstrap.js';
import { User } from '../src/models/user.model.js';
import { Department } from '../src/models/department.model.js';
import { Otp } from '../src/models/otp.model.js';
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
  console.log('   StudentOS Phase 4: Brevo OTP, Email Verification & Forgot Password ');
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

  // Ensure config nodeEnv is set to test so plainOtp is returned to test runner
  config.nodeEnv = 'test';

  await startTestServer();

  let testDept;
  const testStudentEmail = `phase4.student.${Date.now()}@college.edu`;
  const initialPassword = 'InitialSecurePass2026!';
  const updatedPassword = 'NewSecretPassword2026!';
  let studentRegistrationOtp = '';
  let studentId = '';

  try {
    // Setup: Get a department
    testDept = await Department.findOne({ code: 'SCHOLARSHIP' });
    assert.ok(testDept, 'Scholarship department must exist');

    // Test 1: Student registration dispatches OTP
    await test('POST /api/auth/register-student dispatches 6-digit OTP and creates pending student', async () => {
      const res = await fetch(`${baseUrl}/auth/register-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Phase4 Student',
          email: testStudentEmail,
          password: initialPassword,
          confirmPassword: initialPassword,
          academicBranch: 'Computer Science & Engineering',
          rollNumber: 'P4-ROLL-101',
          academicYear: '1st Year',
        }),
      });

      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(json.data.user.email, testStudentEmail);
      assert.equal(json.data.user.isEmailVerified, false);
      assert.equal(json.data.user.isApproved, false);
      assert.equal(json.data.user.accountStatus, 'pending');

      studentId = json.data.user.id;

      // In test mode, otpStatus contains plainOtp
      assert.ok(json.data.user.otp, 'OTP metadata returned');
      studentRegistrationOtp = json.data.user.otp.plainOtp;
      assert.match(studentRegistrationOtp, /^\d{6}$/, 'OTP must be a 6-digit string');
    });

    // Test 2: Plain-text OTP is never stored in MongoDB
    await test('Otp model stores bcrypt hash and 5-minute expiration, never plain text', async () => {
      const otpDoc = await Otp.findOne({ email: testStudentEmail, purpose: 'email_verification', isUsed: false });
      assert.ok(otpDoc, 'Active OTP document must be found in MongoDB');
      assert.equal(otpDoc.plainOtp, undefined, 'plainOtp must never exist on model');
      assert.ok(otpDoc.otpHash.startsWith('$2a$') || otpDoc.otpHash.startsWith('$2b$'), 'otpHash must be a bcrypt hash');
      assert.notEqual(otpDoc.otpHash, studentRegistrationOtp, 'otpHash must not equal plain OTP');

      // Verify expiration is ~5 minutes from creation
      const diffMs = new Date(otpDoc.expiresAt).getTime() - new Date(otpDoc.createdAt).getTime();
      assert.ok(diffMs >= 290000 && diffMs <= 310000, 'Expiration must be 5 minutes (300,000 ms)');
    });

    // Test 3: Reject malformed or wrong OTP with remaining attempts counter
    await test('POST /api/auth/verify-email-otp rejects wrong OTP and tracks attempts', async () => {
      // 1. Malformed code
      const resMalformed = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: '123' }),
      });
      assert.equal(resMalformed.status, 400);

      // 2. Incorrect 6-digit code
      const resWrong = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: '000000' }),
      });
      assert.equal(resWrong.status, 400);
      const jsonWrong = await resWrong.json();
      assert.match(jsonWrong.error.message, /4 attempt\(s\) remaining/);

      // Verify attempts in database is 1
      const doc = await Otp.findOne({ email: testStudentEmail, isUsed: false });
      assert.equal(doc.attempts, 1);
    });

    // Test 4: Enforce max 5 incorrect attempts
    await test('OTP is burned and invalidated after 5 failed attempts', async () => {
      // Send 4 more incorrect attempts (reaching 5 total)
      for (let i = 2; i <= 5; i++) {
        const res = await fetch(`${baseUrl}/auth/verify-email-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: testStudentEmail, otp: '111111' }),
        });
        assert.equal(res.status, 400);
      }

      // Check OTP in DB is now marked isUsed: true
      const burnedOtp = await Otp.findOne({ email: testStudentEmail, purpose: 'email_verification' }).sort({ createdAt: -1 });
      assert.equal(burnedOtp.isUsed, true, 'OTP must be burned after 5 failed attempts');

      // Attempting with even the correct OTP now fails
      const resAfterBurn = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: studentRegistrationOtp }),
      });
      assert.equal(resAfterBurn.status, 400);
    });

    // Test 5: Resend cooldown enforcement (60 seconds)
    await test('POST /api/auth/resend-verification-otp enforcers 60-second cooldown', async () => {
      // Clear previous recent OTP timestamp to test fresh issue then immediate resend
      await Otp.deleteMany({ email: testStudentEmail });

      // First issue
      const res1 = await fetch(`${baseUrl}/auth/resend-verification-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail }),
      });
      assert.equal(res1.status, 200);
      const json1 = await res1.json();
      studentRegistrationOtp = json1.data.plainOtp;

      // Immediate second request within 60s
      const res2 = await fetch(`${baseUrl}/auth/resend-verification-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail }),
      });
      assert.equal(res2.status, 429, 'Immediate resend must be rate-limited (429)');
      const json2 = await res2.json();
      assert.match(json2.error.message, /Please wait \d+ seconds/);
    });

    // Test 6: Verify valid OTP marks email verified, keeps admin approval pending
    await test('POST /api/auth/verify-email-otp marks isEmailVerified: true and keeps isApproved: false', async () => {
      const res = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testStudentEmail,
          otp: studentRegistrationOtp,
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(json.data.user.isEmailVerified, true);
      assert.equal(json.data.user.isApproved, false, 'Student must still be unapproved');
      assert.equal(json.data.user.accountStatus, 'pending');

      // Check DB
      const userDoc = await User.findById(studentId);
      assert.equal(userDoc.isEmailVerified, true);
      assert.equal(userDoc.isApproved, false);
      assert.equal(userDoc.accountStatus, 'pending');
    });

    // Test 7: Enforce single-use OTP (cannot verify twice)
    await test('OTP cannot be reused after verification (Single-Use)', async () => {
      const res = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testStudentEmail,
          otp: studentRegistrationOtp,
        }),
      });

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.match(json.error.message, /Invalid or expired/);
    });

    // Test 8: Forgot Password generic response for non-existent account
    await test('POST /api/auth/forgot-password returns generic message for non-existent email', async () => {
      const res = await fetch(`${baseUrl}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ghost.user.does.not.exist@college.edu' }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.match(json.message, /If an account with that email address exists/);
      assert.equal(json.data, undefined, 'No OTP data should be returned for non-existent user');
    });

    // Test 9: Forgot Password for verified account issues password_reset OTP
    let resetOtp = '';
    await test('POST /api/auth/forgot-password issues password_reset OTP for eligible accounts', async () => {
      const res = await fetch(`${baseUrl}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.match(json.message, /If an account with that email address exists/);

      // In test mode, plainOtp is returned
      resetOtp = json.plainOtp || json.data?.plainOtp;
      assert.ok(resetOtp);

      // Verify purpose in DB
      const otpDoc = await Otp.findOne({ email: testStudentEmail, purpose: 'password_reset', isUsed: false });
      assert.ok(otpDoc);
      assert.equal(otpDoc.purpose, 'password_reset');
    });

    // Test 10: Purpose separation - cannot use password_reset OTP for email_verification
    await test('Cross-purpose rejection: password_reset OTP cannot verify email', async () => {
      const res = await fetch(`${baseUrl}/auth/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: resetOtp }),
      });

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.match(json.error.message, /Invalid or expired/);
    });

    // Test 11: Step 1 of Password Reset - Verify Reset OTP
    let resetToken = '';
    await test('POST /api/auth/verify-reset-otp validates reset code and returns resetToken', async () => {
      // 1. Wrong OTP
      const resWrong = await fetch(`${baseUrl}/auth/verify-reset-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: '999999' }),
      });
      assert.equal(resWrong.status, 400);

      // 2. Correct OTP
      const res = await fetch(`${baseUrl}/auth/verify-reset-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testStudentEmail, otp: resetOtp }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.data.resetToken, 'Must return resetToken');
      resetToken = json.data.resetToken;
    });

    // Test 12: Step 2 of Password Reset - Password validation & update
    await test('POST /api/auth/reset-password validates passwords and updates hash', async () => {
      // Mismatched passwords
      const resMismatch = await fetch(`${baseUrl}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetToken,
          newPassword: updatedPassword,
          confirmPassword: 'MismatchPassword!',
        }),
      });
      assert.equal(resMismatch.status, 400);

      // Successful reset
      const res = await fetch(`${baseUrl}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetToken,
          newPassword: updatedPassword,
          confirmPassword: updatedPassword,
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.match(json.message, /password has been reset successfully/i);

      // Check DB: password hash changed, tokenVersion incremented, approval status UNCHANGED
      const user = await User.findById(studentId).select('+passwordHash');
      assert.equal(user.tokenVersion, 1, 'tokenVersion must be incremented to 1');
      assert.equal(user.isApproved, false, 'Password reset MUST NOT approve unapproved student');
      assert.equal(user.accountStatus, 'pending', 'Password reset MUST NOT activate pending student');

      const isNewMatch = await user.comparePassword(updatedPassword);
      assert.equal(isNewMatch, true, 'New password must match stored bcrypt hash');

      const isOldMatch = await user.comparePassword(initialPassword);
      assert.equal(isOldMatch, false, 'Old password must no longer match');
    });

    // Test 13: Instant session revocation check
    await test('Password reset revokes all existing sessions via tokenVersion invalidation', async () => {
      // Create an approved student account to issue a live session token
      const approvedStudentEmail = `approved.student.${Date.now()}@college.edu`;
      const originalPass = 'OriginalPass2026!';
      const newPass = 'UpdatedPass2026!';

      const user = await User.create({
        name: 'Approved Student',
        email: approvedStudentEmail,
        passwordHash: '$2a$12$e80yq9N0zP9q6i87gQoNpeR.fF8qK1hP88a.dK3jY7mZ.p3x6.w2e', // dummy initial
        role: 'student',
        department: testDept._id,
        isEmailVerified: true,
        isApproved: true,
        accountStatus: 'active',
        tokenVersion: 0,
      });

      // Set actual password
      const salt = await import('bcryptjs').then((b) => b.default.genSalt(12));
      const hash = await import('bcryptjs').then((b) => b.default.hash(originalPass, salt));
      user.passwordHash = hash;
      await user.save();

      // Log in to get session token
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: approvedStudentEmail, password: originalPass }),
      });
      assert.equal(loginRes.status, 200);
      const loginJson = await loginRes.json();
      const sessionToken = loginJson.data.token;

      // Verify token works on /api/auth/me
      const meBefore = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      assert.equal(meBefore.status, 200);

      // Now issue forgot password and reset password
      const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: approvedStudentEmail }),
      });
      const resetCode = (await forgotRes.json()).data.plainOtp;

      const resetRes = await fetch(`${baseUrl}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: approvedStudentEmail,
          otp: resetCode,
          newPassword: newPass,
          confirmPassword: newPass,
        }),
      });
      assert.equal(resetRes.status, 200);

      // CRITICAL: The previous sessionToken must now be REJECTED!
      const meAfter = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      assert.equal(meAfter.status, 401, 'Old session token must be revoked (401)');
      const meAfterJson = await meAfter.json();
      assert.match(meAfterJson.error.message, /Session has expired due to a recent password reset/);

      // Login with new password succeeds and gets new token
      const newLoginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: approvedStudentEmail, password: newPass }),
      });
      assert.equal(newLoginRes.status, 200);
      const newLoginJson = await newLoginRes.json();
      const newToken = newLoginJson.data.token;

      // New token works
      const meNew = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${newToken}` },
      });
      assert.equal(meNew.status, 200);
    });

    // Test 14: Audit logs verify security tracking
    await test('AuditLog records OTP issue, verification, and password reset events', async () => {
      const logs = await AuditLog.find({ category: 'auth' }).sort({ timestamp: -1 });
      const actions = logs.map((l) => l.action);

      assert.ok(actions.includes('OTP_ISSUED_EMAIL_VERIFICATION'), 'Must log OTP_ISSUED_EMAIL_VERIFICATION');
      assert.ok(actions.includes('OTP_VERIFIED_EMAIL_VERIFICATION'), 'Must log OTP_VERIFIED_EMAIL_VERIFICATION');
      assert.ok(actions.includes('STUDENT_EMAIL_VERIFIED'), 'Must log STUDENT_EMAIL_VERIFIED');
      assert.ok(actions.includes('OTP_ISSUED_PASSWORD_RESET'), 'Must log OTP_ISSUED_PASSWORD_RESET');
      assert.ok(actions.includes('OTP_VERIFIED_PASSWORD_RESET'), 'Must log OTP_VERIFIED_PASSWORD_RESET');
      assert.ok(actions.includes('AUTH_PASSWORD_RESET_SUCCESS'), 'Must log AUTH_PASSWORD_RESET_SUCCESS');
    });
  } finally {
    await stopTestServer();
  }

  console.log('\n---------------------------------------------------------------------');
  console.log(`Phase 4 Results: ${passed} passed, ${failed} failed.`);
  console.log('---------------------------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error in Phase 4 test suite:', err);
  process.exit(1);
});
