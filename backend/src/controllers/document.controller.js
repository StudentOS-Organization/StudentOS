import fs from 'fs';
import path from 'path';
import { Document } from '../models/document.model.js';
import { Department } from '../models/department.model.js';
import { DocumentAccessService } from '../services/documentAccess.service.js';
import { StaffService } from '../services/staff.service.js';
import { DocumentService } from '../services/document.service.js';
import { VectorStoreService } from '../services/vectorStore.service.js';
import { AuditService } from '../services/audit.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

/**
 * Lists documents accessible to the authenticated user.
 * Excludes internal department documents not belonging to the user's department.
 * Sanitizes all metadata (removes internal file paths).
 */
export async function getAllDocuments(req, res, next) {
  try {
    const authQuery = DocumentAccessService.getAuthorizedDocumentQuery(req.user);
    const { course, search, category } = req.query;

    const query = { ...authQuery };

    if (course && course.toUpperCase() !== 'ALL') {
      query.course = course.trim().toUpperCase();
    }

    if (category && category.trim()) {
      query.category = category.trim();
    }

    if (search && search.trim()) {
      query.title = { $regex: search.trim(), $options: 'i' };
    }

    const docs = await Document.find(query)
      .populate('department', 'name code')
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const sanitizedDocs = docs.map((d) => DocumentAccessService.sanitizeDocument(d));

    res.status(200).json({
      success: true,
      count: sanitizedDocs.length,
      documents: sanitizedDocs,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Retrieves a single document by ID with permission enforcement and path sanitization.
 */
export async function getDocumentById(req, res, next) {
  try {
    const { id } = req.params;
    let doc = await DocumentAccessService.findDocumentById(id);

    if (!doc) {
      // Legacy JSON fallback
      const legacyDoc = DocumentService.getById(id);
      if (legacyDoc) {
        doc = legacyDoc;
      }
    }

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    DocumentAccessService.authorizeDocumentAccess(req.user, doc, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    const sanitized = DocumentAccessService.sanitizeDocument(doc);

    res.status(200).json({
      success: true,
      document: sanitized,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Previews document inline in browser. Validates permissions and logs preview audit event.
 * Never exposes filesystem paths.
 */
export async function previewDocument(req, res, next) {
  try {
    const { id } = req.params;
    let doc = await DocumentAccessService.findDocumentById(id);

    if (!doc) {
      const legacyDoc = DocumentService.getById(id);
      if (legacyDoc) doc = legacyDoc;
    }

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    DocumentAccessService.authorizeDocumentAccess(req.user, doc, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    const filePath = doc.filePath || doc.filepath;
    if (!filePath || !fs.existsSync(filePath)) {
      throw ApiError.notFound('The underlying document file is missing or unavailable on server.');
    }

    // Log preview to audit log
    try {
      await AuditService.log({
        userId: req.user._id,
        userEmail: req.user.email,
        userRole: req.user.role,
        action: 'DOCUMENT_PREVIEWED',
        category: 'document',
        status: 'success',
        details: {
          documentId: doc._id?.toString() || doc.id,
          title: doc.title,
          department: doc.department?.name || doc.department?.toString(),
          visibility: doc.visibility,
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (auditErr) {
      logger.warn(`Failed to log preview audit: ${auditErr.message}`);
    }

    const safeName = (doc.originalFilename || `${doc.title}.pdf`).replace(/[^a-zA-Z0-9.-]/g, '_');
    res.setHeader('Content-Type', doc.mimeType || 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);

    return res.sendFile(path.resolve(filePath));
  } catch (error) {
    next(error);
  }
}

/**
 * Securely downloads document. Validates permissions and logs download audit event.
 */
export async function downloadDocument(req, res, next) {
  try {
    const { id } = req.params;
    let doc = await DocumentAccessService.findDocumentById(id);

    if (!doc) {
      const legacyDoc = DocumentService.getById(id);
      if (legacyDoc) doc = legacyDoc;
    }

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    DocumentAccessService.authorizeDocumentAccess(req.user, doc, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    const filePath = doc.filePath || doc.filepath;
    if (!filePath || !fs.existsSync(filePath)) {
      throw ApiError.notFound('The underlying document file is missing or unavailable on server.');
    }

    // Log download to audit log
    try {
      await AuditService.log({
        userId: req.user._id,
        userEmail: req.user.email,
        userRole: req.user.role,
        action: 'DOCUMENT_DOWNLOADED',
        category: 'document',
        status: 'success',
        details: {
          documentId: doc._id?.toString() || doc.id,
          title: doc.title,
          department: doc.department?.name || doc.department?.toString(),
          visibility: doc.visibility,
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (auditErr) {
      logger.warn(`Failed to log download audit: ${auditErr.message}`);
    }

    const downloadFilename = doc.originalFilename || `${doc.title}.pdf`;
    return res.download(path.resolve(filePath), downloadFilename);
  } catch (error) {
    next(error);
  }
}

/**
 * Retrieves extracted text of a document with permission authorization.
 */
export async function getDocumentText(req, res, next) {
  try {
    const { id } = req.params;
    let doc = await DocumentAccessService.findDocumentById(id);

    if (!doc) {
      const legacyDoc = DocumentService.getById(id);
      if (legacyDoc) doc = legacyDoc;
    }

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    DocumentAccessService.authorizeDocumentAccess(req.user, doc, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    // Check extracted JSON file
    if (doc.extractedTextPath && fs.existsSync(doc.extractedTextPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(doc.extractedTextPath, 'utf-8'));
        return res.status(200).json({
          success: true,
          documentId: doc._id?.toString() || doc.id,
          title: doc.title,
          course: doc.course,
          pageCount: doc.pages,
          wordCount: doc.wordCount,
          extractedText: data.text || '',
          pages: data.pages || [],
          preparedChunks: data.preparedChunks || [],
        });
      } catch (err) {
        logger.warn(`Failed reading extracted text file: ${err.message}`);
      }
    }

    // Fallback to text preview
    return res.status(200).json({
      success: true,
      documentId: doc._id?.toString() || doc.id,
      title: doc.title,
      course: doc.course,
      pageCount: doc.pages,
      wordCount: doc.wordCount,
      extractedText: doc.extractedTextPreview || '',
      pages: [],
      preparedChunks: [],
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Uploads a document with automatic role & department derivation.
 * Only Staff and Admin may upload.
 */
export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) {
      throw ApiError.badRequest('No PDF document file provided for upload.');
    }

    if (req.user.role === 'staff') {
      const document = await StaffService.uploadDepartmentDocument({
        staffUser: req.user,
        file: req.file,
        body: req.body,
        clientIp: req.ip,
        userAgent: req.get('user-agent'),
      });

      return res.status(201).json({
        success: true,
        message: 'Department document uploaded and indexed successfully.',
        document: DocumentAccessService.sanitizeDocument(document),
      });
    }

    if (req.user.role === 'admin') {
      // Admin can assign any department or default to first active department
      let deptId = req.body.department;
      if (!deptId) {
        const defaultDept = await Department.findOne({ isActive: true });
        deptId = defaultDept ? defaultDept._id : null;
      }

      const adminUserWithDept = {
        ...req.user.toObject ? req.user.toObject() : req.user,
        department: deptId,
      };

      const document = await StaffService.uploadDepartmentDocument({
        staffUser: adminUserWithDept,
        file: req.file,
        body: req.body,
        clientIp: req.ip,
        userAgent: req.get('user-agent'),
      });

      return res.status(201).json({
        success: true,
        message: 'Document uploaded and indexed successfully by administrator.',
        document: DocumentAccessService.sanitizeDocument(document),
      });
    }

    throw ApiError.forbidden('Only Staff members and Administrators are authorized to upload documents.');
  } catch (error) {
    next(error);
  }
}

/**
 * Soft deletes a document subject to role permissions and retention policy.
 */
export async function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;
    const doc = await DocumentAccessService.findDocumentById(id);

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    if (doc.isDeleted) {
      throw ApiError.badRequest('Document is already deleted or archived.');
    }

    // Role check: Staff can only delete their own department's documents
    if (req.user.role === 'staff') {
      const docDeptId = doc.department?._id ? doc.department._id.toString() : doc.department?.toString();
      const userDeptId = req.user.department?._id ? req.user.department._id.toString() : req.user.department?.toString();

      if (!docDeptId || !userDeptId || docDeptId !== userDeptId) {
        throw ApiError.forbidden('You can only delete documents belonging to your assigned department.');
      }
    } else if (req.user.role !== 'admin') {
      throw ApiError.forbidden('Unauthorized to delete documents.');
    }

    // Soft delete
    await Document.findByIdAndUpdate(doc._id, {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.user._id,
      },
    });

    // Remove from vector store
    VectorStoreService.deleteVectorsByDocumentId(doc._id.toString());
    if (doc.legacyId) {
      VectorStoreService.deleteVectorsByDocumentId(doc.legacyId);
    }

    // Audit log
    await AuditService.log({
      userId: req.user._id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: 'DOCUMENT_DELETED',
      category: 'document',
      status: 'success',
      details: {
        documentId: doc._id.toString(),
        title: doc.title,
        department: doc.department?.name || doc.department?.toString(),
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.status(200).json({
      success: true,
      message: 'Document soft-deleted and removed from active vector index.',
      deletedId: doc._id.toString(),
    });
  } catch (error) {
    next(error);
  }
}

export default {
  getAllDocuments,
  getDocumentById,
  previewDocument,
  downloadDocument,
  getDocumentText,
  uploadDocument,
  deleteDocument,
};
