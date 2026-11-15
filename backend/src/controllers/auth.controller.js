import { AuthService } from '../services/auth.service.js';
import { Department } from '../models/department.model.js';
import { AuditService } from '../services/audit.service.js';
import { getAcademicBranchList } from '../config/academicBranches.js';

export class AuthController {
  /**
   * Public student registration endpoint.
   * POST /api/auth/register-student
   */
  static async registerStudent(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';

      const user = await AuthService.registerStudent({
        ...req.body,
        ipAddress,
        userAgent,
      });

      return res.status(201).json({
        success: true,
        message: 'Student account registered successfully. A 6-digit verification code has been dispatched to your email address.',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Verifies student email using 6-digit OTP code.
   * POST /api/auth/verify-email-otp
   */
  static async verifyEmailOtp(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';
      const { email, otp } = req.body;

      const result = await AuthService.verifyStudentEmailOtp({
        email,
        otp,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {
          user: result.user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resends email verification code with 60-second cooldown enforcement.
   * POST /api/auth/resend-verification-otp
   */
  static async resendVerificationOtp(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';
      const { email } = req.body;

      const result = await AuthService.resendVerificationOtp({
        email,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {
          cooldownSeconds: result.cooldownSeconds,
          expiresAt: result.expiresAt,
          emailSent: result.emailSent,
          ...(result.plainOtp ? { plainOtp: result.plainOtp } : {}),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Initiates forgot password workflow. Always returns a generic safe message.
   * POST /api/auth/forgot-password
   */
  static async forgotPassword(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';
      const { email } = req.body;

      const result = await AuthService.forgotPassword({
        email,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
        ...(result.plainOtp ? { data: { plainOtp: result.plainOtp } } : {}),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Step 1 of Password Reset: Verifies 6-digit OTP code.
   * POST /api/auth/verify-reset-otp
   */
  static async verifyResetOtp(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';
      const { email, otp } = req.body;

      const result = await AuthService.verifyResetOtp({
        email,
        otp,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {
          resetToken: result.resetToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Step 2 of Password Reset: Sets new password, invalidates OTP, revokes all sessions.
   * POST /api/auth/reset-password
   */
  static async resetPassword(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';

      const result = await AuthService.resetPassword({
        ...req.body,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Common login endpoint for all roles.
   * POST /api/auth/login
   */
  static async login(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';

      const { email, password } = req.body;
      const result = await AuthService.login({
        email,
        password,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: 'Login successful.',
        data: {
          token: result.token,
          user: result.user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Logout endpoint.
   * POST /api/auth/logout
   */
  static async logout(req, res, next) {
    try {
      if (req.user) {
        await AuditService.log({
          userId: req.user._id,
          userEmail: req.user.email,
          userRole: req.user.role,
          action: 'AUTH_LOGOUT',
          category: 'auth',
          status: 'success',
          ipAddress: req.ip || '',
          userAgent: req.headers['user-agent'] || '',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Logged out successfully. Authentication token cleared.',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves profile of current authenticated user.
   * GET /api/auth/me
   */
  static async getMe(req, res, next) {
    try {
      const user = await AuthService.getCurrentUser(req.user._id);

      return res.status(200).json({
        success: true,
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public list of active departments for registration and directory.
   * GET /api/auth/departments
   */
  static async getPublicDepartments(req, res, next) {
    try {
      const departments = await Department.find({ isActive: true })
        .select('name code description location contactEmail')
        .sort({ name: 1 });

      return res.status(200).json({
        success: true,
        count: departments.length,
        data: {
          departments,
        },
      });
    } catch (error) {
      next(error);
    }
  }
  /**
   * Public list of configurable academic branches for Student Registration.
   * GET /api/auth/academic-branches
   */
  static async getAcademicBranches(req, res, next) {
    try {
      const branches = getAcademicBranchList();
      return res.status(200).json({
        success: true,
        count: branches.length,
        data: {
          branches,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default AuthController;
