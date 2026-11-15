import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import config from '../config/env.js';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { AuditService } from './audit.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export class AuthService {
  /**
   * Generates a signed stateless JWT for the authenticated user.
   * @param {object} user
   * @returns {string}
   */
  static generateToken(user) {
    const payload = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      department: user.department ? user.department.toString() : null,
      name: user.name,
    };

    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });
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
   * Registers a new student account in unverified / pending approval state.
   *
   * @param {{
   *   name: string,
   *   email: string,
   *   password: string,
   *   departmentId: string,
   *   rollNumber: string,
   *   academicYear?: string,
   *   division?: string,
   *   prn?: string,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} payload
   */
  static async registerStudent(payload) {
    const {
      name,
      email,
      password,
      departmentId,
      rollNumber,
      academicYear = '1st Year',
      division = '',
      prn = '',
      ipAddress = '',
      userAgent = '',
    } = payload;

    // Strict input validation
    if (!name || !name.trim()) {
      throw ApiError.badRequest('Full name is required.');
    }
    if (!email || !email.trim()) {
      throw ApiError.badRequest('Email address is required.');
    }
    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(cleanEmail)) {
      throw ApiError.badRequest('A valid email address is required.');
    }
    if (!password || password.length < 8) {
      throw ApiError.badRequest('Password must be at least 8 characters long.');
    }
    if (!departmentId) {
      throw ApiError.badRequest('Department selection is required for student registration.');
    }
    if (!rollNumber || !rollNumber.trim()) {
      throw ApiError.badRequest('Roll number is required.');
    }

    // Verify department exists and is active
    const department = await Department.findOne({ _id: departmentId, isActive: true });
    if (!department) {
      throw ApiError.badRequest('Selected department does not exist or is inactive.');
    }

    // Check for duplicate email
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

    // Hash password with bcrypt
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user in unverified, unapproved, pending state
    // NEVER trust role or approval status from frontend!
    const newUser = await User.create({
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      role: 'student', // Enforced server-side
      department: department._id,
      studentProfile: {
        rollNumber: rollNumber.trim().toUpperCase(),
        academicYear,
        division: division.trim().toUpperCase(),
        prn: prn ? prn.trim().toUpperCase() : undefined,
      },
      isEmailVerified: false, // Must be verified via OTP in Phase 4
      isApproved: false,      // Must be approved by Main Admin
      accountStatus: 'pending',
    });

    await AuditService.log({
      userId: newUser._id,
      userEmail: newUser.email,
      userRole: 'student',
      action: 'STUDENT_REGISTERED',
      category: 'auth',
      status: 'success',
      details: {
        department: department.name,
        rollNumber: newUser.studentProfile.rollNumber,
        academicYear,
      },
      ipAddress,
      userAgent,
    });

    logger.info(`Student registered: "${newUser.email}" (ID: ${newUser._id}, Dept: ${department.name}). Pending verification and admin approval.`);

    return {
      id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      department: {
        id: department._id,
        name: department.name,
        code: department.code,
      },
      studentProfile: newUser.studentProfile,
      isEmailVerified: newUser.isEmailVerified,
      isApproved: newUser.isApproved,
      accountStatus: newUser.accountStatus,
      createdAt: newUser.createdAt,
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
      // Dummy compare to avoid timing attacks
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

    // 2. Check admin approval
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

    // 3. Check account status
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

      if (user.accountStatus === 'rejected') {
        const reason = user.rejectionReason ? `: ${user.rejectionReason}` : '.';
        throw ApiError.forbidden(`Your registration was not approved${reason}`);
      }

      throw ApiError.forbidden(`Your account is currently ${user.accountStatus}. Please contact the college administration.`);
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
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        studentProfile: user.studentProfile,
        staffProfile: user.staffProfile,
        isEmailVerified: user.isEmailVerified,
        isApproved: user.isApproved,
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
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      studentProfile: user.studentProfile,
      staffProfile: user.staffProfile,
      isEmailVerified: user.isEmailVerified,
      isApproved: user.isApproved,
      accountStatus: user.accountStatus,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    };
  }
}

export default AuthService;
