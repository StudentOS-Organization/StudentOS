#!/usr/bin/env node

/**
 * Development-only Brevo SMTP Email Test CLI for StudentOS
 *
 * Usage:
 *   node backend/scripts/test-email.js [recipient@example.com]
 *
 * Examples:
 *   # Just verify SMTP connection:
 *   node backend/scripts/test-email.js
 *
 *   # Verify connection AND send a real test email:
 *   node backend/scripts/test-email.js student@example.com
 */

import { EmailService } from '../src/services/email.service.js';
import config from '../src/config/env.js';

console.log('====================================================');
console.log('   StudentOS Brevo SMTP Diagnostics & Test Tool     ');
console.log('====================================================\n');

const recipient = process.argv[2] ? process.argv[2].trim() : null;

// Print safe config overview (Never print passwords or keys)
const status = EmailService.getConfigStatus();
console.log('[Configuration Status]');
console.log(`- SMTP Host:             ${status.host}`);
console.log(`- SMTP Port:             ${status.port}`);
console.log(`- SMTP User Defined:     ${status.userConfigured ? 'YES' : 'NO (Missing BREVO_SMTP_USER)'}`);
console.log(`- SMTP Key Defined:      ${status.keyConfigured ? 'YES (Secret Redacted)' : 'NO (Missing BREVO_SMTP_KEY)'}`);
console.log(`- Sender Email (From):   ${status.fromEmail || 'NOT SET (Missing BREVO_FROM_EMAIL)'}`);
console.log(`- Sender Name:           ${status.fromName}`);
console.log(`- Ready to Send:         ${status.isReady ? 'YES' : 'NO'}\n`);

async function run() {
  if (!status.isReady) {
    console.error('✗ Cannot proceed: Brevo SMTP environment variables are incomplete in backend/.env');
    console.error('Please configure the following in backend/.env:');
    if (!status.userConfigured) console.error('  - BREVO_SMTP_USER=<your-brevo-login-email-or-id>');
    if (!status.keyConfigured) console.error('  - BREVO_SMTP_KEY=<your-brevo-smtp-key-or-api-key>');
    if (!status.fromEmailConfigured) console.error('  - BREVO_FROM_EMAIL=<your-verified-brevo-sender-email>');
    process.exit(1);
  }

  // Step 1: Handshake and verify credentials with Brevo SMTP
  console.log('[Step 1/2] Verifying SMTP connection with Brevo...');
  try {
    const verifyResult = await EmailService.verifyConnection();
    console.log(`✓ ${verifyResult.message}`);
    console.log(`  Connected to ${verifyResult.host}:${verifyResult.port} as ${verifyResult.user}\n`);
  } catch (err) {
    console.error(`✗ SMTP Connection Verification FAILED:`);
    console.error(`  ${err.message}`);
    if (err.details) {
      console.error(`  Details: ${JSON.stringify(err.details)}`);
    }
    process.exit(1);
  }

  // Step 2: Send test email if recipient was provided
  if (!recipient) {
    console.log('[Step 2/2] Email Dispatch Skipped');
    console.log('  No recipient address provided.');
    console.log('  To send a live test email, run:');
    console.log('  node backend/scripts/test-email.js <recipient@example.com>\n');
    console.log('✓ SMTP configuration and authentication are valid.');
    process.exit(0);
  }

  console.log(`[Step 2/2] Sending test email to: ${recipient}...`);
  try {
    const sendResult = await EmailService.sendTestEmail({
      to: recipient,
      customMessage: 'Live delivery test dispatched via StudentOS CLI verification tool.',
    });

    console.log(`✓ Test email delivered to Brevo SMTP server!`);
    console.log(`  Message ID: ${sendResult.messageId}`);
    console.log(`  Accepted:   ${sendResult.accepted?.join(', ') || recipient}`);
    console.log(`  Response:   ${sendResult.response}\n`);
    console.log('====================================================');
    console.log('   Delivery test successfully confirmed!           ');
    console.log('====================================================');
  } catch (err) {
    console.error(`✗ Email dispatch FAILED:`);
    console.error(`  ${err.message}`);
    if (err.details) {
      console.error(`  Details: ${JSON.stringify(err.details)}`);
    }
    process.exit(1);
  }
}

run().catch((fatal) => {
  console.error('Fatal execution error:', fatal.message);
  process.exit(1);
});

