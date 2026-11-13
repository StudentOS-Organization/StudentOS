import { RagService } from '../services/rag.service.js';
import { EmbeddingService } from '../services/embedding.service.js';
import { VectorStoreService } from '../services/vectorStore.service.js';
import { DocumentService } from '../services/document.service.js';
import config from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Handles RAG query requests:
 * 1. Takes question and optional filters (documentId, course)
 * 2. Embeds question with nomic-embed-text
 * 3. Cosine similarity search against vector_store.json
 * 4. Context injection into qwen3:4b
 * 5. Returns grounded answer with exact source citations
 */
export async function handleRagQuery(req, res, next) {
  try {
    const { question, documentId, course, topK, threshold } = req.validatedBody;
    const result = await RagService.queryRag({
      question,
      documentId,
      course,
      topK,
      threshold,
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
 * Re-indexes a single document into the vector store.
 */
export async function handleIndexDocument(req, res, next) {
  try {
    const { documentId } = req.params;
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
 * Re-indexes all uploaded documents with extracted text into the vector store.
 */
export async function handleIndexAllDocuments(req, res, next) {
  try {
    const documents = DocumentService.getAll({});
    let totalIndexed = 0;
    const details = [];

    for (const doc of documents) {
      try {
        const fullDoc = DocumentService.getExtractedText(doc.id);
        if (fullDoc && (fullDoc.extractedText || fullDoc.preparedChunks?.length > 0)) {
          const resIndex = await RagService.indexDocument({
            id: doc.id,
            title: doc.title,
            course: doc.course,
            category: doc.category,
            originalFilename: doc.originalFilename || `${doc.title}.pdf`,
            extractedText: fullDoc.extractedText,
            preparedChunks: fullDoc.preparedChunks,
          });
          totalIndexed += resIndex.indexedChunksCount;
          details.push({
            id: doc.id,
            title: doc.title,
            chunks: resIndex.indexedChunksCount,
            status: 'indexed',
          });
        }
      } catch (docErr) {
        logger.warn(`Could not index document "${doc.id}": ${docErr.message}`);
        details.push({ id: doc.id, title: doc.title, error: docErr.message, status: 'failed' });
      }
    }

    res.status(200).json({
      success: true,
      totalIndexedChunks: totalIndexed,
      totalDocumentsProcessed: details.length,
      documents: details,
    });
  } catch (error) {
    next(error);
  }
}

export default {
  handleRagQuery,
  getRagStatus,
  handleIndexDocument,
  handleIndexAllDocuments,
};

