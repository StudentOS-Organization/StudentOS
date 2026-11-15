import nodemailer from 'nodemailer';
import config from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

// Basic email format validator
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Removes any sensitive credentials (such as Brevo API keys or passwords) from log strings or error messages.
 * @param {string|Error} error
 * @returns {string}
 */
function sanitizeSensitiveData(error) {
  if (!error) return '';
  let str = typeof error === 'string' ? error : error.message || String(error);
  if (config.email.smtpKey) {
    str = str.split(config.email.smtpKey).join('[REDACTED_SMTP_KEY]');
  }
  return str;
}

export class EmailService {
  static transporter = null;

  /**
   * Returns current SMTP configuration status (never exposing sensitive keys).
   */
  static getConfigStatus() {
    return {
      host: config.email.smtpHost,
      port: config.email.smtpPort,
      userConfigured: Boolean(config.email.smtpUser),
      keyConfigured: Boolean(config.email.smtpKey),
      fromEmailConfigured: Boolean(config.email.fromEmail),
      fromEmail: config.email.fromEmail || null,
      fromName: config.email.fromName || 'StudentOS',
      isReady: Boolean(
        config.email.smtpUser &&
        config.email.smtpKey &&
        config.email.fromEmail
      ),
    };
  }

  /**
   * Initializes or returns a cached Nodemailer transporter instance.
   * Credentials are only read from environment variables and never hardcoded.
   *
   * @returns {nodemailer.Transporter}
   */
  static getTransporter() {
    if (!config.email.smtpUser || !config.email.smtpKey) {
      throw ApiError.badRequest(
        'Brevo SMTP credentials are not configured. Please set BREVO_SMTP_USER and BREVO_SMTP_KEY in your .env file.',
        {
          code: 'SMTP_CREDENTIALS_MISSING',
          requiredEnvVars: ['BREVO_SMTP_USER', 'BREVO_SMTP_KEY', 'BREVO_FROM_EMAIL'],
        }
      );
    }

    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: config.email.smtpHost,
        port: config.email.smtpPort,
        secure: config.email.smtpPort === 465, // true for 465, false for 587 (STARTTLS)
        auth: {
          user: config.email.smtpUser,
          pass: config.email.smtpKey,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      });
    }

    return this.transporter;
  }

  /**
   * Resets cached transporter (useful if environment variables are updated at runtime).
   */
  static resetTransporter() {
    if (this.transporter) {
      try {
        this.transporter.close();
      } catch (err) {
        // ignore close error
      }
      this.transporter = null;
    }
  }

  /**
   * Verifies the SMTP connection and authentication with Brevo.
   * Never prints or exposes SMTP passwords in logs or returned messages.
   *
   * @returns {Promise<{
   *   verified: boolean,
   *   host: string,
   *   port: number,
   *   user: string,
   *   message: string
   * }>}
   */
  static async verifyConnection() {
    const status = this.getConfigStatus();
    if (!status.isReady) {
      const missing = [];
      if (!config.email.smtpUser) missing.push('BREVO_SMTP_USER');
      if (!config.email.smtpKey) missing.push('BREVO_SMTP_KEY');
      if (!config.email.fromEmail) missing.push('BREVO_FROM_EMAIL');

      throw ApiError.badRequest(
        `Brevo SMTP is incomplete. Missing environment variable(s): ${missing.join(', ')}.`,
        { code: 'SMTP_CONFIG_INCOMPLETE', missing }
      );
    }

    logger.info(`Verifying SMTP connection to ${config.email.smtpHost}:${config.email.smtpPort}...`);

    try {
      const transporter = this.getTransporter();
      await transporter.verify();
      logger.info(`SMTP connection verified successfully with ${config.email.smtpHost}`);

      return {
        verified: true,
        host: config.email.smtpHost,
        port: config.email.smtpPort,
        user: config.email.smtpUser,
        fromEmail: config.email.fromEmail,
        message: 'Brevo SMTP connection and authentication verified successfully.',
      };
    } catch (err) {
      const safeMessage = sanitizeSensitiveData(err);
      logger.error(`SMTP verification failed for ${config.email.smtpHost}: ${safeMessage}`);

      // Provide clear diagnostic feedback based on error type
      if (err.code === 'EAUTH' || err.responseCode === 535) {
        throw ApiError.internal(
          'Brevo SMTP Authentication Failed (535): Invalid SMTP login credentials. Please verify your BREVO_SMTP_USER and BREVO_SMTP_KEY in .env.',
          { code: 'SMTP_AUTH_FAILED', host: config.email.smtpHost }
        );
      }

      if (['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ESOCKET'].includes(err.code)) {
        throw ApiError.internal(
          `Unable to connect to SMTP host at ${config.email.smtpHost}:${config.email.smtpPort} (${err.code}). Check your network connection and SMTP port.`,
          { code: 'SMTP_NETWORK_ERROR', host: config.email.smtpHost, port: config.email.smtpPort }
        );
      }

      throw ApiError.internal(`SMTP connection verification failed: ${safeMessage}`, {
        code: 'SMTP_VERIFICATION_FAILED',
        errorCode: err.code || 'UNKNOWN',
      });
    }
  }

  /**
   * Sends an email via Brevo SMTP using Nodemailer.
   *
   * @param {{
   *   to: string|string[],
   *   subject: string,
   *   text?: string,
   *   html?: string,
   *   replyTo?: string,
   *   attachments?: Array<{ filename: string, content?: any, path?: string, contentType?: string }>,
   *   cc?: string|string[],
   *   bcc?: string|string[]
   * }} options
   * @returns {Promise<{
   *   success: boolean,
   *   messageId: string,
   *   accepted: string[],
   *   rejected: string[],
   *   response: string
   * }>}
   */
  static async sendEmail({
    to,
    subject,
    text,
    html,
    replyTo,
    attachments,
    cc,
    bcc,
  }) {
    // 1. Validate recipient(s)
    if (!to) {
      throw ApiError.badRequest('Recipient "to" email address is required.');
    }

    const recipients = Array.isArray(to) ? to : [to];
    for (const email of recipients) {
      const trimmed = String(email).trim();
      if (!EMAIL_REGEX.test(trimmed)) {
        throw ApiError.badRequest(`Invalid recipient email address: "${trimmed}".`);
      }
    }

    // 2. Validate subject
    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      throw ApiError.badRequest('A non-empty string "subject" is required.');
    }

    // 3. Ensure body content exists
    if (!text && !html) {
      throw ApiError.badRequest('Email content cannot be empty. Provide either "text" or "html".');
    }

    // 4. Ensure sender email is configured
    if (!config.email.fromEmail) {
      throw ApiError.badRequest(
        'Sender email is not configured. Please define BREVO_FROM_EMAIL in your .env file.',
        { code: 'FROM_EMAIL_MISSING' }
      );
    }

    const fromAddress = config.email.fromName
      ? `"${config.email.fromName}" <${config.email.fromEmail}>`
      : config.email.fromEmail;

    const transporter = this.getTransporter();

    const mailOptions = {
      from: fromAddress,
      to: recipients.join(', '),
      subject: subject.trim(),
      text: text || undefined,
      html: html || undefined,
      replyTo: replyTo || undefined,
      attachments: attachments || undefined,
      cc: cc || undefined,
      bcc: bcc || undefined,
    };

    // Safe logging: Never log passwords or keys
    logger.info(
      `Sending email to [${recipients.join(', ')}] with subject "${subject.trim()}" (from: ${fromAddress})`
    );

    try {
      const info = await transporter.sendMail(mailOptions);

      logger.info(
        `Email successfully delivered to SMTP server. Message ID: ${info.messageId} (Response: ${info.response})`
      );

      return {
        success: true,
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
        response: info.response,
      };
    } catch (err) {
      const safeMessage = sanitizeSensitiveData(err);
      logger.error(`Failed to send email to [${recipients.join(', ')}]: ${safeMessage}`);

      if (err.code === 'EAUTH' || err.responseCode === 535) {
        throw ApiError.internal(
          'Brevo SMTP Authentication Failed (535): Invalid SMTP key or user. Please verify BREVO_SMTP_KEY in .env.',
          { code: 'SMTP_AUTH_FAILED' }
        );
      }

      if (err.responseCode === 550 || (err.response && err.response.includes('Sender'))) {
        throw ApiError.badRequest(
          `Brevo rejected sender address: "${config.email.fromEmail}". Ensure this sender email is verified in your Brevo account dashboard.`,
          { code: 'SENDER_NOT_VERIFIED', fromEmail: config.email.fromEmail }
        );
      }

      throw ApiError.internal(`Email delivery failed: ${safeMessage}`, {
        code: 'EMAIL_SEND_FAILED',
        errorCode: err.code || 'UNKNOWN',
      });
    }
  }

  /**
   * Helper specifically designed for testing email delivery during development.
   *
   * @param {{ to: string, customMessage?: string, subject?: string }} params
   * @returns {Promise<object>}
   */
  static async sendTestEmail({ to, customMessage, subject }) {
    const timestamp = new Date().toISOString();
    const emailSubject = subject || `StudentOS Brevo SMTP Test - ${new Date().toLocaleTimeString()}`;

    const textContent = `
Hello,

This is a test email sent from the StudentOS Backend to confirm that Brevo SMTP email delivery using Nodemailer is operational.

Test Details:
- Recipient: ${to}
- SMTP Host: ${config.email.smtpHost}:${config.email.smtpPort}
- Sender: ${config.email.fromEmail} (${config.email.fromName})
- Timestamp: ${timestamp}
${customMessage ? `- Note: ${customMessage}\n` : ''}

If you received this message, your Brevo SMTP integration is working successfully!

Best regards,
StudentOS Platform
    `.trim();

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1e293b; background-color: #f8fafc; padding: 20px; }
    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .header { border-bottom: 2px solid #4f46e5; padding-bottom: 16px; margin-bottom: 24px; }
    .badge { display: inline-block; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 9999px; padding: 4px 12px; font-size: 12px; font-weight: 600; }
    h2 { margin: 0 0 8px 0; color: #0f172a; font-size: 20px; }
    .table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; }
    .table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
    .table td.label { font-weight: 600; color: #64748b; width: 35%; }
    .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">SMTP Verified</span>
      <h2 style="margin-top: 12px;">StudentOS Email Service Test</h2>
      <p style="margin: 0; color: #64748b; font-size: 13px;">Brevo SMTP Integration via Nodemailer</p>
    </div>

    <p>Hello,</p>
    <p>This test email confirms that the <strong>StudentOS Backend</strong> has successfully connected to <strong>Brevo SMTP</strong> and dispatched an email message.</p>

    <table class="table">
      <tr>
        <td class="label">Recipient</td>
        <td><code>${to}</code></td>
      </tr>
      <tr>
        <td class="label">SMTP Gateway</td>
        <td><code>${config.email.smtpHost}:${config.email.smtpPort}</code></td>
      </tr>
      <tr>
        <td class="label">Sender Identity</td>
        <td>${config.email.fromName} &lt;${config.email.fromEmail}&gt;</td>
      </tr>
      <tr>
        <td class="label">Timestamp</td>
        <td>${timestamp}</td>
      </tr>
      ${customMessage ? `<tr><td class="label">Note</td><td>${customMessage}</td></tr>` : ''}
    </table>

    <p style="font-size: 13px; color: #475569;">If you received this email in your inbox, your Brevo credentials and sender authentication are fully working.</p>

    <div class="footer">
      StudentOS &bull; Minimalist AI Student Assistant
    </div>
  </div>
</body>
</html>
    `.trim();

    return this.sendEmail({
      to,
      subject: emailSubject,
      text: textContent,
      html: htmlContent,
    });
  }
}

export default EmailService;

