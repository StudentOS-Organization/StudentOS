import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { verifyToken, optionalAuth } from '../middleware/auth.js';

const router = Router();

// Public routes
router.post('/register-student', AuthController.registerStudent);
router.post('/login', AuthController.login);
router.get('/departments', AuthController.getPublicDepartments);

// Protected routes
router.post('/logout', optionalAuth, AuthController.logout);
router.get('/me', verifyToken, AuthController.getMe);

export default router;
