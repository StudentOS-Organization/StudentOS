import fs from 'fs';
import path from 'path';
import config from '../config/env.js';
import { PdfService } from './pdf.service.js';
import { RagService } from './rag.service.js';
import { VectorStoreService } from './vectorStore.service.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

// Ensure organized local directories exist
const DOCUMENTS_DIR = path.join(config.uploadDir, 'documents');
const EXTRACTED_DIR = path.join(config.uploadDir, 'extracted');
const METADATA_FILE = path.join(config.uploadDir, 'documents_metadata.json');

for (const dir of [config.uploadDir, DOCUMENTS_DIR, EXTRACTED_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Initial starter documents
const STARTER_DOCUMENTS = [
  {
    id: 'doc-1',
    title: 'Distributed Systems: Consensus Protocols (Raft & Paxos)',
    course: 'CS 401',
    type: 'PDF',
    size: '3.4 MB',
    pages: 32,
    wordCount: 14200,
    category: 'Lecture Notes',
    status: 'ready',
    extractedTextPreview: 'Consensus protocols form the foundation of fault-tolerant distributed computing. This chapter analyzes the Raft and Paxos algorithms, detailing leader election, log replication, and safety guarantees under asynchronous network partitions.',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'doc-2',
    title: 'Neural Computation: Backpropagation & Optimization proof',
    course: 'COG 320',
    type: 'PDF',
    size: '1.8 MB',
    pages: 18,
    wordCount: 8400,
    category: 'Research Paper',
    status: 'ready',
    extractedTextPreview: 'We present a rigorous mathematical derivation of the backpropagation algorithm for multi-layer perceptrons, proving convergence properties under stochastic gradient descent with momentum and adaptive learning rates.',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'doc-3',
    title: 'Linear Algebra II - Eigenvalues & Spectral Theorem',
    course: 'MATH 240',
    type: 'DOCX',
    size: '850 KB',
    pages: 12,
    wordCount: 4600,
    category: 'Problem Set',
    status: 'ready',
    extractedTextPreview: 'Problem Set 4: Applications of the Spectral Theorem in finite-dimensional Hilbert spaces. Prove that any Hermitian matrix can be diagonalized by a unitary matrix.',
    createdAt: new Date(Date.now() - 432000000).toISOString(),
    updatedAt: new Date(Date.now() - 432000000).toISOString(),
  },
  {
    id: 'doc-4',
    title: 'Ethics in Autonomous Systems: Fall Term Syllabus',
    course: 'PHIL 215',
    type: 'PDF',
    size: '420 KB',
    pages: 6,
    wordCount: 2800,
    category: 'Syllabus',
    status: 'ready',
    extractedTextPreview: 'Course Overview: PHIL 215 investigates moral philosophy, algorithmic accountability, and safety governance in artificial intelligence, robotics, and automated decision-making pipelines.',
    createdAt: new Date(Date.now() - 950400000).toISOString(),
    updatedAt: new Date(Date.now() - 950400000).toISOString(),
  },
  {
    id: 'doc-5',
    title: 'Microservices vs Monoliths Architecture Case Study',
    course: 'CS 401',
    type: 'MD',
    size: '180 KB',
    pages: 8,
    wordCount: 3100,
    category: 'Study Guide',
    status: 'ready',
    extractedTextPreview: 'Case study comparing monolithic vs service-oriented software architectures, analyzing data consistency trade-offs, network latency, deployment velocity, and organizational scaling.',
    createdAt: new Date(Date.now() - 1296000000).toISOString(),
    updatedAt: new Date(Date.now() - 1296000000).toISOString(),
  },
];

// Load persisted documents or initialize with starter documents
let documentsStore = [];

function loadMetadata() {
  try {
    if (fs.existsSync(METADATA_FILE)) {
      const content = fs.readFileSync(METADATA_FILE, 'utf-8');
      documentsStore = JSON.parse(content);
    } else {
      documentsStore = [...STARTER_DOCUMENTS];
      saveMetadata();
    }
  } catch (err) {
    logger.warn('Could not read documents metadata file, falling back to starter docs:', err.message);
    documentsStore = [...STARTER_DOCUMENTS];
  }
}

function saveMetadata() {
  try {
    fs.writeFileSync(METADATA_FILE, JSON.stringify(documentsStore, null, 2), 'utf-8');
  } catch (err) {
    logger.error('Failed to save document metadata to disk:', err.message);
  }
}

loadMetadata();

export class DocumentService {
  /**
   * Retrieves all documents with optional filtering.
   */
  static getAll({ course, search }) {
    let result = [...documentsStore];

    if (course && course.toUpperCase() !== 'ALL') {
      const targetCourse = course.trim().toUpperCase();
      result = result.filter((d) => d.course.toUpperCase() === targetCourse);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.course.toLowerCase().includes(q) ||
          (d.category && d.category.toLowerCase().includes(q))
      );
    }

    return result;
  }

  /**
   * Finds a document by its unique ID.
   */
  static getById(id) {
    return documentsStore.find((d) => d.id === id) || null;
  }

  /**
   * Retrieves full extracted text and prepared RAG chunks for a document.
   */
  static getExtractedText(id) {
    const doc = this.getById(id);
    if (!doc) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    const extractedFile = path.join(EXTRACTED_DIR, `${id}-extracted.json`);
    if (fs.existsSync(extractedFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(extractedFile, 'utf-8'));
        return {
          documentId: id,
          title: doc.title,
          course: doc.course,
          pageCount: doc.pages,
          wordCount: doc.wordCount,
          extractedText: data.text,
          pages: data.pages || [],
          preparedChunks: data.preparedChunks || [],
        };
      } catch (err) {
        logger.error(`Error reading extracted text file for ${id}:`, err.message);
      }
    }

    // Fallback to preview or in-memory metadata
    return {
      documentId: id,
      title: doc.title,
      course: doc.course,
      pageCount: doc.pages,
      wordCount: doc.wordCount,
      extractedText: doc.extractedText || doc.extractedTextPreview || '',
      preparedChunks: doc.preparedChunks || [],
    };
  }

  /**
   * Processes a PDF upload, extracts text, prepares RAG chunks, and saves metadata.
   *
   * @param {{ file: object, title?: string, course?: string, category?: string }} params
   * @returns {Promise<object>}
   */
  static async createFromPdf({ file, title, course, category }) {
    if (!file) {
      throw ApiError.badRequest('No PDF file provided for upload.');
    }

    // 1. Validate file format and MIME type
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');

    if (!isPdfMime && !isPdfExt) {
      // Remove invalid uploaded file immediately
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      throw ApiError.badRequest(
        'Invalid file type. Only PDF documents (.pdf) are supported.',
        { code: 'UNSUPPORTED_FILE_TYPE', detectedMime: file.mimetype, filename: file.originalname }
      );
    }

    const id = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    // 2. Organize local file storage: move to uploads/documents/
    const destinationFilename = `${id}-${file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const destinationPath = path.join(DOCUMENTS_DIR, destinationFilename);

    // If file was temporarily stored by multer, move it to organized directory
    if (file.path && file.path !== destinationPath) {
      fs.renameSync(file.path, destinationPath);
    }

    // 3. Extract text and prepare RAG chunks using PdfService
    logger.info(`Extracting text from PDF: ${destinationPath}`);
    const parseResult = await PdfService.extractPdfText(destinationPath);

    const docTitle = (title && title.trim()) || file.originalname.replace(/\.pdf$/i, '');
    const docCourse = (course && course.trim()) || 'GEN 100';
    const docCategory = (category && category.trim()) || 'Lecture Notes';
    const formattedSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

    // 4. Save extracted text and chunks to uploads/extracted/<id>-extracted.json
    const extractedData = {
      documentId: id,
      title: docTitle,
      text: parseResult.text,
      pages: parseResult.pages,
      preparedChunks: parseResult.preparedChunks,
      extractedAt: timestamp,
    };
    fs.writeFileSync(
      path.join(EXTRACTED_DIR, `${id}-extracted.json`),
      JSON.stringify(extractedData, null, 2),
      'utf-8'
    );

    // 5. Construct document metadata record
    const newDocument = {
      id,
      title: docTitle,
      course: docCourse,
      type: 'PDF',
      size: formattedSize,
      sizeBytes: file.size,
      pages: parseResult.pageCount,
      wordCount: parseResult.wordCount,
      characterCount: parseResult.characterCount,
      category: docCategory,
      status: 'ready',
      originalFilename: file.originalname,
      filename: destinationFilename,
      filepath: destinationPath,
      extractedTextPreview: parseResult.text.substring(0, 320) + (parseResult.text.length > 320 ? '...' : ''),
      ragChunksCount: parseResult.preparedChunks.length,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    documentsStore.unshift(newDocument);
    saveMetadata();

    // 6. Automatically index document into local vector store for RAG
    try {
      await RagService.indexDocument({
        ...newDocument,
        extractedText: parseResult.text,
        preparedChunks: parseResult.preparedChunks,
      });
    } catch (embErr) {
      logger.warn(`Could not immediately index document for RAG: ${embErr.message}`);
    }

    logger.info(`Document registered successfully: [${id}] "${docTitle}" (${parseResult.pageCount} pages)`);
    return newDocument;
  }

  /**
   * Registers a document from JSON metadata (for backward compatibility).
   */
  static create(docData) {
    const id = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    const newDocument = {
      id,
      title: docData.title,
      course: docData.course || 'GEN 100',
      type: docData.type || 'PDF',
      size: docData.size || '1.0 MB',
      pages: docData.pages || 1,
      wordCount: docData.wordCount || 1000,
      category: docData.category || 'Lecture Notes',
      status: 'ready',
      extractedTextPreview: docData.extractedTextPreview || `Document metadata registered for ${docData.title}`,
      ragChunksCount: docData.pages || 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    documentsStore.unshift(newDocument);
    saveMetadata();
    return newDocument;
  }

  /**
   * Deletes a document by ID and removes associated physical PDF and extracted text files.
   */
  static delete(id) {
    const index = documentsStore.findIndex((d) => d.id === id);
    if (index === -1) {
      return null;
    }

    const [deleted] = documentsStore.splice(index, 1);
    saveMetadata();

    // Remove associated vectors from vector store
    VectorStoreService.deleteVectorsByDocumentId(id);

    // 1. Remove physical PDF file if exists
    if (deleted.filepath && fs.existsSync(deleted.filepath)) {
      try {
        fs.unlinkSync(deleted.filepath);
        logger.info(`Deleted physical PDF file: ${deleted.filepath}`);
      } catch (err) {
        logger.warn(`Could not delete PDF file: ${err.message}`);
      }
    }

    // 2. Remove extracted JSON if exists
    const extractedFile = path.join(EXTRACTED_DIR, `${id}-extracted.json`);
    if (fs.existsSync(extractedFile)) {
      try {
        fs.unlinkSync(extractedFile);
        logger.info(`Deleted extracted text JSON: ${extractedFile}`);
      } catch (err) {
        logger.warn(`Could not delete extracted text file: ${err.message}`);
      }
    }

    logger.info(`Document deleted with ID: ${id}`);
    return deleted;
  }
}

export default DocumentService;
