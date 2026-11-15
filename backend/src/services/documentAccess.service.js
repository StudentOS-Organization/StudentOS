import mongoose from 'mongoose';
import { Document } from '../models/document.model.js';
import { User } from '../models/user.model.js';
import { AuditService } from './audit.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

/**
 * =============================================================================
 * STUDENTOS DOCUMENT ACCESS & AI AUTHORIZATION SERVICE
 * =============================================================================
 *
 * Centralized authorization rules for Document Retrieval, Direct Lookup,
 * Citation Access, and AI/RAG context injection.
 *
 * PERMISSION MATRIX:
 * 1. STUDENT:
 *    - Must be active, email-verified, and Admin-approved (`manual_verified`).
 *    - Can access documents with visibility: 'student' or 'public'.
 *    - CANNOT access 'staff', 'department', or 'admin' documents.
 *    - Academic Branch (e.g. CSE, IT, Civil) NEVER grants access to staff documents.
 *
 * 2. DEPARTMENT STAFF:
 *    - Must be active. Assigned to one administrative department (Scholarship, Sports, etc.).
 *    - Can access college public/student circulars.
 *    - Can access documents belonging to their OWN assigned administrative department
 *      with visibility: 'staff' or 'department'.
 *    - CANNOT access another department's internal documents.
 *    - CANNOT access 'admin' documents.
 *
 * 3. MAIN ADMIN:
 *    - Can inspect and manage documents across all administrative departments.
 *    - Must be an active admin account.
 */
export class DocumentAccessService {
  /**
   * Validates account status, verification, and approval before any document or AI access.
   *
   * @param {object} user - Authenticated user object
   * @throws {ApiError} If user is suspended, pending, unverified, or rejected
   */
  static validateUserForAccess(user) {
    if (!user) {
      throw ApiError.unauthorized('Authentication required to access document and AI resources.');
    }

    if (user.accountStatus !== 'active') {
      if (user.accountStatus === 'pending') {
        throw ApiError.forbidden(
          'Your account is awaiting approval from the college administrator. You will be notified via email once approved.'
        );
      }
      if (user.accountStatus === 'rejected') {
        throw ApiError.forbidden('Your account registration has been rejected by the administration.');
      }
      throw ApiError.forbidden(`Your account is currently ${user.accountStatus}. Access denied.`);
    }

    if (user.role === 'student') {
      if (!user.isEmailVerified) {
        throw ApiError.forbidden('Please verify your email address via OTP before accessing college resources.');
      }
      if (!user.isApproved) {
        throw ApiError.forbidden(
          'Your account is awaiting approval from the college administrator. Access denied.'
        );
      }
    }

    if (user.role === 'staff') {
      const deptId = user.department?._id || user.department;
      if (!deptId) {
        throw ApiError.forbidden('Staff account is not assigned to an active administrative department.');
      }
    }

    return true;
  }

  /**
   * Builds the authoritative MongoDB query filter for a given user.
   * Ensures unauthorized documents are excluded at the database level.
   *
   * @param {object} user
   * @returns {object} Mongoose filter query
   */
  static getAuthorizedDocumentQuery(user) {
    this.validateUserForAccess(user);

    const baseQuery = {
      isDeleted: false,
    };

    if (user.role === 'admin') {
      return baseQuery;
    }

    if (user.role === 'student') {
      return {
        ...baseQuery,
        visibility: { $in: ['student', 'public'] },
      };
    }

    if (user.role === 'staff') {
      const deptId = user.department?._id || user.department;
      return {
        ...baseQuery,
        $or: [
          // 1. General student-visible and public college documents
          { visibility: { $in: ['student', 'public'] } },
          // 2. Department-only / staff documents strictly belonging to their assigned department
          {
            department: deptId,
            visibility: { $in: ['staff', 'department'] },
          },
        ],
      };
    }

    // Default deny for unknown roles
    return { _id: null };
  }

  /**
   * Finds a document by MongoDB ObjectId or legacy string identifier.
   *
   * @param {string} identifier
   * @returns {Promise<object|null>}
   */
  static async findDocumentById(identifier) {
    if (!identifier) return null;

    const isObjectId =
      mongoose.Types.ObjectId.isValid(identifier) &&
      String(new mongoose.Types.ObjectId(identifier)) === String(identifier);

    if (isObjectId) {
      const doc = await Document.findById(identifier).populate('department', 'name code').lean();
      if (doc) return doc;
    }

    return Document.findOne({ legacyId: identifier }).populate('department', 'name code').lean();
  }

