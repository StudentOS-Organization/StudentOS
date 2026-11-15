import { AdminService } from '../services/admin.service.js';

export class AdminController {
  // --- Students ---
  static async listPendingStudents(req, res, next) {
    try {
      const result = await AdminService.listPendingStudents(req.query);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async listStudents(req, res, next) {
    try {
      const result = await AdminService.listStudents(req.query);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async getStudent(req, res, next) {
    try {
      const student = await AdminService.getStudentById(req.params.id);
      return res.status(200).json({ success: true, data: { student } });
    } catch (err) {
      next(err);
    }
  }

  static async approveStudent(req, res, next) {
    try {
      const result = await AdminService.approveStudent({
        studentId: req.params.id,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: result.message, data: { student: result.student } });
    } catch (err) {
      next(err);
    }
  }

  static async rejectStudent(req, res, next) {
    try {
      const result = await AdminService.rejectStudent({
        studentId: req.params.id,
        reason: req.body.reason,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: result.message, data: { student: result.student } });
    } catch (err) {
      next(err);
    }
  }

  static async updateStudentStatus(req, res, next) {
    try {
      const result = await AdminService.updateStudentStatus({
        studentId: req.params.id,
        status: req.body.status,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: result.message, data: { student: result.student } });
    } catch (err) {
      next(err);
    }
  }

  // --- Staff ---
  static async createStaff(req, res, next) {
    try {
      const result = await AdminService.createStaff({
        ...req.body,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(201).json({ success: true, message: result.message, data: { staff: result.staff } });
    } catch (err) {
      next(err);
    }
  }

  static async listStaff(req, res, next) {
    try {
      const result = await AdminService.listStaff(req.query);
      return res.status(200).json({
        success: true,
        data: {
          staff: result.staffList,
          staffList: result.staffList,
          pagination: result.pagination,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateStaff(req, res, next) {
    try {
      const result = await AdminService.updateStaff({
        staffId: req.params.id,
        ...req.body,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: result.message, data: { staff: result.staff } });
    } catch (err) {
      next(err);
    }
  }

  static async updateStaffStatus(req, res, next) {
    try {
      const result = await AdminService.updateStaffStatus({
        staffId: req.params.id,
        status: req.body.status,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: result.message, data: { staff: result.staff } });
    } catch (err) {
      next(err);
    }
  }

  // --- Departments (Admin endpoints) ---
  static async createDepartment(req, res, next) {
    try {
      const department = await AdminService.createDepartment({
        ...req.body,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(201).json({ success: true, message: 'Department created successfully.', data: { department } });
    } catch (err) {
      next(err);
    }
  }

  static async updateDepartment(req, res, next) {
    try {
      const department = await AdminService.updateDepartment({
        departmentId: req.params.id,
        ...req.body,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: 'Department updated successfully.', data: { department } });
    } catch (err) {
      next(err);
    }
  }

  static async toggleDepartmentStatus(req, res, next) {
    try {
      const department = await AdminService.toggleDepartmentStatus({
        departmentId: req.params.id,
        isActive: req.body.isActive,
        adminUser: req.user,
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(200).json({ success: true, message: `Department status updated.`, data: { department } });
    } catch (err) {
      next(err);
    }
  }

  // --- Audit Logs ---
  static async listAuditLogs(req, res, next) {
    try {
      const result = await AdminService.listAuditLogs(req.query);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}

export default AdminController;
