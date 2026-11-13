import { DocumentService } from '../services/document.service.js';
import { ApiError } from '../utils/apiError.js';

export async function uploadDocument(req, res, next) {
  try {
    // 1. If file was uploaded via multipart (primary PDF flow)
    if (req.file) {
      const document = await DocumentService.createFromPdf({
        file: req.file,
        title: req.body.title,
        course: req.body.course,
        category: req.body.category,
      });

      return res.status(201).json({
        success: true,
        message: 'PDF document uploaded and processed successfully.',
        document,
      });
    }

    // 2. Fallback JSON metadata registration
    if (req.validatedDocument) {
      const document = DocumentService.create(req.validatedDocument);
      return res.status(201).json({
        success: true,
        message: 'Document registered successfully.',
        document,
      });
    }

    throw ApiError.badRequest('No document file or payload provided for upload.');
  } catch (error) {
    next(error);
  }
}

export function getAllDocuments(req, res, next) {
  try {
    const { course, search } = req.query;
    const documents = DocumentService.getAll({ course, search });
    res.status(200).json({
      success: true,
      count: documents.length,
      documents,
    });
  } catch (error) {
    next(error);
  }
}

export function getDocumentById(req, res, next) {
  try {
    const { id } = req.params;
    const document = DocumentService.getById(id);

    if (!document) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    res.status(200).json({
      success: true,
      document,
    });
  } catch (error) {
    next(error);
  }
}

export function getDocumentText(req, res, next) {
  try {
    const { id } = req.params;
    const data = DocumentService.getExtractedText(id);
    res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    next(error);
  }
}

export function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = DocumentService.delete(id);

    if (!deleted) {
      throw ApiError.notFound(`Document with ID "${id}" was not found.`);
    }

    res.status(200).json({
      success: true,
      message: 'Document deleted successfully.',
      deletedId: id,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  uploadDocument,
  getAllDocuments,
  getDocumentById,
  getDocumentText,
  deleteDocument,
};
