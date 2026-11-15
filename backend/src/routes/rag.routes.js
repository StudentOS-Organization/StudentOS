import { Router } from 'express';
import {
  handleRagQuery,
  getRagStatus,
  handleIndexDocument,
  handleIndexAllDocuments,
} from '../controllers/rag.controller.js';
import { validateRagQuery } from '../middleware/validation.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/rag/status - Returns embedding model readiness & vector store stats
router.get('/status', getRagStatus);

// POST /api/rag/query - Executes grounded RAG search and AI generation
router.post('/query', optionalAuth, validateRagQuery, handleRagQuery);

// POST /api/rag/index/:documentId - Force index a single document
router.post('/index/:documentId', handleIndexDocument);

// POST /api/rag/index-all - Re-indexes all uploaded documents
router.post('/index-all', handleIndexAllDocuments);

export default router;


