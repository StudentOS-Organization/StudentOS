import { fileURLToPath } from 'url';
import path from 'path';
import app from '../src/app.js';
import config from '../src/config/env.js';
import { EmailService } from '../src/services/email.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 5098; // Isolated test port
let server;
let baseUrl;

async function startServer() {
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
      server.close(resolve);
    } else {
      resolve();
    }
  });
}

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });

  const status = response.status;
  let body = null;
  try {
    body = await response.json();
  } catch (e) {
    body = null;
  }

  return { status, body };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runEmailTests() {
  console.log('====================================================');
  console.log('   StudentOS Brevo SMTP Email Service Test Suite    ');
  console.log('====================================================\n');

  await startServer();

  try {
    // Test Group 1: Configuration Status & Secrets Protection
    console.log('[Test Group 1] Configuration Status & Secrets Exposure Prevention');
    const status = EmailService.getConfigStatus();
    assert(status.host === config.email.smtpHost, 'Reports correct SMTP host');
    assert(status.port === config.email.smtpPort, 'Reports correct SMTP port');
    assert(typeof status.userConfigured === 'boolean', 'Reports userConfigured as boolean');
    assert(typeof status.keyConfigured === 'boolean', 'Reports keyConfigured as boolean');
    assert(!('smtpKey' in status), 'NEVER exposes smtpKey in status object');
    assert(!('pass' in status), 'NEVER exposes pass in status object');

    // Test Group 2: Input Validation
    console.log('\n[Test Group 2] Recipient & Content Validation');

    // Invalid recipient
    let caughtInvalidEmail = false;
    try {
      await EmailService.sendEmail({ to: 'not-an-email', subject: 'Test', text: 'Hello' });
    } catch (err) {
      caughtInvalidEmail = true;
      assert(err.statusCode === 400, 'Rejects malformed recipient email with HTTP 400');
      assert(err.message.includes('Invalid recipient'), 'Error identifies invalid recipient');
    }
    assert(caughtInvalidEmail, 'Throws on malformed recipient email');

    // Missing subject
    let caughtEmptySubject = false;
    try {
      await EmailService.sendEmail({ to: 'student@example.com', subject: '   ', text: 'Hello' });
    } catch (err) {
      caughtEmptySubject = true;
      assert(err.statusCode === 400, 'Rejects empty subject with HTTP 400');
    }
    assert(caughtEmptySubject, 'Throws on empty subject');

    // Missing body
    let caughtEmptyBody = false;
    try {
      await EmailService.sendEmail({ to: 'student@example.com', subject: 'Valid Subject' });
    } catch (err) {
      caughtEmptyBody = true;
      assert(err.statusCode === 400, 'Rejects missing text and html body with HTTP 400');
    }
    assert(caughtEmptyBody, 'Throws on missing body');

    // Test Group 3: Missing Credentials Handling
    console.log('\n[Test Group 3] Unconfigured Credentials Error Handling');
    const savedUser = config.email.smtpUser;
    const savedKey = config.email.smtpKey;

    // Temporarily clear credentials to test unconfigured state
    config.email.smtpUser = '';
    config.email.smtpKey = '';
    EmailService.resetTransporter();

    let caughtMissingVerify = false;
    try {
      await EmailService.verifyConnection();
    } catch (err) {
      caughtMissingVerify = true;
      assert(err.statusCode === 400, 'verifyConnection fails cleanly with HTTP 400 when unconfigured');
      assert(err.message.includes('BREVO_SMTP_USER'), 'Error explicitly mentions required env vars');
    }
    assert(caughtMissingVerify, 'verifyConnection rejects missing credentials');

    let caughtMissingSend = false;
    try {
      await EmailService.sendEmail({
        to: 'student@example.com',
        subject: 'Test Subject',
        text: 'Test Body',
      });
    } catch (err) {
      caughtMissingSend = true;
      assert(err.statusCode === 400, 'sendEmail fails cleanly with HTTP 400 when unconfigured');
    }
    assert(caughtMissingSend, 'sendEmail rejects missing credentials');

    // Restore config
    config.email.smtpUser = savedUser;
    config.email.smtpKey = savedKey;
    EmailService.resetTransporter();

    // Test Group 4: API Endpoints (GET /api/email/status & GET /api/dev/email/status)
    console.log('\n[Test Group 4] REST API Endpoint Diagnostics');

    const statusRes = await request('/api/email/status');
    assert(statusRes.status === 200, 'GET /api/email/status returns HTTP 200');
    assert(statusRes.body?.success === true, 'Response contains success: true');
    assert(statusRes.body?.config?.host === 'smtp-relay.brevo.com', 'Returns Brevo SMTP host');
    assert(!statusRes.body?.config?.smtpKey, 'Response NEVER exposes smtpKey');

    const devStatusRes = await request('/api/dev/email/status');
    assert(devStatusRes.status === 200, 'GET /api/dev/email/status alias returns HTTP 200');

    // Test Group 5: API Test Endpoint Validation (POST /api/email/test)
    console.log('\n[Test Group 5] Development Test Endpoint Request Validation');

    // Request without recipient
    const missingToRes = await request('/api/email/test', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert(missingToRes.status === 400, 'POST /api/email/test without recipient returns HTTP 400');
    assert(missingToRes.body?.error?.message?.includes('destination'), 'Error requests destination address');

    // Request with malformed recipient
    const invalidToRes = await request('/api/email/test', {
      method: 'POST',
      body: JSON.stringify({ to: 'invalid-email-address' }),
    });
    assert(invalidToRes.status === 400, 'POST /api/email/test with invalid email returns HTTP 400');

    // Test Group 6: Production Environment Guard
    console.log('\n[Test Group 6] Production Environment Protection Guard');
    const originalEnv = config.nodeEnv;
    config.nodeEnv = 'production';

    const prodTestRes = await request('/api/email/test', {
      method: 'POST',
      body: JSON.stringify({ to: 'test@example.com' }),
    });
    assert(prodTestRes.status === 403, 'POST /api/email/test is blocked in production with HTTP 403 Forbidden');
    assert(prodTestRes.body?.error?.message?.includes('non-production'), 'Explains dev-only restriction');

    // Restore environment
    config.nodeEnv = originalEnv;

    console.log('\n====================================================');
    console.log(`Email Test Suite Results: ${passed} Passed, ${failed} Failed`);
    console.log('====================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } finally {
    await stopServer();
  }
}

runEmailTests().catch((err) => {
  console.error('Email test suite crashed:', err);
  process.exit(1);
});

