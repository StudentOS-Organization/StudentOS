import { Router } from 'express';
import {
  getEmailStatus,
  verifyEmailConnection,
  sendTestEmailHandler,
} from '../controllers/email.controller.js';

const router = Router();

// GET /api/email/status - Returns configuration readiness status (safe metadata only)
router.get('/status', getEmailStatus);

// GET /api/email/verify - Handshakes with Brevo SMTP to verify credentials and reachability
router.get('/verify', verifyEmailConnection);

// POST /api/email/test - Development-only: Dispatches a real test email to the specified recipient
router.post('/test', sendTestEmailHandler);

export default router;

