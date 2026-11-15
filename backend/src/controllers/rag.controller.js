import { RagService } from '../services/rag.service.js';
import { EmbeddingService } from '../services/embedding.service.js';
import { VectorStoreService } from '../services/vectorStore.service.js';
import { DocumentService } from '../services/document.service.js';
import { Document } from '../models/document.model.js';
import config from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Handles RAG query requests:
 * 1. Authenticates caller & verifies account approval and role
 * 2. Pre-filters retrieval based on server-side document permissions
 * 3. Embeds question with nomic-embed-text
 * 4. Cosine similarity search against authorized chunks in vector_store.json
 * 5. Prompt injection defense and context injection into qwen3:4b
 * 6. Returns grounded answer with exact source citations
 */
export async function handleRagQuery(req, res, next) {
  try {
    const { question, documentId, course, topK, threshold, comprehensive } = req.validatedBody;
    const result = await RagService.queryRag({
      question,
      user: req.user,
      documentId,
      course,
      topK,
      threshold,
      comprehensive,
    });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Returns RAG diagnostic status: embedding model health, vector store statistics.
 */
export async function getRagStatus(req, res, next) {
  try {
    const embedStatus = await EmbeddingService.checkEmbeddingModel();
    const stats = VectorStoreService.getStats();

    res.status(200).json({
      status: embedStatus.installed ? 'ready' : 'setup_required',
      embeddingModel: config.ollamaEmbedModel,
      generativeModel: config.ollamaModel,
      embeddingModelInstalled: embedStatus.installed,
      requiredCommand: embedStatus.requiredCommand || null,
      message: embedStatus.message || 'RAG embedding & vector pipeline operational',
      vectorStats: stats,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Re-indexes a single document into the vector store. Admin-only operation.
 */
export async function handleIndexDocument(req, res, next) {
  try {
    const { documentId } = req.params;

    // Check MongoDB Document model first
    const mongoDoc = await Document.findOne({
      $or: [{ _id: documentId }, { legacyId: documentId }],
      isDeleted: false,
    });

    if (mongoDoc) {
      const fs = await import('fs');
      let extractedText = '';
      let preparedChunks = [];

      if (mongoDoc.extractedTextPath && fs.existsSync(mongoDoc.extractedTextPath)) {
        try {
          const raw = JSON.parse(fs.readFileSync(mongoDoc.extractedTextPath, 'utf-8'));
          extractedText = raw.text || '';
          preparedChunks = raw.preparedChunks || [];
        } catch (e) {
          logger.warn(`Could not read extracted text file for ${documentId}: ${e.message}`);
        }
      }

      const indexResult = await RagService.indexDocument({
        id: mongoDoc._id.toString(),
        title: mongoDoc.title,
        course: mongoDoc.course,
        category: mongoDoc.category,
        originalFilename: mongoDoc.originalFilename,
        filename: mongoDoc.storedFilename,
        extractedText,
        preparedChunks,
        department: mongoDoc.department?.toString(),
        visibility: mongoDoc.visibility,
      });

      return res.status(200).json({
        success: true,
        message: `Successfully indexed ${indexResult.indexedChunksCount} chunks for "${mongoDoc.title}".`,
        ...indexResult,
      });
    }

    // Fallback to legacy DocumentService
    const docData = DocumentService.getExtractedText(documentId);
    if (!docData) {
      throw ApiError.notFound(`Document with ID "${documentId}" not found.`);
    }

    const indexResult = await RagService.indexDocument({
      id: docData.documentId,
      title: docData.title,
      course: docData.course,
      extractedText: docData.extractedText,
      preparedChunks: docData.preparedChunks,
    });

    res.status(200).json({
      success: true,
      message: `Successfully indexed ${indexResult.indexedChunksCount} chunks for "${docData.title}".`,
      ...indexResult,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Re-indexes all uploaded documents with extracted text into the vector store. Admin-only.
 */
export async function handleIndexAllDocuments(req, res, next) {
  try {
    const mongoDocs = await Document.find({ isDeleted: false }).lean();
    let totalIndexed = 0;
    const details = [];

    const fs = await import('fs');

    for (const doc of mongoDocs) {
      try {
        let extractedText = '';
        let preparedChunks = [];

        if (doc.extractedTextPath && fs.existsSync(doc.extractedTextPath)) {
          try {
            const raw = JSON.parse(fs.readFileSync(doc.extractedTextPath, 'utf-8'));
            extractedText = raw.text || '';
            preparedChunks = raw.preparedChunks || [];
          } catch (e) {
            // ignore
          }
        }

        if (extractedText || preparedChunks.length > 0) {
          const resIndex = await RagService.indexDocument({
            id: doc._id.toString(),
            title: doc.title,
            course: doc.course,
            category: doc.category,
            originalFilename: doc.originalFilename,
            filename: doc.storedFilename,
            extractedText,
            preparedChunks,
            department: doc.department?.toString(),
            visibility: doc.visibility,
          });

          totalIndexed += resIndex.indexedChunksCount;
          details.push({
            documentId: doc._id.toString(),
            title: doc.title,
            chunks: resIndex.indexedChunksCount,
            status: 'indexed',
          });
        }
      } catch (err) {
        details.push({
          documentId: doc._id.toString(),
          title: doc.title,
          error: err.message,
          status: 'failed',
        });
      }
    }

    res.status(200).json({
      success: true,
      message: `Batch indexing completed. Total vector chunks in store: ${VectorStoreService.vectors.length}`,
      newChunksIndexed: totalIndexed,
      totalDocumentsProcessed: mongoDocs.length,
      details,
    });
  } catch (error) {
    next(error);
  }
}
