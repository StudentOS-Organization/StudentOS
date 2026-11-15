import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import config from '../config/env.js';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { Otp } from '../models/otp.model.js';
import { OtpService } from './otp.service.js';
import { AuditService } from './audit.service.js';
import {
  isValidAcademicBranch,
  getCanonicalAcademicBranch,
  getAcademicBranchList,
} from '../config/academicBranches.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export class AuthService {
  /**
   * Generates a signed stateless JWT for the authenticated user.
   * Includes tokenVersion for instant revocation on password change.
   *
   * @param {object} user
   * @returns {string}
   */
  static generateToken(user) {
    const userId = user._id ? user._id.toString() : (user.id ? user.id.toString() : null);
    const userDept = user.department
      ? (user.department._id ? user.department._id.toString() : user.department.toString())
      : null;

    const payload = {
      id: userId,
      email: user.email,
      role: user.role,
      department: userDept,
      name: user.name,
      tokenVersion: user.tokenVersion || 0,
    };

    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });
  }

  /**
   * Hashes a plain text password with bcrypt.
   * @param {string} password
   * @returns {Promise<string>}
   */
  static async hashPassword(password) {
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
  }

  /**
   * Generates a short-lived reset token for password reset workflow.
   * @param {string} email
   * @returns {string}
   */
  static generatePasswordResetToken(email) {
    return jwt.sign(
      { email: email.toLowerCase().trim(), purpose: 'password_reset' },
      config.jwt.secret,
      { expiresIn: '10m' }
    );
  }

  /**
   * Verifies a raw JWT string and returns decoded payload.
   * @param {string} token
   * @returns {object}
   */
  static verifyTokenString(token) {
    try {
      return jwt.verify(token, config.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Authentication token has expired. Please log in again.');
      }
      throw ApiError.unauthorized('Invalid authentication token.');
    }
  }

  /**
   * Registers a new student account, hashes password, saves as unverified/pending,
   * and dispatches initial 6-digit OTP via Brevo SMTP.
   *
   * @param {{
   *   name: string,
   *   fullName?: string,
   *   name?: string,
   *   email: string,
   *   password: string,
   *   confirmPassword?: string,
   *   academicBranch: string,
   *   academicYear?: string,
   *   rollNumber?: string,
   *   division?: string,
   *   prn?: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} payload
   */
  static async registerStudent(payload) {
    const {
      fullName,
      name,
      email,
      password,
      confirmPassword,
      academicBranch,
      academicYear = '1st Year',
      rollNumber = '',
      division = '',
      prn = '',
      ipAddress = '',
      userAgent = '',
    } = payload;

    // 1. Full name validation (Required)
    const studentName = (fullName || name || '').trim();
    if (!studentName || studentName.length < 2) {
      throw ApiError.badRequest('Full name is required (minimum 2 characters).');
    }

    // 2. Email validation (Required)
    if (!email || !email.trim()) {
      throw ApiError.badRequest('Email address is required.');
    }
    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      throw ApiError.badRequest('A valid email address is required.');
    }

    // 3. Password validation (Required, min 8 chars, strength check)
    if (!password || typeof password !== 'string' || password.length < 8) {
      throw ApiError.badRequest('Password must be at least 8 characters long.');
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumberOrSpecial = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);
    if (!hasLetter || !hasNumberOrSpecial) {
      throw ApiError.badRequest(
        'Password must contain at least one letter and at least one number or special character.'
      );
    }

    // 4. Confirm Password validation
    if (confirmPassword !== undefined && confirmPassword !== password) {
      throw ApiError.badRequest('Password and Confirm Password do not match.');
    }

    // 5. Academic Branch validation (Required, must be one of configured academic branches)
    if (!academicBranch || typeof academicBranch !== 'string' || !academicBranch.trim()) {
      throw ApiError.badRequest('Academic Branch is required. Please select your degree program.');
    }
    if (!isValidAcademicBranch(academicBranch.trim())) {
      throw ApiError.badRequest(
        'Invalid Academic Branch selected. Please select a valid college academic program.'
      );
    }
    const canonicalBranch = getCanonicalAcademicBranch(academicBranch.trim());

    // 6. Academic Year validation (Required)
    const validYears = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
    if (!academicYear || !validYears.includes(academicYear)) {
      throw ApiError.badRequest(
        'Valid Academic Year is required (1st Year, 2nd Year, 3rd Year, or 4th Year).'
      );
    }

    // 7. Optional Fields: PRN, Roll Number, Division (separate independent fields)
    const cleanPrn = prn && typeof prn === 'string' && prn.trim() ? prn.trim().toUpperCase() : null;
    const cleanRoll =
      rollNumber && typeof rollNumber === 'string' && rollNumber.trim()
        ? rollNumber.trim().toUpperCase()
        : '';
    const cleanDiv =
      division && typeof division === 'string' && division.trim() ? division.trim().toUpperCase() : '';

    // 8. Check for duplicate email address
    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      await AuditService.log({
        userEmail: cleanEmail,
        userRole: 'student',
        action: 'STUDENT_REGISTRATION_FAILED_DUPLICATE',
        category: 'auth',
        status: 'failure',
        details: { reason: 'Duplicate email address' },
        ipAddress,
        userAgent,
      });
      throw ApiError.conflict('An account with this email address already exists. Please log in or use forgot password.');
    }

    // 9. Hash password with bcrypt (salt factor 12)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // 10. Create Student record in unverified, pending approval state
    // NEVER trust role, approval status, or department from client!
    // Students have an academicBranch, NOT an administrative department.
    const newUser = await User.create({
      name: studentName,
      email: cleanEmail,
      passwordHash,
      role: 'student', // Strictly server-enforced
      department: null, // Administrative departments belong to Staff & Documents
      academicBranch: canonicalBranch,
      studentProfile: {
        academicBranch: canonicalBranch,
        academicYear,
        prn: cleanPrn,
        rollNumber: cleanRoll,
        division: cleanDiv,
      },
      isEmailVerified: false, // Enforced unverified until OTP check
      isApproved: false, // Enforced unapproved until manual admin verification
      approvalStatus: 'pending',
      accountStatus: 'pending',
      verificationType: 'none',
      tokenVersion: 0,
    });

    await AuditService.log({
      userId: newUser._id,
      userEmail: newUser.email,
      userRole: 'student',
      action: 'STUDENT_REGISTERED',
      category: 'auth',
      status: 'success',
      details: {
        academicBranch: canonicalBranch,
        academicYear,
        rollNumber: cleanRoll || 'Not Provided',
        division: cleanDiv || 'Not Provided',
        prn: cleanPrn || 'Not Provided',
      },
      ipAddress,
      userAgent,
    });

    logger.info(
      `Student registered: "${newUser.email}" (ID: ${newUser._id}, Branch: "${canonicalBranch}"). Issuing verification OTP...`
    );

    // 11. Automatically issue 6-digit OTP for email verification via Brevo SMTP
    let otpStatus = null;
    try {
      otpStatus = await OtpService.issueOtp({
        email: cleanEmail,
        purpose: 'email_verification',
        userName: newUser.name,
        ipAddress,
        userAgent,
      });
    } catch (otpErr) {
      logger.warn(`Could not immediately dispatch verification OTP for ${cleanEmail}: ${otpErr.message}`);
      otpStatus = {
        success: false,
        error: otpErr.message,
      };
    }

    return {
      id: newUser._id,
      _id: newUser._id,
      name: newUser.name,
      fullName: newUser.name,
      email: newUser.email,
      role: newUser.role,
      academicBranch: newUser.academicBranch,
      academicYear: newUser.studentProfile.academicYear,
      prn: newUser.studentProfile.prn,
      rollNumber: newUser.studentProfile.rollNumber,
      division: newUser.studentProfile.division,
      studentProfile: newUser.studentProfile,
      department: null,
      isEmailVerified: newUser.isEmailVerified,
      emailVerified: newUser.isEmailVerified,
      isApproved: newUser.isApproved,
      approvalStatus: newUser.approvalStatus,
      accountStatus: newUser.accountStatus,
      otp: otpStatus,
      createdAt: newUser.createdAt,
    };
  }

  /**
   * Verifies student email with a 6-digit OTP.
   * Enforces expiration, single-use, max 5 attempts, and preserves admin approval as pending.
   *
   * @param {{
   *   email: string,
   *   otp: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async verifyStudentEmailOtp({ email, otp, ipAddress = '', userAgent = '' }) {
    if (!email || !otp) {
      throw ApiError.badRequest('Email and verification code are required.');
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Verify OTP with OtpService
    await OtpService.verifyOtp({
      email: cleanEmail,
      otp,
      purpose: 'email_verification',
      ipAddress,
      userAgent,
    });

    // 2. Fetch student user
    const user = await User.findOne({ email: cleanEmail }).populate('department', 'name code');
    if (!user) {
      throw ApiError.notFound('Student account not found.');
    }

    if (user.isEmailVerified) {
      return {
        message: 'Email is already verified. Your account is pending administrator approval.',
        user: {
          id: user._id,
          email: user.email,
          isEmailVerified: true,
          isApproved: user.isApproved,
          accountStatus: user.accountStatus,
        },
      };
    }

    // 3. Mark email as verified only.
    // KEEP Admin approval as pending!
    user.isEmailVerified = true;
    user.isApproved = false;
    user.approvalStatus = 'pending';
    user.accountStatus = 'pending';
    await user.save();

    await AuditService.log({
      userId: user._id,
      userEmail: user.email,
      userRole: user.role,
      action: 'STUDENT_EMAIL_VERIFIED',
      category: 'auth',
      status: 'success',
      details: { message: 'Student successfully verified email via OTP' },
      ipAddress,
      userAgent,
    });

    logger.info(`Student email verified: "${user.email}". Account is now waiting for administrator approval.`);

    return {
      message: 'Email verified successfully! Your account is now pending administrator approval. You will receive an email once approved.',
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        role: user.role,
        academicBranch: user.academicBranch,
        department: user.department,
        studentProfile: user.studentProfile,
        isEmailVerified: user.isEmailVerified,
        emailVerified: user.isEmailVerified,
        isApproved: user.isApproved,
        approvalStatus: user.approvalStatus,
        accountStatus: user.accountStatus,
      },
    };
  }

  /**
   * Resends email verification OTP with 60-second cooldown enforcement.
   *
   * @param {{
   *   email: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async resendVerificationOtp({ email, ipAddress = '', userAgent = '' }) {
    if (!email || !email.trim()) {
      throw ApiError.badRequest('Email address is required.');
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      // Do not disclose account existence
      return {
        success: true,
        message: 'If a matching pending account exists, a new verification code has been dispatched.',
      };
    }

    if (user.isEmailVerified) {
      throw ApiError.badRequest('Your email is already verified. Your account is currently pending administrator approval.');
    }

    const result = await OtpService.issueOtp({
      email: cleanEmail,
      purpose: 'email_verification',
      userName: user.name,
      ipAddress,
      userAgent,
    });

    return {
      success: true,
      message: 'A new verification code has been sent to your email address.',
      cooldownSeconds: result.cooldownSeconds,
      expiresAt: result.expiresAt,
      emailSent: result.emailSent,
      ...(result.plainOtp ? { plainOtp: result.plainOtp } : {}),
    };
  }

  /**
   * Initiates Forgot Password workflow for Admin, Staff, or Student.
   * Returns a generic response without disclosing account existence.
   *
   * @param {{
   *   email: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async forgotPassword({ email, ipAddress = '', userAgent = '' }) {
    if (!email || !email.trim()) {
      throw ApiError.badRequest('Email address is required.');
    }

    const cleanEmail = email.toLowerCase().trim();

    // Generic safe response to prevent user enumeration
    const genericResponse = {
      success: true,
      message: 'If an account with that email address exists and is eligible, a password reset code has been sent.',
    };

    const user = await User.findOne({ email: cleanEmail });

    // Only issue OTP if account exists, email is verified, and account is not rejected/disabled
    if (user && user.isEmailVerified && user.accountStatus !== 'rejected') {
      try {
        const otpResult = await OtpService.issueOtp({
          email: cleanEmail,
          purpose: 'password_reset',
          userName: user.name,
          ipAddress,
          userAgent,
        });

        if (otpResult.plainOtp && config.nodeEnv !== 'production') {
          genericResponse.plainOtp = otpResult.plainOtp;
        }
      } catch (err) {
        // If rate limit or cooldown, rethrow so user knows to wait
        if (err.statusCode === 429) {
          throw err;
        }
        logger.warn(`Could not dispatch password reset code for ${cleanEmail}: ${err.message}`);
      }
    } else {
      // Dummy timer to normalize execution time against timing attacks
      await bcrypt.compare('dummy', '$2a$10$e80yq9N0zP9q6i87gQoNpeR.fF8qK1hP88a.dK3jY7mZ.p3x6.w2e');
      logger.info(`Forgot password request for non-existent/ineligible email: "${cleanEmail}". Returned generic response.`);
    }

    return genericResponse;
  }

  /**
   * Step 1 of Password Reset: Verifies the 6-digit reset OTP and returns a temporary reset token.
   *
   * @param {{
   *   email: string,
   *   otp: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async verifyResetOtp({ email, otp, ipAddress = '', userAgent = '' }) {
    if (!email || !otp) {
      throw ApiError.badRequest('Email and 6-digit reset code are required.');
    }

    const cleanEmail = email.toLowerCase().trim();

    // Verify OTP with OtpService
    await OtpService.verifyOtp({
      email: cleanEmail,
      otp,
      purpose: 'password_reset',
      ipAddress,
      userAgent,
    });

    // Generate short-lived (10m) password reset token
    const resetToken = this.generatePasswordResetToken(cleanEmail);

    return {
      success: true,
      message: 'Reset code verified successfully. You may now set a new password.',
      resetToken,
    };
  }

  /**
   * Step 2 of Password Reset: Accepts resetToken or verified OTP, sets new password,
   * increments tokenVersion to revoke all active sessions, and dispatches confirmation email.
   *
   * Crucial rule: Password reset must never approve a student or activate a disabled account.
   *
   * @param {{
   *   resetToken?: string,
   *   email?: string,
   *   otp?: string,
   *   newPassword: string,
   *   confirmPassword: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async resetPassword(params) {
    const { resetToken, email, otp, newPassword, confirmPassword, ipAddress = '', userAgent = '' } = params;

    let targetEmail = '';

    if (resetToken) {
      try {
        const decoded = jwt.verify(resetToken, config.jwt.secret);
        if (decoded.purpose !== 'password_reset' || !decoded.email) {
          throw new Error('Invalid reset token purpose');
        }
        targetEmail = decoded.email.toLowerCase().trim();
      } catch (err) {
        throw ApiError.unauthorized('Password reset session has expired or is invalid. Please request a new reset code.');
      }
    } else if (email && otp) {
      // Direct reset via OTP
      targetEmail = email.toLowerCase().trim();
      await OtpService.verifyOtp({
        email: targetEmail,
        otp,
        purpose: 'password_reset',
        ipAddress,
        userAgent,
      });
    } else {
      throw ApiError.badRequest('A valid resetToken or email with 6-digit reset code is required.');
    }

    // Password validation
    if (!newPassword || newPassword.length < 8) {
      throw ApiError.badRequest('New password must be at least 8 characters long.');
    }
    if (newPassword !== confirmPassword) {
      throw ApiError.badRequest('Passwords do not match. Please ensure new password and confirm password are identical.');
    }

    const user = await User.findOne({ email: targetEmail });
    if (!user) {
      throw ApiError.notFound('Account not found.');
    }

    // Hash new password using bcrypt (12 rounds)
    const salt = await bcrypt.genSalt(12);
    const newPasswordHash = await bcrypt.hash(newPassword, salt);

    user.passwordHash = newPasswordHash;

    // Revoke all existing sessions by incrementing tokenVersion
    user.tokenVersion = (user.tokenVersion || 0) + 1;

    // IMPORTANT: NEVER approve student or activate suspended/pending account!
    // user.isApproved remains untouched
    // user.accountStatus remains untouched
    await user.save();

    // Burn all remaining OTPs for password_reset for this user
    await Otp.updateMany(
      { email: targetEmail, purpose: 'password_reset', isUsed: false },
      { $set: { isUsed: true } }
    );

    // Send password reset confirmation email via Brevo
    await OtpService.sendPasswordResetConfirmation({
      email: targetEmail,
      userName: user.name,
    });

    await AuditService.log({
      userId: user._id,
      userEmail: user.email,
      userRole: user.role,
      action: 'AUTH_PASSWORD_RESET_SUCCESS',
      category: 'auth',
      status: 'success',
      details: { tokenVersion: user.tokenVersion },
      ipAddress,
      userAgent,
    });

    logger.info(`Password successfully reset for "${user.email}". Sessions revoked (TokenVersion: ${user.tokenVersion}).`);

    return {
      success: true,
      message: 'Your password has been reset successfully. All active sessions have been signed out. Please log in with your new password.',
    };
  }

  /**
   * Common login for all roles (Admin, Staff, Student).
   *
   * @param {{
   *   email: string,
   *   password: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} credentials
   */
  static async login(credentials) {
    const { email, password, ipAddress = '', userAgent = '' } = credentials;

    if (!email || !email.trim() || !password) {
      throw ApiError.badRequest('Email and password are required.');
    }

    const cleanEmail = email.trim().toLowerCase();

    // Query user and explicitly select passwordHash
    const user = await User.findOne({ email: cleanEmail })
      .select('+passwordHash')
      .populate('department', 'name code location isActive');

    // Secure timing check against password hash even if user not found
    if (!user) {
      await bcrypt.compare(password, '$2a$12$e80yq9N0zP9q6i87gQoNpeR.fF8qK1hP88a.dK3jY7mZ.p3x6.w2e');
      await AuditService.log({
        userEmail: cleanEmail,
        action: 'AUTH_LOGIN_FAILED',
        category: 'auth',
        status: 'failure',
        details: { reason: 'User not found' },
        ipAddress,
        userAgent,
      });
      throw ApiError.unauthorized('Invalid email or password.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await AuditService.log({
        userId: user._id,
        userEmail: user.email,
        userRole: user.role,
        action: 'AUTH_LOGIN_FAILED',
        category: 'auth',
        status: 'failure',
        details: { reason: 'Incorrect password' },
        ipAddress,
        userAgent,
      });
      throw ApiError.unauthorized('Invalid email or password.');
    }

    // Account status checks:
    // 1. Check email verification
    if (!user.isEmailVerified) {
      await AuditService.log({
        userId: user._id,
        userEmail: user.email,
        userRole: user.role,
        action: 'AUTH_LOGIN_BLOCKED_UNVERIFIED',
        category: 'auth',
        status: 'warning',
        details: { reason: 'Email not verified' },
        ipAddress,
        userAgent,
      });
      throw ApiError.forbidden('Your email address has not been verified. Please complete OTP verification to continue.');
    }

    // 2. Check account status (handles rejected, suspended, and pending)
    if (user.accountStatus !== 'active') {
      await AuditService.log({
        userId: user._id,
        userEmail: user.email,
        userRole: user.role,
        action: 'AUTH_LOGIN_BLOCKED_STATUS',
        category: 'auth',
        status: 'warning',
        details: { status: user.accountStatus, reason: user.rejectionReason },
        ipAddress,
        userAgent,
      });

      if (user.accountStatus === 'rejected' || user.approvalStatus === 'rejected') {
        const reason = user.rejectionReason ? `: ${user.rejectionReason}` : '.';
        throw ApiError.forbidden(`Your registration was not approved${reason}`);
      }

      if (user.accountStatus === 'suspended') {
        throw ApiError.forbidden('Your account has been suspended by administration. Please contact the college office.');
      }

      if (user.accountStatus === 'pending' || user.approvalStatus === 'pending' || !user.isApproved) {
        throw ApiError.forbidden('Your account is awaiting approval from the college administrator. You will be notified via email once approved.');
      }

      throw ApiError.forbidden(`Your account is currently ${user.accountStatus}. Please contact the college administration.`);
    }

    // 3. Check admin approval
    if (!user.isApproved) {
      await AuditService.log({
        userId: user._id,
        userEmail: user.email,
        userRole: user.role,
        action: 'AUTH_LOGIN_BLOCKED_UNAPPROVED',
        category: 'auth',
        status: 'warning',
        details: { reason: 'Account pending admin approval' },
        ipAddress,
        userAgent,
      });
      throw ApiError.forbidden('Your account is awaiting approval from the college administrator. You will be notified via email once approved.');
    }

    // Update last login timestamp
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const token = this.generateToken(user);

    await AuditService.log({
      userId: user._id,
      userEmail: user.email,
      userRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      category: 'auth',
      status: 'success',
      details: { role: user.role, department: user.department?.name || 'N/A' },
      ipAddress,
      userAgent,
    });

    logger.info(`User logged in successfully: "${user.email}" [Role: ${user.role}].`);

    return {
      token,
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        role: user.role,
        academicBranch: user.academicBranch,
        department: user.department,
        studentProfile: user.studentProfile,
        staffProfile: user.staffProfile,
        isEmailVerified: user.isEmailVerified,
        emailVerified: user.isEmailVerified,
        isApproved: user.isApproved,
        approvalStatus: user.approvalStatus,
        accountStatus: user.accountStatus,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  /**
   * Retrieves current authenticated user profile by ID.
   * @param {string} userId
   */
  static async getCurrentUser(userId) {
    if (!userId) {
      throw ApiError.unauthorized('Authentication required.');
    }

    const user = await User.findById(userId)
      .populate('department', 'name code description location isActive')
      .populate('approvedBy', 'name email');

    if (!user) {
      throw ApiError.notFound('User account not found.');
    }

    if (user.accountStatus !== 'active') {
      throw ApiError.forbidden(`Your account is ${user.accountStatus}. Access denied.`);
    }

    return {
      id: user._id,
      _id: user._id,
      name: user.name,
      fullName: user.name,
      email: user.email,
      role: user.role,
      academicBranch: user.academicBranch,
      department: user.department,
      studentProfile: user.studentProfile,
      staffProfile: user.staffProfile,
      isEmailVerified: user.isEmailVerified,
      emailVerified: user.isEmailVerified,
      isApproved: user.isApproved,
      approvalStatus: user.approvalStatus,
      accountStatus: user.accountStatus,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    };
  }
}

export default AuthService;
