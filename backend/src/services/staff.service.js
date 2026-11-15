import fs from 'fs';
import path from 'path';
import config from '../config/env.js';
import { Document } from '../models/document.model.js';
import { Department } from '../models/department.model.js';
import { User } from '../models/user.model.js';
import { PdfService } from './pdf.service.js';
import { RagService } from './rag.service.js';
import { VectorStoreService } from './vectorStore.service.js';
import { AuditService } from './audit.service.js';
import { DocumentAccessService } from './documentAccess.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

const DOCUMENTS_DIR = path.join(config.uploadDir, 'documents');
const EXTRACTED_DIR = path.join(config.uploadDir, 'extracted');

for (const dir of [config.uploadDir, DOCUMENTS_DIR, EXTRACTED_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export class StaffService {
  /**
   * Retrieves profile of authenticated staff member.
   * @param {string} userId
   * @returns {Promise<object>}
   */
  static async getProfile(userId) {
    const staff = await User.findById(userId)
      .populate('department', 'name code description isActive contactEmail contactPhone location')
      .lean();

    if (!staff) {
      throw ApiError.notFound('Staff account not found.');
    }

    delete staff.passwordHash;
    return staff;
  }

  /**
   * Updates allowed profile fields for a staff member.
   * Role and department cannot be altered by staff.
   *
   * @param {string} userId
   * @param {object} updateData
   * @returns {Promise<object>}
   */
  static async updateProfile(userId, updateData = {}) {
    // Prevent staff from altering security attributes
    const forbiddenFields = [
      'role',
      'department',
      'isApproved',
      'isEmailVerified',
      'accountStatus',
      'verificationType',
      'passwordHash',
      'tokenVersion',
      'approvedBy',
      'approvedAt',
    ];

    for (const field of forbiddenFields) {
      if (updateData[field] !== undefined) {
        throw ApiError.forbidden(`Staff members are not permitted to modify their own "${field}".`);
      }
    }

    const updates = {};
    if (updateData.name && updateData.name.trim()) {
      updates.name = updateData.name.trim();
    }
    if (updateData.staffProfile) {
      if (updateData.staffProfile.designation) {
        updates['staffProfile.designation'] = updateData.staffProfile.designation.trim();
      }
      if (updateData.staffProfile.employeeId) {
        updates['staffProfile.employeeId'] = updateData.staffProfile.employeeId.trim();
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate('department', 'name code description isActive')
      .lean();

    delete updatedUser.passwordHash;
    return updatedUser;
  }

  /**
   * Retrieves assigned department information and statistics.
   * @param {string} departmentId
   * @returns {Promise<object>}
   */
  static async getDepartmentDetails(departmentId) {
    if (!departmentId) {
      throw ApiError.badRequest('Department identifier is required.');
    }

    const department = await Department.findById(departmentId).lean();
    if (!department) {
      throw ApiError.notFound('Assigned department was not found.');
    }

    const documentCount = await Document.countDocuments({
      department: departmentId,
      isDeleted: false,
    });

    const staffCount = await User.countDocuments({
      department: departmentId,
      role: 'staff',
      accountStatus: 'active',
    });

    return {
      department,
      stats: {
        activeStaffCount: staffCount,
        totalDocumentsCount: documentCount,
      },
    };
  }

  /**
   * Returns dashboard summary data for a staff member.
   * @param {object} staffUser
   * @returns {Promise<object>}
   */
  static async getDashboard(staffUser) {
    const deptId = staffUser.department?._id || staffUser.department;
    if (!deptId) {
      throw ApiError.badRequest('Staff member is not assigned to any department.');
    }

    const department = await Department.findById(deptId).lean();

    const [totalDocs, studentDocs, internalDocs, recentDocs] = await Promise.all([
      Document.countDocuments({ department: deptId, isDeleted: false }),
      Document.countDocuments({ department: deptId, visibility: { $in: ['student', 'public'] }, isDeleted: false }),
      Document.countDocuments({ department: deptId, visibility: { $in: ['staff', 'department'] }, isDeleted: false }),
      Document.find({ department: deptId, isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('uploadedBy', 'name email')
        .lean(),
    ]);

    return {
      staff: {
        _id: staffUser._id,
        name: staffUser.name,
        email: staffUser.email,
        designation: staffUser.staffProfile?.designation || 'Department Staff',
      },
      department,
      metrics: {
        totalDocuments: totalDocs,
        studentFacingDocuments: studentDocs,
        internalDepartmentDocuments: internalDocs,
      },
      recentDocuments: recentDocs,
    };
  }

  /**
   * Retrieves documents for the staff member's department with filters.
   *
   * @param {string} departmentId
   * @param {{ search?: string, category?: string, visibility?: string, page?: number, limit?: number }} filters
   * @returns {Promise<object>}
   */
  static async getDepartmentDocuments(departmentId, { search, category, visibility, page = 1, limit = 20 } = {}) {
    if (!departmentId) {
      throw ApiError.badRequest('Department identifier is required.');
    }

    const query = {
      department: departmentId,
      isDeleted: false,
    };

    if (category && category.trim()) {
      query.category = category.trim();
    }

    if (visibility && visibility.trim()) {
      query.visibility = visibility.trim();
    }

    if (search && search.trim()) {
      query.title = { $regex: search.trim(), $options: 'i' };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [total, documents] = await Promise.all([
      Document.countDocuments(query),
      Document.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('uploadedBy', 'name email')
        .populate('department', 'name code')
        .lean(),
    ]);

    return {
      documents: documents.map((d) => DocumentAccessService.sanitizeDocument(d)),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  /**
   * Uploads and indexes a PDF document for the staff member's department.
   * Strictly derives department from staff user.
   *
   * @param {object} params
   * @param {object} params.staffUser - Authenticated staff user object
   * @param {object} params.file - Multer file object
   * @param {object} params.body - Request body
   * @param {string} params.clientIp
   * @param {string} params.userAgent
   * @returns {Promise<object>}
   */
  static async uploadDepartmentDocument({ staffUser, file, body = {}, clientIp = '', userAgent = '' }) {
    if (!file) {
      throw ApiError.badRequest('No PDF document file provided for upload.');
    }

    // MANDATORY SECURITY RULE: Always derive department from authenticated staff account
    const departmentId = staffUser.department?._id || staffUser.department;
    if (!departmentId) {
      throw ApiError.badRequest('Your staff account is not assigned to a valid department.');
    }

    // Validate active department exists
    const dept = await Department.findById(departmentId);
    if (!dept || !dept.isActive) {
      throw ApiError.badRequest('Assigned department does not exist or is inactive.');
    }

    // Validate PDF MIME and extension
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfExt) {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      throw ApiError.badRequest('Invalid file type. Only PDF documents (.pdf) are permitted.');
    }

    // Determine visibility: allowed values for staff are student, staff, department
    let visibility = (body.visibility && body.visibility.trim().toLowerCase()) || 'student';
    const allowedVisibilities = ['student', 'staff', 'department'];
    if (!allowedVisibilities.includes(visibility)) {
      if (visibility === 'admin') {
        throw ApiError.forbidden('Staff members cannot create admin-only documents.');
      }
      visibility = 'student';
    }

    const uniqueId = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const safeOriginalName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storedFilename = `${uniqueId}-${safeOriginalName}`;
    const destinationPath = path.join(DOCUMENTS_DIR, storedFilename);

    // Move file from multer temp path to organized destination
    if (file.path && file.path !== destinationPath) {
      fs.renameSync(file.path, destinationPath);
    }

    // Extract text using PdfService
    logger.info(`Extracting text from PDF for department [${dept.code}]: ${destinationPath}`);
    const parseResult = await PdfService.extractPdfText(destinationPath);

    const docTitle = (body.title && body.title.trim()) || file.originalname.replace(/\.pdf$/i, '');
    const docCategory = (body.category && body.category.trim()) || 'Notice';
    const docCourse = (body.course && body.course.trim()) || 'GENERAL';
    const formattedSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

    // Save extracted text JSON for RAG caching
    const extractedData = {
      documentId: uniqueId,
      title: docTitle,
      text: parseResult.text,
      pages: parseResult.pages,
      preparedChunks: parseResult.preparedChunks,
      extractedAt: new Date().toISOString(),
    };
    const extractedPath = path.join(EXTRACTED_DIR, `${uniqueId}-extracted.json`);
    fs.writeFileSync(extractedPath, JSON.stringify(extractedData, null, 2), 'utf-8');

    // Create MongoDB Document
    const document = await Document.create({
      title: docTitle,
      originalFilename: file.originalname,
      storedFilename,
      filePath: destinationPath,
      extractedTextPath: extractedPath,
      extractedTextPreview: parseResult.text.substring(0, 320) + (parseResult.text.length > 320 ? '...' : ''),
      fileSize: file.size,
      sizeFormatted: formattedSize,
      pages: parseResult.pageCount,
      wordCount: parseResult.wordCount,
      mimeType: file.mimetype || 'application/pdf',
      category: docCategory,
      course: docCourse,
      department: departmentId,
      uploadedBy: staffUser._id,
      visibility,
      status: 'ready',
      chunkCount: parseResult.preparedChunks.length,
      vectorIndexed: true,
      isDeleted: false,
      tags: Array.isArray(body.tags) ? body.tags : (body.tags ? body.tags.split(',').map((t) => t.trim()) : []),
      legacyId: uniqueId,
    });

    // Index into Vector Store for RAG with department tag
    try {
      await RagService.indexDocument({
        id: document._id.toString(),
        title: document.title,
        course: document.course,
        category: document.category,
        originalFilename: document.originalFilename,
        filename: storedFilename,
        extractedText: parseResult.text,
        preparedChunks: parseResult.preparedChunks,
        department: departmentId.toString(),
        visibility: document.visibility,
      });
    } catch (embErr) {
      logger.warn(`Could not immediately index document for RAG: ${embErr.message}`);
    }

    // Audit log
    await AuditService.log({
      userId: staffUser._id,
      userEmail: staffUser.email,
      userRole: staffUser.role,
      action: 'DOCUMENT_UPLOADED',
      category: 'document',
      status: 'success',
      details: {
        documentId: document._id.toString(),
        title: document.title,
        departmentId: departmentId.toString(),
        departmentName: dept.name,
        visibility: document.visibility,
        fileSize: file.size,
        pageCount: parseResult.pageCount,
      },
      ipAddress: clientIp,
      userAgent,
    });

    logger.info(`Staff [${staffUser.email}] uploaded document "${docTitle}" for department [${dept.name}].`);
    await document.populate('department', 'name code');
    return DocumentAccessService.sanitizeDocument(document);
  }

  /**
   * Retrieves single document ensuring staff department ownership.
   *
   * @param {string} documentId
   * @param {object} staffUser
   * @returns {Promise<object>}
   */
  static async getDocumentById(documentId, staffUser) {
    const doc = await Document.findOne({ _id: documentId, isDeleted: false })
      .populate('department', 'name code description')
      .populate('uploadedBy', 'name email');

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${documentId}" was not found.`);
    }

    const staffDeptId = staffUser.department?._id?.toString() || staffUser.department?.toString();
    const docDeptId = doc.department?._id?.toString() || doc.department?.toString();

    if (docDeptId !== staffDeptId) {
      logger.warn(`Staff [${staffUser.email}] attempted to access cross-department document [${doc._id}].`);
      throw ApiError.forbidden('Access forbidden. You do not have permission to view documents from another department.');
    }

    return DocumentAccessService.sanitizeDocument(doc);
  }

  /**
   * Updates document metadata ensuring staff department ownership.
   *
   * @param {string} documentId
   * @param {object} staffUser
   * @param {object} updateData
   * @param {string} clientIp
   * @param {string} userAgent
   * @returns {Promise<object>}
   */
  static async updateDocument(documentId, staffUser, updateData = {}, clientIp = '', userAgent = '') {
    const doc = await Document.findOne({ _id: documentId, isDeleted: false });

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${documentId}" was not found.`);
    }

    const staffDeptId = staffUser.department?._id?.toString() || staffUser.department?.toString();
    const docDeptId = doc.department?._id?.toString() || doc.department?.toString();

    if (docDeptId !== staffDeptId) {
      logger.warn(`Staff [${staffUser.email}] attempted to update cross-department document [${doc._id}].`);
      throw ApiError.forbidden('Access forbidden. You do not have permission to modify documents belonging to another department.');
    }

    // Permitted updates
    if (updateData.title && updateData.title.trim()) {
      doc.title = updateData.title.trim();
    }
    if (updateData.category && updateData.category.trim()) {
      doc.category = updateData.category.trim();
    }
    if (updateData.course && updateData.course.trim()) {
      doc.course = updateData.course.trim();
    }
    if (updateData.visibility && updateData.visibility.trim()) {
      const vis = updateData.visibility.trim().toLowerCase();
      if (!['student', 'staff', 'department'].includes(vis)) {
        throw ApiError.badRequest('Invalid visibility. Permitted options: "student", "staff", "department".');
      }
      doc.visibility = vis;
    }
    if (updateData.tags && Array.isArray(updateData.tags)) {
      doc.tags = updateData.tags.map((t) => t.trim()).filter(Boolean);
    }

    await doc.save();

    await AuditService.log({
      userId: staffUser._id,
      userEmail: staffUser.email,
      userRole: staffUser.role,
      action: 'DOCUMENT_UPDATED',
      category: 'document',
      status: 'success',
      details: {
        documentId: doc._id.toString(),
        title: doc.title,
        visibility: doc.visibility,
        category: doc.category,
      },
      ipAddress: clientIp,
      userAgent,
    });

    await doc.populate('department', 'name code');
    return DocumentAccessService.sanitizeDocument(doc);
  }

  /**
   * Deletes document according to soft-delete retention policy.
   *
   * @param {string} documentId
   * @param {object} staffUser
   * @param {string} clientIp
   * @param {string} userAgent
   * @returns {Promise<object>}
   */
  static async deleteDocument(documentId, staffUser, clientIp = '', userAgent = '') {
    const doc = await Document.findOne({ _id: documentId, isDeleted: false });

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${documentId}" was not found.`);
    }

    const staffDeptId = staffUser.department?._id?.toString() || staffUser.department?.toString();
    const docDeptId = doc.department?._id?.toString() || doc.department?.toString();

    if (docDeptId !== staffDeptId) {
      logger.warn(`Staff [${staffUser.email}] attempted to delete cross-department document [${doc._id}].`);
      throw ApiError.forbidden('Access forbidden. You do not have permission to delete documents belonging to another department.');
    }

    // Soft delete retention policy
    doc.isDeleted = true;
    doc.deletedAt = new Date();
    doc.deletedBy = staffUser._id;
    await doc.save();

    // Remove from active vector store chunks so it won't be retrieved by RAG
    VectorStoreService.deleteVectorsByDocumentId(doc._id.toString());
    if (doc.legacyId) {
      VectorStoreService.deleteVectorsByDocumentId(doc.legacyId);
    }

    await AuditService.log({
      userId: staffUser._id,
      userEmail: staffUser.email,
      userRole: staffUser.role,
      action: 'DOCUMENT_DELETED',
      category: 'document',
      status: 'success',
      details: {
        documentId: doc._id.toString(),
        title: doc.title,
        departmentId: doc.department.toString(),
        deletedAt: doc.deletedAt,
      },
      ipAddress: clientIp,
      userAgent,
    });

    logger.info(`Staff [${staffUser.email}] soft-deleted document "${doc.title}" [${doc._id}] under retention policy.`);
    return {
      success: true,
      message: `Document "${doc.title}" has been deleted in accordance with the retention policy.`,
      deletedId: doc._id.toString(),
    };
  }
}

export default StaffService;
