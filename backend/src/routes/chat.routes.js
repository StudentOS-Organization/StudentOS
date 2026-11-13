import { Router } from 'express';
import { handleChat } from '../controllers/chat.controller.js';
import { validateChatRequest } from '../middleware/validation.js';

const router = Router();

router.post('/', validateChatRequest, handleChat);

export default router;

