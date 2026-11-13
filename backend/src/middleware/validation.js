import { ApiError } from '../utils/apiError.js';

/**
 * Validates request payload for POST /api/chat.
 */
export function validateChatRequest(req, res, next) {
  const { message, conversationId, documentId, useRag, course } = req.body || {};
  const errors = [];

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    errors.push({ field: 'message', message: 'A non-empty string "message" is required.' });
  } else if (message.trim().length > 10000) {
    errors.push({ field: 'message', message: 'The message exceeds the 10,000 character limit.' });
  }

  if (conversationId && typeof conversationId !== 'string') {
    errors.push({ field: 'conversationId', message: '"conversationId" must be a string.' });
  }

  if (documentId && typeof documentId !== 'string') {
    errors.push({ field: 'documentId', message: '"documentId" must be a string.' });
  }

  if (course && typeof course !== 'string') {
    errors.push({ field: 'course', message: '"course" must be a string.' });
  }

  if (errors.length > 0) {
    return next(ApiError.badRequest('Invalid chat request parameters.', errors));
  }

  req.validatedBody = {
    message: message.trim(),
    conversationId: conversationId ? conversationId.trim() : null,
    documentId: documentId ? documentId.trim() : null,
    useRag: Boolean(useRag || documentId),
    course: course ? course.trim() : null,
  };

  next();
}

/**
 * Validates request payload for POST /api/rag/query.
 */
export function validateRagQuery(req, res, next) {
  const { question, documentId, course, topK, threshold } = req.body || {};
  const errors = [];

  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    errors.push({ field: 'question', message: 'A non-empty string "question" is required.' });
  }

  if (documentId && typeof documentId !== 'string') {
    errors.push({ field: 'documentId', message: '"documentId" must be a string.' });
  }

  if (course && typeof course !== 'string') {
    errors.push({ field: 'course', message: '"course" must be a string.' });
  }

  if (topK !== undefined && (!Number.isInteger(topK) || topK < 1 || topK > 20)) {
    errors.push({ field: 'topK', message: '"topK" must be an integer between 1 and 20.' });
  }

  if (threshold !== undefined && (typeof threshold !== 'number' || threshold < 0 || threshold > 1)) {
    errors.push({ field: 'threshold', message: '"threshold" must be a number between 0 and 1.' });
  }

  if (errors.length > 0) {
    return next(ApiError.badRequest('Invalid RAG query parameters.', errors));
  }

  req.validatedBody = {
    question: question.trim(),
    documentId: documentId ? documentId.trim() : null,
    course: course ? course.trim() : null,
    topK: topK !== undefined ? parseInt(topK, 10) : 3,
    threshold: threshold !== undefined ? parseFloat(threshold) : 0.35,
  };

  next();
}

/**
 * Validates request payload for POST /api/documents/upload.
 * Supports both multipart/form-data uploads and JSON metadata uploads.
 */
export function validateDocumentUpload(req, res, next) {
  const errors = [];
  const file = req.file;
  const body = req.body || {};

  // If a file is uploaded via multipart
  if (file) {
    const title = body.title ? String(body.title).trim() : file.originalname;
    const course = body.course ? String(body.course).trim() : 'GEN 100';

    if (title.length < 2) {
      errors.push({ field: 'title', message: 'Document title must be at least 2 characters.' });
    }

    if (errors.length > 0) {
      return next(ApiError.badRequest('Document validation failed.', errors));
    }

    req.validatedDocument = {
      title,
      course,
      type: file.mimetype.includes('pdf')
        ? 'PDF'
        : file.mimetype.includes('word') || file.originalname.endsWith('.docx')
        ? 'DOCX'
        : file.originalname.endsWith('.md')
        ? 'MD'
        : 'TXT',
      size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      pages: parseInt(body.pages, 10) || 1,
      filename: file.filename,
      filepath: file.path,
      category: body.category || 'Lecture Notes',
    };

    return next();
  }

  // If uploading as JSON metadata
  const { title, course, type, size, pages, category } = body;

  if (!title || typeof title !== 'string' || title.trim().length < 2) {
    errors.push({ field: 'title', message: 'A valid "title" with at least 2 characters is required.' });
  }

  if (!course || typeof course !== 'string' || course.trim().length < 2) {
    errors.push({ field: 'course', message: 'A valid "course" code (e.g. "CS 401") is required.' });
  }

  if (errors.length > 0) {
    return next(ApiError.badRequest('Document validation failed.', errors));
  }

  req.validatedDocument = {
    title: title.trim(),
    course: course.trim(),
    type: (type && typeof type === 'string' ? type.toUpperCase() : 'PDF'),
    size: size && typeof size === 'string' ? size.trim() : '1.0 MB',
    pages: parseInt(pages, 10) || 1,
    category: category && typeof category === 'string' ? category.trim() : 'Lecture Notes',
  };

  next();
}

/**
 * Validates document ID parameter for DELETE /api/documents/:id.
 */
export function validateDocumentId(req, res, next) {
  const { id } = req.params;

  if (!id || typeof id !== 'string' || id.trim().length === 0) {
    return next(ApiError.badRequest('A valid document "id" is required in the path.'));
  }

  req.params.id = id.trim();
  next();
}

