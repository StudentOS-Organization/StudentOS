import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = Router();

// Strictly enforce Main Admin access for all admin endpoints
router.use(verifyToken, requireRole('admin'));

// Student management
router.get('/students/pending', AdminController.listPendingStudents);
router.get('/students', AdminController.listStudents);
router.get('/students/:id', AdminController.getStudent);
router.post('/students/:id/approve', AdminController.approveStudent);
router.patch('/students/:id/approve', AdminController.approveStudent);
router.post('/students/:id/reject', AdminController.rejectStudent);
router.patch('/students/:id/reject', AdminController.rejectStudent);
router.patch('/students/:id/status', AdminController.updateStudentStatus);

// Staff management
router.post('/staff', AdminController.createStaff);
router.get('/staff', AdminController.listStaff);
router.put('/staff/:id', AdminController.updateStaff);
router.patch('/staff/:id/status', AdminController.updateStaffStatus);

// Department management
router.post('/departments', AdminController.createDepartment);
router.put('/departments/:id', AdminController.updateDepartment);
router.patch('/departments/:id/status', AdminController.toggleDepartmentStatus);

// Audit logs
router.get('/audit-logs', AdminController.listAuditLogs);

export default router;
