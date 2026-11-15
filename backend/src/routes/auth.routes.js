import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { verifyToken, optionalAuth } from '../middleware/auth.js';

const router = Router();

// Public registration & email verification routes
router.post('/register-student', AuthController.registerStudent);
router.post('/register', AuthController.registerStudent);
router.post('/verify-email-otp', AuthController.verifyEmailOtp);
router.post('/verify-email', AuthController.verifyEmailOtp);
router.post('/resend-verification-otp', AuthController.resendVerificationOtp);
router.post('/resend-otp', AuthController.resendVerificationOtp);

// Public password reset routes
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/verify-reset-otp', AuthController.verifyResetOtp);
router.post('/reset-password', AuthController.resetPassword);

// Authentication & directory routes
router.post('/login', AuthController.login);
router.get('/departments', AuthController.getPublicDepartments);
router.get('/academic-branches', AuthController.getAcademicBranches);

// Protected routes
router.post('/logout', optionalAuth, AuthController.logout);
router.get('/me', verifyToken, AuthController.getMe);

export default router;
