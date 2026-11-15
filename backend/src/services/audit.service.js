import { AuditLog } from '../models/auditLog.model.js';
import { logger } from '../utils/logger.js';

export class AuditService {
  /**
   * Logs a security or operational event to MongoDB.
   *
   * @param {{
   *   userId?: string | null,
   *   userEmail?: string,
   *   userRole?: string,
   *   action: string,
   *   category: 'auth' | 'approval' | 'document' | 'rag' | 'department' | 'security' | 'system',
   *   status?: 'success' | 'failure' | 'warning',
   *   details?: object,
   *   ipAddress?: string,
   *   userAgent?: string
   * }} params
   */
  static async log({
    userId = null,
    userEmail = 'anonymous',
    userRole = 'anonymous',
    action,
    category,
    status = 'success',
    details = {},
    ipAddress = '',
    userAgent = '',
  }) {
    try {
      await AuditLog.create({
        userId,
        userEmail,
        userRole,
        action,
        category,
        status,
        details,
        ipAddress,
        userAgent,
        timestamp: new Date(),
      });
    } catch (err) {
      logger.warn(`Failed to record audit log [${action}]: ${err.message}`);
    }
  }
}

export default AuditService;
