import { ChatService } from '../services/chat.service.js';

export async function handleChat(req, res, next) {
  try {
    const result = await ChatService.processMessage({
      ...req.validatedBody,
      user: req.user,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export default {
  handleChat,
};
