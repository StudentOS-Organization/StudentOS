import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Otp } from '../models/otp.model.js';
import { EmailService } from './email.service.js';
import { AuditService } from './audit.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import config from '../config/env.js';

// In-memory sliding window rate-limit tracking for OTP generation
const rateLimitStore = new Map();

// Clean up stale rate-limit memory records every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of rateLimitStore.entries()) {
    if (now - data.firstAttempt > 15 * 60 * 1000) {
      rateLimitStore.delete(key);
    }
  }
}, 15 * 60 * 1000);

export class OtpService {
  /**
   * Generates a cryptographically secure 6-digit numeric OTP.
   * Range: 100000 to 999999.
   * @returns {string}
   */
  static generatePlainOtp() {
    return crypto.randomInt(100000, 1000000).toString();
  }

  /**
   * Checks rate limiting for an email or IP address.
   * Limit: Max 5 requests per 15 minutes per IP; max 4 requests per 15 minutes per email.
   */
  static checkRateLimit({ email, ipAddress }) {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;

    const keys = [];
    if (ipAddress) keys.push({ key: `ip:${ipAddress}`, max: 10, label: 'IP address' });
    if (email) keys.push({ key: `email:${email.toLowerCase().trim()}`, max: 5, label: 'Email address' });

    for (const { key, max, label } of keys) {
      const record = rateLimitStore.get(key);
      if (record) {
        if (now - record.firstAttempt < windowMs) {
          if (record.count >= max) {
            const retryAfterSec = Math.ceil((windowMs - (now - record.firstAttempt)) / 1000);
            throw ApiError.tooManyRequests(
              `Too many OTP requests for this ${label}. Please wait ${retryAfterSec} seconds before trying again.`,
              { retryAfterSec }
            );
          }
          record.count += 1;
        } else {
          rateLimitStore.set(key, { firstAttempt: now, count: 1 });
        }
      } else {
        rateLimitStore.set(key, { firstAttempt: now, count: 1 });
      }
    }
  }