  /**
   * Retrieves the set of document IDs authorized for a user.
   * Used for pre-filtering vector search chunks and validating requested documents.
   *
   * @param {object} user
   * @param {string} [optionalRequestedId]
   * @returns {Promise<Set<string>>} Set of authorized document ID strings
   */
  static async getAuthorizedDocumentIdSet(user, optionalRequestedId = null) {
    const authQuery = this.getAuthorizedDocumentQuery(user);

    let query = authQuery;

    if (optionalRequestedId) {
      const isObjectId =
        mongoose.Types.ObjectId.isValid(optionalRequestedId) &&
        String(new mongoose.Types.ObjectId(optionalRequestedId)) === String(optionalRequestedId);

      const idFilter = isObjectId
        ? { $or: [{ _id: optionalRequestedId }, { legacyId: optionalRequestedId }] }
        : { legacyId: optionalRequestedId };

      query = {
        $and: [authQuery, idFilter],
      };
    }

    const docs = await Document.find(query).select('_id legacyId department visibility').lean();
    const idSet = new Set();

    for (const doc of docs) {
      idSet.add(doc._id.toString());
      if (doc.legacyId) {
        idSet.add(doc.legacyId.toString());
      }
    }

    return idSet;
  }

  /**
   * Authorizes whether a user can read, preview, or download a specific document.
   *
   * @param {object} user
   * @param {object} document
   * @param {object} [context] Optional request context for audit logging
   * @throws {ApiError} If access is denied
   * @returns {boolean}
   */
  static authorizeDocumentAccess(user, document, context = {}) {
    this.validateUserForAccess(user);

    if (!document) {
      throw ApiError.notFound('Document not found.');
    }

    if (document.isDeleted) {
      throw ApiError.notFound('The requested document has been archived or removed under the retention policy.');
    }

    if (user.role === 'admin') {
      return true;
    }

    const docVisibility = (document.visibility || 'student').toLowerCase();

    // Public & Student visible documents are accessible to approved students, staff, and admin
    if (docVisibility === 'student' || docVisibility === 'public') {
      return true;
    }

    // Staff-only / Department documents
    if (docVisibility === 'staff' || docVisibility === 'department') {
      if (user.role !== 'staff') {
        this.logUnauthorizedAccess(user, document, 'Role is not staff', context);
        throw ApiError.forbidden(
          'Access denied. This document is restricted to department staff members.'
        );
      }

      const docDeptId = document.department?._id
        ? document.department._id.toString()
        : document.department
        ? document.department.toString()
        : null;

      const userDeptId = user.department?._id
        ? user.department._id.toString()
        : user.department
        ? user.department.toString()
        : null;

      if (!docDeptId || !userDeptId || docDeptId !== userDeptId) {
        this.logUnauthorizedAccess(user, document, 'Cross-department access attempted', context);
        throw ApiError.forbidden(
          'Cross-department access denied. This document belongs to another administrative department.'
        );
      }

      return true;
    }

    // Admin-only documents
    if (docVisibility === 'admin') {
      if (user.role !== 'admin') {
        this.logUnauthorizedAccess(user, document, 'Document is admin-only', context);
        throw ApiError.forbidden('Access denied. This document is restricted to college administrators.');
      }
      return true;
    }

    this.logUnauthorizedAccess(user, document, 'Access denied by default', context);
    throw ApiError.forbidden('Access denied to this document.');
  }

  /**
   * Logs an unauthorized access block to the Audit Service.
   */
  static logUnauthorizedAccess(user, document, reason, context = {}) {
    try {
      AuditService.log({
        userId: user._id,
        userEmail: user.email,
        userRole: user.role,
        action: 'DOCUMENT_UNAUTHORIZED_ACCESS_BLOCKED',
        category: 'security',
        status: 'failure',
        details: {
          documentId: document._id?.toString() || document.id,
          documentTitle: document.title,
          documentDepartment: document.department?.name || document.department?.toString(),
          documentVisibility: document.visibility,
          userDepartment: user.department?.toString() || null,
          reason,
        },
        ipAddress: context.ipAddress || '',
        userAgent: context.userAgent || '',
      }).catch((err) => logger.warn(`Failed to log unauthorized access audit: ${err.message}`));
    } catch (e) {
      logger.warn(`Could not trigger audit log: ${e.message}`);
    }
  }

  /**
   * Strips internal filesystem locations and private paths from document metadata.
   *
   * @param {object} doc
   * @returns {object} Safe sanitized document metadata
   */
  static sanitizeDocument(doc) {
    if (!doc) return null;
    const clean = doc.toObject ? doc.toObject() : { ...doc };

    delete clean.filePath;
    delete clean.extractedTextPath;
    delete clean.__v;

    // Provide safe download & preview API paths instead of filesystem paths
    const docId = clean._id || clean.id;
    clean.previewUrl = `/api/documents/${docId}/preview`;
    clean.downloadUrl = `/api/documents/${docId}/download`;

    return clean;
  }
}

export default DocumentAccessService;
