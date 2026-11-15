import fs from 'fs';
import path from 'path';
import config from '../config/env.js';
import { Document } from '../models/document.model.js';
import { Department } from '../models/department.model.js';
import { User } from '../models/user.model.js';
import { VectorStoreService } from '../services/vectorStore.service.js';
import { logger } from '../utils/logger.js';

const METADATA_FILE = path.join(config.uploadDir, 'documents_metadata.json');

/**
 * Idempotently migrates documents from documents_metadata.json into MongoDB Document collection.
 * Ensures consistent department ownership, visibility, and pre-retrieval vector indexing.
 */
export async function syncLegacyDocuments() {
  if (!fs.existsSync(METADATA_FILE)) {
    return;
  }

  let metadata = [];
  try {
    metadata = JSON.parse(fs.readFileSync(METADATA_FILE, 'utf-8'));
  } catch (e) {
    logger.warn(`Could not parse documents_metadata.json: ${e.message}`);
    return;
  }

  if (!Array.isArray(metadata) || metadata.length === 0) {
    return;
  }

  const [adminUser, scholarshipDept, officeDept, defaultDept] = await Promise.all([
    User.findOne({ role: 'admin' }),
    Department.findOne({ code: 'SCHOLARSHIP' }),
    Department.findOne({ code: 'OFFICE' }),
    Department.findOne({ isActive: true }),
  ]);

  if (!adminUser) {
    logger.warn('Cannot sync legacy documents: Main Admin account not found.');
    return;
  }

  VectorStoreService.load();
  let vectorsUpdated = false;

  for (const doc of metadata) {
    const existing = await Document.findOne({
      $or: [{ legacyId: doc.id }, { storedFilename: doc.filename || `${doc.id}.pdf` }],
    });

    // Determine departmental ownership
    let assignedDept = officeDept || defaultDept;
    const titleLower = (doc.title || '').toLowerCase();

    if (titleLower.includes('scholarship') || titleLower.includes('mahadbt')) {
      assignedDept = scholarshipDept || assignedDept;
    }

    if (!existing) {
      const filePath =
        doc.filepath || path.join(config.uploadDir, 'documents', doc.filename || `${doc.id}.pdf`);
      const extractedPath = path.join(config.uploadDir, 'extracted', `${doc.id}-extracted.json`);

      await Document.create({
        title: doc.title,
        originalFilename: doc.originalFilename || doc.filename || `${doc.title}.pdf`,
        storedFilename: doc.filename || `${doc.id}.pdf`,
        filePath,
        extractedTextPath: fs.existsSync(extractedPath) ? extractedPath : null,
        extractedTextPreview: doc.extractedTextPreview || '',
        fileSize: doc.sizeBytes || 1024 * 1024,
        sizeFormatted: doc.size || '1.0 MB',
        pages: doc.pages || 1,
        wordCount: doc.wordCount || 100,
        category: doc.category || 'Notice',
        course: doc.course || 'GENERAL',
        department: assignedDept._id,
        uploadedBy: adminUser._id,
        visibility: 'student', // Initial starter documents are student accessible
        status: 'ready',
        chunkCount: doc.ragChunksCount || 1,
        vectorIndexed: true,
        isDeleted: false,
        legacyId: doc.id,
      });

      logger.info(`Synced legacy document to MongoDB: [${doc.id}] "${doc.title}" (Dept: ${assignedDept.code})`);
    }

    // Ensure vectors for this document have departmentId and visibility attached
    const deptIdStr = assignedDept._id.toString();
    for (const v of VectorStoreService.vectors) {
      if (v.documentId === doc.id || (existing && v.documentId === existing._id.toString())) {
        if (!v.departmentId || !v.visibility) {
          v.departmentId = deptIdStr;
          v.visibility = 'student';
          vectorsUpdated = true;
        }
      }
    }
  }

  if (vectorsUpdated) {
    VectorStoreService.save();
    logger.info('Updated vector store metadata with departmentId and visibility tags.');
  }
}

export default syncLegacyDocuments;
