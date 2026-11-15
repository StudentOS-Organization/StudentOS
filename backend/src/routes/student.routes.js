import { Router } from 'express';
import { verifyToken, requireRole } from '../middleware/auth.js';
import {
  getStudentProfile,
  updateStudentProfile,
  getStudentDashboard,
  getStudentDocuments,
  getStudentDocumentById,
  getStudentDepartments,
  handleStudentAiQuery,
} from '../controllers/student.controller.js';

const router = Router();

// All student routes require an active, approved student with verified email
router.use(verifyToken, requireRole('student'));

// Profile & Dashboard
router.get('/profile', getStudentProfile);
router.put('/profile', updateStudentProfile);
router.get('/dashboard', getStudentDashboard);

// Departments browsing
router.get('/departments', getStudentDepartments);

// Permitted Documents
router.get('/documents', getStudentDocuments);
router.get('/documents/:id', getStudentDocumentById);

// AI / RAG query
router.post('/ai/query', handleStudentAiQuery);

export default router;
