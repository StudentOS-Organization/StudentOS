import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import config from '../config/env.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import {
  getStaffProfile,
  updateStaffProfile,
  getStaffDepartment,
  getStaffDashboard,
  getStaffDocuments,
  uploadStaffDocument,
  getStaffDocumentById,
  updateStaffDocument,
  deleteStaffDocument,
} from '../controllers/staff.controller.js';
import { ApiError } from '../utils/apiError.js';

const router = Router();

const DOCUMENTS_DIR = path.join(config.uploadDir, 'documents');
if (!fs.existsSync(DOCUMENTS_DIR)) {
  fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, DOCUMENTS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `temp-staff-${uniqueSuffix}-${safeName}`);
  },
});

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

// All staff routes require authenticated staff account
router.use(verifyToken, requireRole('staff'));

// Profile & Department routes
router.get('/profile', getStaffProfile);
router.put('/profile', updateStaffProfile);
router.get('/department', getStaffDepartment);
router.get('/dashboard', getStaffDashboard);

// Department documents management
router.get('/documents', getStaffDocuments);
router.post('/documents', upload.single('file'), uploadStaffDocument);
router.post('/documents/upload', upload.single('file'), uploadStaffDocument);
router.get('/documents/:id', getStaffDocumentById);
router.put('/documents/:id', updateStaffDocument);
router.patch('/documents/:id', updateStaffDocument);
router.delete('/documents/:id', deleteStaffDocument);

export default router;
