import { User } from '../models/user.model.js';
import { Document } from '../models/document.model.js';
import { Department } from '../models/department.model.js';
import { RagService } from './rag.service.js';
import { DocumentAccessService } from './documentAccess.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export class StudentService {
  /**
   * Retrieves profile of authenticated student.
   * @param {string} userId
   * @returns {Promise<object>}
   */
  static async getProfile(userId) {
    const student = await User.findById(userId)
      .populate('department', 'name code description isActive')
      .lean();

    if (!student) {
      throw ApiError.notFound('Student account not found.');
    }

    delete student.passwordHash;
    return student;
  }

  /**
   * Updates permitted profile fields for a student.
   * Role, PRN, verification, and approval statuses are immutable by the student.
   *
   * @param {string} userId
   * @param {object} updateData
   * @returns {Promise<object>}
   */
  static async updateProfile(userId, updateData = {}) {
    const forbiddenFields = [
      'role',
      'prn',
      'academicBranch',
      'department',
      'isApproved',
      'isEmailVerified',
      'accountStatus',
      'verificationType',
      'passwordHash',
      'tokenVersion',
      'approvedBy',
      'approvedAt',
      'rejectionReason',
    ];

    for (const field of forbiddenFields) {
      if (updateData[field] !== undefined) {
        throw ApiError.forbidden(`Students are not permitted to modify their own "${field}".`);
      }
    }

    const updates = {};
    if (updateData.name && updateData.name.trim()) {
      updates.name = updateData.name.trim();
    }
    if (updateData.studentProfile) {
      if (updateData.studentProfile.rollNumber) {
        updates['studentProfile.rollNumber'] = updateData.studentProfile.rollNumber.trim();
      }
      if (updateData.studentProfile.academicYear) {
        updates['studentProfile.academicYear'] = updateData.studentProfile.academicYear;
      }
      if (updateData.studentProfile.division) {
        updates['studentProfile.division'] = updateData.studentProfile.division.trim();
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
   * Returns dashboard overview for student.
   *
   * @param {object} studentUser
   * @returns {Promise<object>}
   */
  static async getDashboard(studentUser) {
    const [departments, recentNotices, totalAvailableDocs] = await Promise.all([
      Department.find({ isActive: true }).select('name code description contactEmail location').lean(),
      Document.find({
        visibility: { $in: ['student', 'public'] },
        isDeleted: false,
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('department', 'name code')
        .select('title category course department createdAt sizeFormatted pages')
        .lean(),
      Document.countDocuments({
        visibility: { $in: ['student', 'public'] },
        isDeleted: false,
      }),
    ]);

    return {
      student: {
        _id: studentUser._id,
        name: studentUser.name,
        fullName: studentUser.name,
        email: studentUser.email,
        academicBranch: studentUser.academicBranch || studentUser.studentProfile?.academicBranch || 'General',
        prn: studentUser.studentProfile?.prn || 'Pending',
        rollNumber: studentUser.studentProfile?.rollNumber || '',
        academicYear: studentUser.studentProfile?.academicYear || 'N/A',
        division: studentUser.studentProfile?.division || '',
        verificationType: studentUser.verificationType,
      },
      departments,
      recentNotices,
      stats: {
        totalAvailableDocuments: totalAvailableDocs,
        activeDepartmentsCount: departments.length,
      },
      quickServices: [
        { name: 'Scholarship', query: 'What scholarships and fee concessions are available?' },
        { name: 'Exam & Academic', query: 'When are end-semester exams and what is the schedule?' },
        { name: 'Bus Transport', query: 'What are the college bus routes and pass procedures?' },
        { name: 'Placement', query: 'What are the placement drive criteria and schedules?' },
        { name: 'Library', query: 'What are library book issue limits and timings?' },
        { name: 'Sports', query: 'What sports facilities and tournament entries are open?' },
      ],
    };
  }

  /**
   * Retrieves student-accessible documents (strictly visibility: 'student' or 'public').
   * Documents with visibility 'department', 'staff', or 'admin' are excluded.
   *
   * @param {{ search?: string, department?: string, category?: string, page?: number, limit?: number }} filters
   * @returns {Promise<object>}
   */
  static async getDocuments({ search, department, category, page = 1, limit = 20 } = {}) {
    const query = {
      visibility: { $in: ['student', 'public'] },
      isDeleted: false,
    };

    if (department && department.trim()) {
      query.department = department.trim();
    }

    if (category && category.trim()) {
      query.category = category.trim();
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
        .populate('department', 'name code')
        .populate('uploadedBy', 'name')
        .select('title category course department originalFilename sizeFormatted pages wordCount createdAt visibility')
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
   * Retrieves a single student-accessible document.
   * Throws 403 Forbidden if document is restricted to staff/department/admin.
   *
   * @param {string} documentId
   * @returns {Promise<object>}
   */
  static async getDocumentById(documentId) {
    const doc = await Document.findOne({ _id: documentId, isDeleted: false })
      .populate('department', 'name code description contactEmail')
      .populate('uploadedBy', 'name');

    if (!doc) {
      throw ApiError.notFound(`Document with ID "${documentId}" was not found.`);
    }

    // MANDATORY SECURITY RULE: Verify student visibility
    if (!['student', 'public'].includes(doc.visibility)) {
      logger.warn(`Student attempted unauthorized access to restricted document [${doc._id}] with visibility "${doc.visibility}".`);
      throw ApiError.forbidden('Access forbidden. This document is internal and restricted from student viewing.');
    }

    return DocumentAccessService.sanitizeDocument(doc);
  }

  /**
   * Retrieves list of all active college departments.
   * @returns {Promise<Array<object>>}
   */
  static async getDepartments() {
    return Department.find({ isActive: true })
      .select('name code description contactEmail contactPhone location')
      .lean();
  }

  /**
   * Executes AI query for authenticated student.
   *
   * @param {object} studentUser
   * @param {{ question: string, departmentId?: string, topK?: number, comprehensive?: boolean }} params
   * @returns {Promise<object>}
   */
  static async queryAi(studentUser, { question, departmentId, topK = 3, comprehensive = false }) {
    if (!question || !question.trim()) {
      throw ApiError.badRequest('Question cannot be empty.');
    }

    logger.info(`Student [${studentUser.email}] executing RAG AI query: "${question.substring(0, 80)}"`);

    const result = await RagService.queryRag({
      question: question.trim(),
      user: studentUser,
      topK,
      comprehensive,
    });

    return result;
  }
}

export default StudentService;