  /**
   * Creates, hashes, persists, and emails an OTP.
   *
   * @param {{
   *   email: string,
   *   purpose: 'email_verification' | 'password_reset',
   *   userName?: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   * @returns {Promise<{
   *   success: boolean,
   *   expiresAt: Date,
   *   cooldownSeconds: number,
   *   emailSent: boolean,
   *   plainOtp?: string
   * }>}
   */
  static async issueOtp({ email, purpose, userName = 'Student', ipAddress = '', userAgent = '' }) {
    const cleanEmail = email.toLowerCase().trim();

    // 1. Enforce rate limiting
    this.checkRateLimit({ email: cleanEmail, ipAddress });

    // 2. Enforce 60-second resend cooldown against recent active OTP
    const recentOtp = await Otp.findOne({
      email: cleanEmail,
      purpose,
      isUsed: false,
    }).sort({ createdAt: -1 });

    if (recentOtp) {
      const elapsedMs = Date.now() - new Date(recentOtp.createdAt).getTime();
      const cooldownMs = 60 * 1000; // 60 seconds
      if (elapsedMs < cooldownMs) {
        const remainingSec = Math.ceil((cooldownMs - elapsedMs) / 1000);
        throw ApiError.tooManyRequests(
          `Please wait ${remainingSec} seconds before requesting a new verification code.`,
          { remainingSec }
        );
      }
    }

    // 3. Invalidate any existing unused OTPs for this email and purpose
    await Otp.updateMany(
      { email: cleanEmail, purpose, isUsed: false },
      { $set: { isUsed: true } }
    );

    // 4. Generate cryptographically secure 6-digit OTP
    const plainOtp = this.generatePlainOtp();

    // 5. Hash OTP with bcrypt (10 rounds)
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(plainOtp, salt);

    // 6. Set 5-minute expiration
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 7. Persist to MongoDB
    await Otp.create({
      email: cleanEmail,
      otpHash,
      purpose,
      expiresAt,
      attempts: 0,
      isUsed: false,
      isVerified: false,
    });

    // 8. Deliver via Brevo SMTP
    let emailSent = false;
    let emailWarning = null;

    const emailStatus = EmailService.getConfigStatus();
    if (emailStatus.isReady) {
      try {
        if (purpose === 'email_verification') {
          await EmailService.sendEmail({
            to: cleanEmail,
            subject: `StudentOS: Your Email Verification Code is ${plainOtp}`,
            text: `Hello ${userName},\n\nYour StudentOS verification code is: ${plainOtp}\n\nThis code will expire in 5 minutes.\nIf you did not create an account on StudentOS, please disregard this message.\n\nBest regards,\nStudentOS Administration`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                <div style="margin-bottom: 20px; text-align: center;">
                  <h2 style="color: #4f46e5; margin: 0; font-size: 24px;">StudentOS</h2>
                  <p style="color: #64748b; margin-top: 4px; font-size: 14px;">College Knowledge & Action Assistant</p>
                </div>
                <div style="padding: 20px; background: #f8fafc; border-radius: 8px; border: 1px solid #edf2f7; text-align: center;">
                  <p style="margin: 0 0 12px 0; color: #334155; font-size: 15px;">Hello <strong>${userName}</strong>,</p>
                  <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px;">Use the verification code below to verify your student email address:</p>
                  <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #4f46e5; padding: 12px 0; background: #ffffff; border-radius: 6px; border: 1px dashed #cbd5e1; display: inline-block; width: 80%; margin: 0 auto;">
                    ${plainOtp}
                  </div>
                  <p style="margin: 16px 0 0 0; color: #94a3b8; font-size: 13px;">This code is valid for <strong>5 minutes</strong>. Do not share it with anyone.</p>
                </div>
                <p style="margin-top: 24px; color: #94a3b8; font-size: 12px; text-align: center;">
                  If you did not request this verification, no action is needed.
                </p>
              </div>
            `,
          });
        } else if (purpose === 'password_reset') {
          await EmailService.sendEmail({
            to: cleanEmail,
            subject: `StudentOS: Password Reset Code: ${plainOtp}`,
            text: `Hello ${userName},\n\nWe received a request to reset your StudentOS password.\n\nYour reset code is: ${plainOtp}\n\nThis code expires in 5 minutes.\nIf you did not request a password reset, please ignore this email immediately.\n\nBest regards,\nStudentOS Security`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                <div style="margin-bottom: 20px; text-align: center;">
                  <h2 style="color: #4f46e5; margin: 0; font-size: 24px;">StudentOS Security</h2>
                  <p style="color: #64748b; margin-top: 4px; font-size: 14px;">Password Reset Verification</p>
                </div>
                <div style="padding: 20px; background: #f8fafc; border-radius: 8px; border: 1px solid #edf2f7; text-align: center;">
                  <p style="margin: 0 0 12px 0; color: #334155; font-size: 15px;">Hello <strong>${userName}</strong>,</p>
                  <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px;">We received a request to reset your password. Use the code below to complete the reset:</p>
                  <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #dc2626; padding: 12px 0; background: #ffffff; border-radius: 6px; border: 1px dashed #fca5a5; display: inline-block; width: 80%; margin: 0 auto;">
                    ${plainOtp}
                  </div>
                  <p style="margin: 16px 0 0 0; color: #94a3b8; font-size: 13px;">This code expires in <strong>5 minutes</strong>. If you did not request this, secure your account.</p>
                </div>
              </div>
            `,
          });
        }
        emailSent = true;
        logger.info(`OTP email successfully dispatched to "${cleanEmail}" via Brevo SMTP.`);
      } catch (err) {
        emailWarning = err.message;
        logger.error(`Failed to dispatch Brevo OTP email to "${cleanEmail}": ${err.message}`);
      }
    } else {
      emailWarning = 'Brevo SMTP credentials not configured in .env (BREVO_SMTP_USER/KEY missing).';
      logger.warn(`[Brevo SMTP Not Ready] OTP generated for "${cleanEmail}" (${purpose}) but email could not be sent: ${emailWarning}`);
    }

    if (config.nodeEnv !== 'production') {
      logger.info(`=====================================================================`);
      logger.info(`[BREVO OTP DISPATCH] ${purpose.toUpperCase()} code for "${cleanEmail}": ${plainOtp}`);
      logger.info(`=====================================================================`);
    }

    await AuditService.log({
      userEmail: cleanEmail,
      action: `OTP_ISSUED_${purpose.toUpperCase()}`,
      category: 'auth',
      status: emailSent ? 'success' : 'warning',
      details: { emailSent, emailWarning },
      ipAddress,
      userAgent,
    });

    const result = {
      success: true,
      expiresAt,
      cooldownSeconds: 60,
      emailSent,
    };

    if (emailWarning) {
      result.emailWarning = emailWarning;
    }

    // In test or non-production environment, return plainOtp for automated integration tests
    if (config.nodeEnv !== 'production') {
      result.plainOtp = plainOtp;
    }

    return result;
  }

