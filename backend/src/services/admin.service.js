import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { EmailService } from './email.service.js';
import { AuditService } from './audit.service.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export class AdminService {
  // ==========================================
  // STUDENT MANAGEMENT
  // ==========================================

  /**
   * Retrieves a paginated and filterable list of registered students.
   */
  static async listStudents({
    page = 1,
    limit = 20,
    search = '',
    academicBranch = '',
    departmentId = '',
    isApproved,
    approvalStatus,
    isEmailVerified,
    accountStatus,
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const query = { role: 'student' };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: regex },
        { email: regex },
        { academicBranch: regex },
        { 'studentProfile.academicBranch': regex },
        { 'studentProfile.rollNumber': regex },
        { 'studentProfile.prn': regex },
      ];
    }

    if (academicBranch && academicBranch.trim()) {
      query.$or = [
        { academicBranch: new RegExp(academicBranch.trim(), 'i') },
        { 'studentProfile.academicBranch': new RegExp(academicBranch.trim(), 'i') },
      ];
    }

    if (departmentId) {
      query.department = departmentId;
    }

    // Support approvalStatus filter ('pending' | 'approved' | 'rejected')
    if (approvalStatus) {
      if (approvalStatus === 'pending') {
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { approvalStatus: 'pending' },
            { isApproved: false, accountStatus: { $nin: ['rejected'] } },
          ],
        });
      } else if (approvalStatus === 'approved') {
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { approvalStatus: 'approved' },
            { isApproved: true, accountStatus: { $in: ['active', 'approved'] } },
          ],
        });
      } else if (approvalStatus === 'rejected') {
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { approvalStatus: 'rejected' },
            { accountStatus: 'rejected' },
          ],
        });
      }
    }

    if (isApproved !== undefined && isApproved !== '') {
      query.isApproved = isApproved === 'true' || isApproved === true;
    }

    if (isEmailVerified !== undefined && isEmailVerified !== '') {
      query.isEmailVerified = isEmailVerified === 'true' || isEmailVerified === true;
    }

    if (accountStatus) {
      query.accountStatus = accountStatus;
    }

    const [rawStudents, total] = await Promise.all([
      User.find(query)
        .populate('department', 'name code location')
        .populate('approvedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      User.countDocuments(query),
    ]);

    // Ensure approvalStatus is explicitly populated on every student object
    const students = rawStudents.map((s) => ({
      ...s,
      approvalStatus:
        s.approvalStatus ||
        (s.accountStatus === 'rejected'
          ? 'rejected'
          : s.isApproved
          ? 'approved'
          : 'pending'),
    }));

    return {
      students,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  /**
   * Retrieves specifically pending student registrations for the Admin approval queue.
   */
  static async listPendingStudents({ page = 1, limit = 20, search = '' } = {}) {
    return this.listStudents({
      page,
      limit,
      search,
      approvalStatus: 'pending',
    });
  }

  /**
   * Fetches single student details by ID.
   */
  static async getStudentById(studentId) {
    const student = await User.findOne({ _id: studentId, role: 'student' })
      .populate('department', 'name code description location')
      .populate('approvedBy', 'name email')
      .lean();

    if (!student) {
      throw ApiError.notFound('Student account not found.');
    }

    return student;
  }

  /**
   * Approves a student registration.
   * Enforces: Email MUST be verified; verificationType is set to 'manual_verified'.
   */
  static async approveStudent({ studentId, adminUser, ipAddress = '', userAgent = '' }) {
    const student = await User.findOne({ _id: studentId, role: 'student' })
      .populate('department', 'name code');

    if (!student) {
      throw ApiError.notFound('Student account not found.');
    }

    if (!student.isEmailVerified) {
      throw ApiError.badRequest('Cannot approve student registration before their email address has been verified via OTP.');
    }

    if (student.isApproved && student.accountStatus === 'active') {
      return {
        message: 'Student account is already approved and active.',
        student,
      };
    }

    student.isApproved = true;
    student.approvalStatus = 'approved';
    student.accountStatus = 'active';
    student.verificationType = 'manual_verified'; // Enforced temporary manual process
    student.approvedBy = adminUser._id;
    student.approvedAt = new Date();
    student.rejectionReason = null;
    await student.save();

    // Send approval confirmation email via Brevo SMTP
    if (EmailService.getConfigStatus().isReady) {
      try {
        await EmailService.sendEmail({
          to: student.email,
          subject: 'StudentOS: Your Registration Has Been Approved!',
          text: `Hello ${student.name},\n\nYour StudentOS registration has been reviewed and approved by the college administrator.\nYou can now log in to your account to view official notices and use the AI Assistant.\n\nBest regards,\nStudentOS Administration`,
          html: `
            <div style="font-family: sans-serif; max-width: 520px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #4f46e5; margin: 0 0 12px 0;">StudentOS</h2>
              <p style="color: #334155;">Hello <strong>${student.name}</strong>,</p>
              <p style="color: #475569;">Good news! Your registration has been <strong>approved</strong> by the college administration.</p>
              <p style="color: #475569;">You now have full access to your department notices, academic resources, and the AI assistant.</p>
              <div style="margin: 20px 0;">
                <span style="background: #10b981; color: white; padding: 8px 16px; border-radius: 6px; font-weight: 600;">Status: Approved (Manual Verified)</span>
              </div>
            </div>
          `,
        });
      } catch (err) {
        logger.error(`Could not send student approval email to ${student.email}: ${err.message}`);
      }
    }

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STUDENT_APPROVED',
      category: 'approval',
      status: 'success',
      details: {
        targetStudentId: student._id,
        studentEmail: student.email,
        verificationType: student.verificationType,
      },
      ipAddress,
      userAgent,
    });

    logger.info(`Admin "${adminUser.email}" approved student "${student.email}" [Verification: ${student.verificationType}].`);

    return {
      message: 'Student registration approved successfully.',
      student,
    };
  }

  /**
   * Rejects a student registration.
   */
  static async rejectStudent({ studentId, reason = '', adminUser, ipAddress = '', userAgent = '' }) {
    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      throw ApiError.notFound('Student account not found.');
    }

    const rejectionReason = reason.trim() || 'Registration information could not be verified by administration.';

    student.isApproved = false;
    student.approvalStatus = 'rejected';
    student.accountStatus = 'rejected';
    student.rejectionReason = rejectionReason;
    student.tokenVersion = (student.tokenVersion || 0) + 1; // Terminate active sessions
    await student.save();

    // Send rejection email via Brevo SMTP
    if (EmailService.getConfigStatus().isReady) {
      try {
        await EmailService.sendEmail({
          to: student.email,
          subject: 'StudentOS: Registration Status Update',
          text: `Hello ${student.name},\n\nYour StudentOS registration was not approved.\nReason: ${rejectionReason}\n\nIf you believe this is in error, please contact the college administration office.\n\nBest regards,\nStudentOS Administration`,
          html: `
            <div style="font-family: sans-serif; max-width: 520px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #dc2626; margin: 0 0 12px 0;">StudentOS</h2>
              <p style="color: #334155;">Hello <strong>${student.name}</strong>,</p>
              <p style="color: #475569;">Your registration was reviewed and could not be approved at this time.</p>
              <p style="color: #dc2626; font-weight: 600;">Reason: ${rejectionReason}</p>
              <p style="color: #64748b; font-size: 13px;">Please contact the administrative office if you have any questions.</p>
            </div>
          `,
        });
      } catch (err) {
        logger.error(`Could not send student rejection email to ${student.email}: ${err.message}`);
      }
    }

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STUDENT_REJECTED',
      category: 'approval',
      status: 'success',
      details: {
        targetStudentId: student._id,
        studentEmail: student.email,
        reason: rejectionReason,
      },
      ipAddress,
      userAgent,
    });

    logger.info(`Admin "${adminUser.email}" rejected student "${student.email}". Reason: ${rejectionReason}`);

    return {
      message: 'Student registration rejected.',
      student,
    };
  }

  /**
   * Activates or deactivates student account.
   */
  static async updateStudentStatus({ studentId, status, adminUser, ipAddress = '', userAgent = '' }) {
    if (!['active', 'suspended'].includes(status)) {
      throw ApiError.badRequest('Invalid status. Permitted values are "active" or "suspended".');
    }

    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      throw ApiError.notFound('Student account not found.');
    }

    student.accountStatus = status;
    if (status === 'suspended') {
      student.tokenVersion = (student.tokenVersion || 0) + 1; // Instant session termination
    }
    await student.save();

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STUDENT_STATUS_UPDATED',
      category: 'approval',
      status: 'success',
      details: {
        targetStudentId: student._id,
        studentEmail: student.email,
        newStatus: status,
      },
      ipAddress,
      userAgent,
    });

    return {
      message: `Student account status updated to "${status}".`,
      student,
    };
  }

  // ==========================================
  // STAFF MANAGEMENT
  // ==========================================

  /**
   * Creates a pre-approved Department Staff account assigned to one department.
   */
  static async createStaff({
    name,
    email,
    departmentId,
    designation = 'Department Staff',
    employeeId = '',
    initialPassword,
    password,
    adminUser,
    ipAddress = '',
    userAgent = '',
  }) {
    const rawPassword = initialPassword || password;
    if (!name || !name.trim()) throw ApiError.badRequest('Staff full name is required.');
    if (!email || !email.trim()) throw ApiError.badRequest('Staff email is required.');
    if (!departmentId) throw ApiError.badRequest('Department assignment is required for staff accounts.');
    if (!rawPassword || rawPassword.length < 8) {
      throw ApiError.badRequest('Initial password must be at least 8 characters long.');
    }

    const cleanEmail = email.toLowerCase().trim();

    // Check department existence and active status
    const department = await Department.findOne({ _id: departmentId, isActive: true });
    if (!department) {
      throw ApiError.badRequest('Selected department does not exist or is currently inactive.');
    }

    // Check duplicate email
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      throw ApiError.conflict('An account with this email address already exists.');
    }

    // Hash initial password using bcrypt
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(rawPassword, salt);

    // Create Staff: pre-verified and pre-approved by Admin
    const staff = await User.create({
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      role: 'staff',
      department: department._id,
      staffProfile: {
        designation: designation.trim() || 'Department Staff',
        employeeId: employeeId.trim(),
      },
      isEmailVerified: true,
      isApproved: true,
      approvalStatus: 'approved',
      accountStatus: 'active',
      approvedBy: adminUser._id,
      approvedAt: new Date(),
      tokenVersion: 0,
    });

    // Send invitation email via Brevo SMTP (never sends password in plain text, invites them to login)
    if (EmailService.getConfigStatus().isReady) {
      try {
        await EmailService.sendEmail({
          to: cleanEmail,
          subject: 'StudentOS: Your Staff Account Has Been Created',
          text: `Hello ${staff.name},\n\nA department staff account has been created for you on StudentOS.\nDepartment: ${department.name}\nDesignation: ${staff.staffProfile.designation}\n\nPlease contact your system administrator for your initial login credentials, or use the Forgot Password feature to set your password.\n\nBest regards,\nStudentOS Administration`,
          html: `
            <div style="font-family: sans-serif; max-width: 520px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #4f46e5; margin: 0 0 12px 0;">StudentOS Staff Portal</h2>
              <p style="color: #334155;">Hello <strong>${staff.name}</strong>,</p>
              <p style="color: #475569;">A Department Staff account has been created for you on StudentOS.</p>
              <p style="color: #475569;"><strong>Department:</strong> ${department.name}</p>
              <p style="color: #475569;"><strong>Designation:</strong> ${staff.staffProfile.designation}</p>
              <p style="color: #64748b; font-size: 13px;">Please log in with the initial password provided by your administrator or use the Forgot Password option on the login page.</p>
            </div>
          `,
        });
      } catch (err) {
        logger.error(`Could not send staff invitation email to ${cleanEmail}: ${err.message}`);
      }
    }

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STAFF_CREATED',
      category: 'approval',
      status: 'success',
      details: {
        staffId: staff._id,
        staffEmail: staff.email,
        department: department.name,
      },
      ipAddress,
      userAgent,
    });

    logger.info(`Admin "${adminUser.email}" created staff account "${staff.email}" for department "${department.name}".`);

    return {
      message: 'Staff account created successfully.',
      staff: {
        id: staff._id,
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        department: {
          id: department._id,
          name: department.name,
          code: department.code,
        },
        staffProfile: staff.staffProfile,
        accountStatus: staff.accountStatus,
        createdAt: staff.createdAt,
      },
    };
  }

  /**
   * Retrieves paginated staff list.
   */
  static async listStaff({ page = 1, limit = 20, search = '', departmentId = '' }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const query = { role: 'staff' };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: regex },
        { email: regex },
        { 'staffProfile.employeeId': regex },
        { 'staffProfile.designation': regex },
      ];
    }

    if (departmentId) {
      query.department = departmentId;
    }

    const [staffList, total] = await Promise.all([
      User.find(query)
        .populate('department', 'name code location')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      User.countDocuments(query),
    ]);

    return {
      staffList,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  /**
   * Updates staff details (Admin only). Staff cannot change their own department/role.
   */
  static async updateStaff({ staffId, name, departmentId, designation, employeeId, adminUser, ipAddress = '', userAgent = '' }) {
    const staff = await User.findOne({ _id: staffId, role: 'staff' });
    if (!staff) {
      throw ApiError.notFound('Staff account not found.');
    }

    if (name) staff.name = name.trim();

    if (departmentId) {
      const dept = await Department.findOne({ _id: departmentId, isActive: true });
      if (!dept) {
        throw ApiError.badRequest('Assigned department does not exist or is inactive.');
      }
      staff.department = dept._id;
    }

    if (designation !== undefined) staff.staffProfile.designation = designation.trim();
    if (employeeId !== undefined) staff.staffProfile.employeeId = employeeId.trim();

    await staff.save();

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STAFF_UPDATED',
      category: 'approval',
      status: 'success',
      details: { staffId: staff._id, staffEmail: staff.email },
      ipAddress,
      userAgent,
    });

    return {
      message: 'Staff details updated successfully.',
      staff,
    };
  }

  /**
   * Activates or deactivates staff account.
   */
  static async updateStaffStatus({ staffId, status, adminUser, ipAddress = '', userAgent = '' }) {
    if (!['active', 'suspended'].includes(status)) {
      throw ApiError.badRequest('Invalid status. Permitted values are "active" or "suspended".');
    }

    const staff = await User.findOne({ _id: staffId, role: 'staff' });
    if (!staff) {
      throw ApiError.notFound('Staff account not found.');
    }

    staff.accountStatus = status;
    if (status === 'suspended') {
      staff.tokenVersion = (staff.tokenVersion || 0) + 1; // Instant session termination
    }
    await staff.save();

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'STAFF_STATUS_UPDATED',
      category: 'approval',
      status: 'success',
      details: { staffId: staff._id, staffEmail: staff.email, newStatus: status },
      ipAddress,
      userAgent,
    });

    return {
      message: `Staff account status updated to "${status}".`,
      staff,
    };
  }

  // ==========================================
  // DEPARTMENT MANAGEMENT
  // ==========================================

  /**
   * Creates a new dynamic college department.
   */
  static async createDepartment({
    name,
    code,
    description = '',
    location = '',
    contactEmail = '',
    contactPhone = '',
    adminUser,
    ipAddress = '',
    userAgent = '',
  }) {
    if (!name || !name.trim()) throw ApiError.badRequest('Department name is required.');
    if (!code || !code.trim()) throw ApiError.badRequest('Department code is required.');

    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();

    // Check name and code uniqueness
    const existing = await Department.findOne({
      $or: [{ name: cleanName }, { code: cleanCode }],
    });

    if (existing) {
      throw ApiError.conflict(`A department with this name or code ("${cleanCode}") already exists.`);
    }

    const department = await Department.create({
      name: cleanName,
      code: cleanCode,
      description: description.trim(),
      location: location.trim(),
      contactEmail: contactEmail.trim().toLowerCase(),
      contactPhone: contactPhone.trim(),
      isActive: true,
      createdBy: adminUser._id,
    });

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'DEPARTMENT_CREATED',
      category: 'department',
      status: 'success',
      details: { departmentId: department._id, name: department.name, code: department.code },
      ipAddress,
      userAgent,
    });

    logger.info(`Admin "${adminUser.email}" created department "${department.name}" (${department.code}).`);

    return department;
  }

  /**
   * Updates an existing department.
   */
  static async updateDepartment({
    departmentId,
    name,
    description,
    location,
    contactEmail,
    contactPhone,
    adminUser,
    ipAddress = '',
    userAgent = '',
  }) {
    const department = await Department.findById(departmentId);
    if (!department) {
      throw ApiError.notFound('Department not found.');
    }

    if (name && name.trim()) {
      const cleanName = name.trim();
      if (cleanName !== department.name) {
        const dup = await Department.findOne({ name: cleanName, _id: { $ne: department._id } });
        if (dup) {
          throw ApiError.conflict(`Another department with name "${cleanName}" already exists.`);
        }
        department.name = cleanName;
      }
    }

    if (description !== undefined) department.description = description.trim();
    if (location !== undefined) department.location = location.trim();
    if (contactEmail !== undefined) department.contactEmail = contactEmail.trim().toLowerCase();
    if (contactPhone !== undefined) department.contactPhone = contactPhone.trim();

    await department.save();

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'DEPARTMENT_UPDATED',
      category: 'department',
      status: 'success',
      details: { departmentId: department._id, name: department.name },
      ipAddress,
      userAgent,
    });

    return department;
  }

  /**
   * Safely toggles department active status without deleting documents or accounts.
   */
  static async toggleDepartmentStatus({ departmentId, isActive, adminUser, ipAddress = '', userAgent = '' }) {
    const department = await Department.findById(departmentId);
    if (!department) {
      throw ApiError.notFound('Department not found.');
    }

    department.isActive = Boolean(isActive);
    await department.save();

    await AuditService.log({
      userId: adminUser._id,
      userEmail: adminUser.email,
      userRole: 'admin',
      action: 'DEPARTMENT_STATUS_UPDATED',
      category: 'department',
      status: 'success',
      details: {
        departmentId: department._id,
        name: department.name,
        code: department.code,
        isActive: department.isActive,
      },
      ipAddress,
      userAgent,
    });

    logger.info(`Department "${department.name}" status updated to isActive: ${department.isActive}. Existing documents & users preserved.`);

    return department;
  }

  // ==========================================
  // AUDIT LOGS
  // ==========================================

  /**
   * Retrieves paginated system audit logs with filters.
   */
  static async listAuditLogs({
    page = 1,
    limit = 50,
    category = '',
    action = '',
    status = '',
    userId = '',
    startDate = '',
    endDate = '',
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const query = {};

    if (category) query.category = category;
    if (action) query.action = action;
    if (status) query.status = status;
    if (userId) query.userId = userId;

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('userId', 'name email role')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }
}

export default AdminService;
