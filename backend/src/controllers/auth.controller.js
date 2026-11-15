import { AuthService } from '../services/auth.service.js';
import { Department } from '../models/department.model.js';
import { AuditService } from '../services/audit.service.js';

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
        message: 'Student account registered successfully. Please proceed with email OTP verification and administrator approval.',
        data: {
          user,
        },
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
}

export default AuthController;
