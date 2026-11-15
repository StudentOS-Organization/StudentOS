import { Router } from 'express';
import { Department } from '../models/department.model.js';
import { AdminController } from '../controllers/admin.controller.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { ApiError } from '../utils/apiError.js';

const router = Router();

// Public: List active departments
router.get('/', async (req, res, next) => {
  try {
    const filter = req.query.all === 'true' ? {} : { isActive: true };
    const departments = await Department.find(filter)
      .select('name code description location contactEmail contactPhone isActive createdAt')
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: departments.length,
      data: { departments },
    });
  } catch (err) {
    next(err);
  }
});

// Public: Get single department info
router.get('/:id', async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      throw ApiError.notFound('Department not found.');
    }
    return res.status(200).json({
      success: true,
      data: { department },
    });
  } catch (err) {
    next(err);
  }
});

// Admin-only department mutations
router.post('/', verifyToken, requireRole('admin'), AdminController.createDepartment);
router.put('/:id', verifyToken, requireRole('admin'), AdminController.updateDepartment);
router.patch('/:id/status', verifyToken, requireRole('admin'), AdminController.toggleDepartmentStatus);

export default router;
