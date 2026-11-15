import { Router } from 'express';
import { handleChat } from '../controllers/chat.controller.js';
import { validateChatRequest } from '../middleware/validation.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

router.post('/', optionalAuth, validateChatRequest, handleChat);

export default router;


