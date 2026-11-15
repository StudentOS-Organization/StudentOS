import { AuthService } from '../services/auth.service.js';
import { User } from '../models/user.model.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

/**
 * Authentication middleware that verifies JWT and validates user state.
 * Attaches populated req.user on success.
 */
export async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Authentication required. Missing or malformed Authorization header.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw ApiError.unauthorized('Authentication token missing.');
    }

    // Verify token signature and expiration
    const decoded = AuthService.verifyTokenString(token);

    // Verify user exists in database and account is active
    const user = await User.findById(decoded.id)
      .populate('department', 'name code isActive');

    if (!user) {
      throw ApiError.unauthorized('User associated with this token no longer exists.');
    }

    if (!user.isEmailVerified) {
      throw ApiError.forbidden('Email address has not been verified. Please verify your email.');
    }

    if (user.role === 'student') {
      if (!user.isApproved || user.approvalStatus === 'pending' || user.approvalStatus === 'rejected') {
        throw ApiError.forbidden('Account is awaiting administrative approval.');
      }
    }

    if (user.accountStatus !== 'active' && user.accountStatus !== 'approved') {
      throw ApiError.forbidden(`Account is ${user.accountStatus}. Access denied.`);
    }

    // Check tokenVersion for instant session revocation
    if (decoded.tokenVersion !== undefined && user.tokenVersion !== undefined) {
      if (decoded.tokenVersion !== user.tokenVersion) {
        throw ApiError.unauthorized('Session has expired due to a recent password reset. Please log in again.');
      }
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Role-based authorization middleware factory.
 *
 * @param  {...string} allowedRoles - E.g. 'admin', 'staff', 'student'
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(`Access denied for user "${req.user.email}" [role: ${req.user.role}]. Required roles: [${allowedRoles.join(', ')}]. Path: ${req.originalUrl}`);
      return next(ApiError.forbidden(`Access forbidden. This action requires one of the following roles: ${allowedRoles.join(', ')}.`));
    }

    next();
  };
}

/**
 * Department scope isolation middleware.
 * Ensures Staff can only access or modify records within their assigned department.
 * Admins automatically bypass department scope checks.
 *
 * @param {object} options
 * @param {boolean} options.allowAdmin - Whether 'admin' bypasses department check (default true)
 */
export function requireDepartment(options = { allowAdmin: true }) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }

    if (options.allowAdmin && req.user.role === 'admin') {
      return next();
    }

    const targetDeptId =
      req.params.departmentId ||
      req.body.departmentId ||
      req.query.departmentId;

    if (!targetDeptId) {
      return next();
    }

    const userDeptId = req.user.department ? req.user.department._id || req.user.department : null;

    if (!userDeptId || userDeptId.toString() !== targetDeptId.toString()) {
      return next(ApiError.forbidden('Access forbidden. You do not have permission to manage or view resources from other departments.'));
    }

    next();
  };
}

/**
 * Optional authentication middleware:
 * Populates req.user if a valid token is provided; otherwise proceeds as guest without error.
 */
export async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token) {
        const decoded = AuthService.verifyTokenString(token);
        const user = await User.findById(decoded.id).populate('department', 'name code isActive');
        if (user && user.accountStatus === 'active' && user.isApproved && user.isEmailVerified) {
          req.user = user;
        }
      }
    }
  } catch (err) {
    // Silently continue as anonymous
    req.user = null;
  }
  next();
}

export default {
  verifyToken,
  requireRole,
  requireDepartment,
  optionalAuth,
};
