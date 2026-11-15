import { Router } from 'express';
import {
  handleRagQuery,
  getRagStatus,
  handleIndexDocument,
  handleIndexAllDocuments,
} from '../controllers/rag.controller.js';
import { validateRagQuery } from '../middleware/validation.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = Router();

// GET /api/rag/status - Returns embedding model readiness & vector store stats
router.get('/status', getRagStatus);

// POST /api/rag/query - Executes authenticated RAG search and AI generation
router.post('/query', verifyToken, validateRagQuery, handleRagQuery);

// POST /api/rag/index/:documentId - Force index a single document (Admin only)
router.post('/index/:documentId', verifyToken, requireRole('admin'), handleIndexDocument);

// POST /api/rag/index-all - Re-indexes all uploaded documents (Admin only)
router.post('/index-all', verifyToken, requireRole('admin'), handleIndexAllDocuments);

export default router;
