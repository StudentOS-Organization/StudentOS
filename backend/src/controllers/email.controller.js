import { EmailService } from '../services/email.service.js';
import config from '../config/env.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Returns SMTP configuration status without exposing secrets.
 */
export async function getEmailStatus(req, res, next) {
  try {
    const status = EmailService.getConfigStatus();
    res.status(200).json({
      success: true,
      config: status,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Verifies SMTP connection and authentication against the configured Brevo server.
 */
export async function verifyEmailConnection(req, res, next) {
  try {
    const result = await EmailService.verifyConnection();
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Development-only test endpoint that sends a test email to a specified recipient.
 */
export async function sendTestEmailHandler(req, res, next) {
  try {
    // Development-only guard
    if (config.nodeEnv === 'production') {
      throw ApiError.forbidden(
        'The email test endpoint is only accessible in non-production development environments.'
      );
    }

    const { to, subject, message } = req.body || {};

    if (!to || typeof to !== 'string' || !to.trim()) {
      throw ApiError.badRequest('Please provide a destination "to" email address in the request body.');
    }

    const result = await EmailService.sendTestEmail({
      to: to.trim(),
      subject: subject && typeof subject === 'string' ? subject.trim() : undefined,
      customMessage: message && typeof message === 'string' ? message.trim() : undefined,
    });

    res.status(200).json({
      success: true,
      message: `Test email successfully dispatched to ${to.trim()}`,
      delivery: result,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  getEmailStatus,
  verifyEmailConnection,
  sendTestEmailHandler,
};

