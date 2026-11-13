import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import config from '../config/env.js';
import {
  uploadDocument,
  getAllDocuments,
  getDocumentById,
  getDocumentText,
  deleteDocument,
} from '../controllers/document.controller.js';
import { validateDocumentId } from '../middleware/validation.js';
import { ApiError } from '../utils/apiError.js';

const router = Router();

const DOCUMENTS_DIR = path.join(config.uploadDir, 'documents');
if (!fs.existsSync(DOCUMENTS_DIR)) {
  fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
}

// Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, DOCUMENTS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `temp-${uniqueSuffix}-${safeName}`);
  },
});

// Multer file filter to validate PDF file type
const fileFilter = (req, file, cb) => {
  const isPdfMime = file.mimetype === 'application/pdf';
  const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');

  if (isPdfMime || isPdfExt) {
    cb(null, true);
  } else {
    cb(
      ApiError.badRequest('Unsupported file format. Only PDF files (.pdf) are permitted.', {
        code: 'UNSUPPORTED_FILE_TYPE',
        receivedMime: file.mimetype,
      }),
      false
    );
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: config.maxFileSizeMb * 1024 * 1024,
  },
  fileFilter,
});

// Routes
router.post('/upload', upload.single('file'), uploadDocument);
router.get('/', getAllDocuments);
router.get('/:id/text', validateDocumentId, getDocumentText);
router.get('/:id', validateDocumentId, getDocumentById);
router.delete('/:id', validateDocumentId, deleteDocument);

export default router;
