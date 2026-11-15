import { Router } from 'express';
import { handleChat } from '../controllers/chat.controller.js';
import { validateChatRequest } from '../middleware/validation.js';
import { verifyToken } from '../middleware/auth.js';

const router = Router();

// All AI Chat requests require authentication
router.post('/', verifyToken, validateChatRequest, handleChat);

export default router;