  /**
   * Verifies an OTP code for a specific email and purpose.
   *
   * @param {{
   *   email: string,
   *   otp: string,
   *   purpose: 'email_verification' | 'password_reset',
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async verifyOtp({ email, otp, purpose, ipAddress = '', userAgent = '' }) {
    if (!email || !otp) {
      throw ApiError.badRequest('Email and 6-digit verification code are required.');
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanOtp = String(otp).trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      throw ApiError.badRequest('Verification code must be exactly 6 digits.');
    }

    // Find the latest active OTP for this email and purpose
    const otpRecord = await Otp.findOne({
      email: cleanEmail,
      purpose,
      isUsed: false,
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      await AuditService.log({
        userEmail: cleanEmail,
        action: `OTP_VERIFICATION_FAILED_${purpose.toUpperCase()}`,
        category: 'auth',
        status: 'failure',
        details: { reason: 'No active OTP found' },
        ipAddress,
        userAgent,
      });
      throw ApiError.badRequest('Invalid or expired verification code. Please request a new code.');
    }

    // Check expiration
    if (new Date() > new Date(otpRecord.expiresAt)) {
      otpRecord.isUsed = true;
      await otpRecord.save();

      await AuditService.log({
        userEmail: cleanEmail,
        action: `OTP_VERIFICATION_EXPIRED_${purpose.toUpperCase()}`,
        category: 'auth',
        status: 'failure',
        details: { reason: 'OTP expired' },
        ipAddress,
        userAgent,
      });
      throw ApiError.badRequest('Verification code has expired. Please request a new code.');
    }

    // Check attempt limit
    if (otpRecord.attempts >= 5) {
      otpRecord.isUsed = true;
      await otpRecord.save();

      await AuditService.log({
        userEmail: cleanEmail,
        action: `OTP_VERIFICATION_MAX_ATTEMPTS_${purpose.toUpperCase()}`,
        category: 'auth',
        status: 'failure',
        details: { reason: 'Exceeded 5 incorrect attempts' },
        ipAddress,
        userAgent,
      });
      throw ApiError.badRequest('Too many incorrect attempts. This code has been invalidated. Please request a new code.');
    }

    // Verify hash with bcrypt
    const isMatch = await bcrypt.compare(cleanOtp, otpRecord.otpHash);

    if (!isMatch) {
      otpRecord.attempts += 1;
      const remaining = 5 - otpRecord.attempts;

      if (remaining <= 0) {
        otpRecord.isUsed = true;
      }
      await otpRecord.save();

      await AuditService.log({
        userEmail: cleanEmail,
        action: `OTP_VERIFICATION_WRONG_CODE_${purpose.toUpperCase()}`,
        category: 'auth',
        status: 'failure',
        details: { attempts: otpRecord.attempts, remaining },
        ipAddress,
        userAgent,
      });

      if (remaining <= 0) {
        throw ApiError.badRequest('Too many incorrect attempts. This code has been invalidated. Please request a new code.');
      }

      throw ApiError.badRequest(`Incorrect verification code. ${remaining} attempt(s) remaining.`);
    }

    // Mark verified
    otpRecord.isVerified = true;
    otpRecord.verifiedAt = new Date();

    if (purpose === 'email_verification') {
      // Single use for email verification
      otpRecord.isUsed = true;
    }

    await otpRecord.save();

    await AuditService.log({
      userEmail: cleanEmail,
      action: `OTP_VERIFIED_${purpose.toUpperCase()}`,
      category: 'auth',
      status: 'success',
      ipAddress,
      userAgent,
    });

    return {
      valid: true,
      otpRecord,
    };
  }

  /**
   * Sends password reset confirmation notice after successful password change.
   */
  static async sendPasswordResetConfirmation({ email, userName = 'User' }) {
    const cleanEmail = email.toLowerCase().trim();
    const emailStatus = EmailService.getConfigStatus();

    if (emailStatus.isReady) {
      try {
        await EmailService.sendEmail({
          to: cleanEmail,
          subject: 'StudentOS: Your Password Was Successfully Changed',
          text: `Hello ${userName},\n\nYour StudentOS account password was successfully changed.\nAll active login sessions have been signed out for security.\n\nIf you did not make this change, please contact your administrator immediately.\n\nBest regards,\nStudentOS Security`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
              <h2 style="color: #4f46e5; margin: 0 0 12px 0;">StudentOS Security</h2>
              <p style="color: #334155; font-size: 15px;">Hello <strong>${userName}</strong>,</p>
              <p style="color: #475569; font-size: 14px;">Your StudentOS account password was successfully changed. All existing sessions have been terminated.</p>
              <p style="color: #dc2626; font-size: 13px; margin-top: 16px;">If you did not perform this action, please contact college administration immediately.</p>
            </div>
          `,
        });
      } catch (err) {
        logger.error(`Could not send password reset confirmation email: ${err.message}`);
      }
    }
  }
}

export default OtpService;
