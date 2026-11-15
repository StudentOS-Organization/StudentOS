import fs from 'fs';
import path from 'path';
import config from '../config/env.js';
import { logger } from '../utils/logger.js';

const VECTOR_STORE_FILE = path.join(config.uploadDir, 'vector_store.json');

export class VectorStoreService {
  /**
   * Internal memory array of vector chunk objects.
   * Format:
   * {
   *   id: string,
   *   documentId: string,
   *   documentTitle: string,
   *   sourceFilename: string,
   *   course: string,
   *   category: string,
   *   chunkIndex: number,
   *   text: string,
   *   charCount: number,
   *   wordCount: number,
   *   embedding: number[], // 768 float vector
   *   createdAt: string
   * }
   */
  static vectors = [];

  static isLoaded = false;

  /**
   * Loads persisted vectors from local disk.
   */
  static load() {
    if (this.isLoaded) return;

    try {
      if (fs.existsSync(VECTOR_STORE_FILE)) {
        const content = fs.readFileSync(VECTOR_STORE_FILE, 'utf-8');
        this.vectors = JSON.parse(content);
        logger.info(`Loaded ${this.vectors.length} vector chunks from persistent store.`);
      } else {
        this.vectors = [];
        this.save();
      }
    } catch (err) {
      logger.error('Failed to load vector store from disk:', err.message);
      this.vectors = [];
    }
    this.isLoaded = true;
  }

  /**
   * Persists vector store to disk.
   */
  static save() {
    try {
      fs.writeFileSync(VECTOR_STORE_FILE, JSON.stringify(this.vectors, null, 2), 'utf-8');
    } catch (err) {
      logger.error('Failed to persist vector store to disk:', err.message);
    }
  }

  /**
   * Adds or replaces vector chunks for a specific document.
   *
   * @param {Array<{
   *   id: string,
   *   documentId: string,
   *   documentTitle: string,
   *   sourceFilename: string,
   *   course: string,
   *   category: string,
   *   chunkIndex: number,
   *   text: string,
   *   embedding: number[]
   * }>} chunkVectors
   */
  static addVectors(chunkVectors) {
    this.load();

    if (!Array.isArray(chunkVectors) || chunkVectors.length === 0) return;

    // Filter out old chunks for the same document to avoid duplicate chunks on re-indexing
    const docId = chunkVectors[0].documentId;
    this.vectors = this.vectors.filter((v) => v.documentId !== docId);

    for (const cv of chunkVectors) {
      this.vectors.push({
        id: cv.id || `vec-${cv.documentId}-${cv.chunkIndex}`,
        documentId: cv.documentId,
        documentTitle: cv.documentTitle,
        sourceFilename: cv.sourceFilename || `${cv.documentTitle}.pdf`,
        course: cv.course || 'GEN 100',
        category: cv.category || 'Lecture Notes',
        departmentId: cv.departmentId || null,
        visibility: cv.visibility || 'student',
        chunkIndex: cv.chunkIndex,
        text: cv.text,
        charCount: cv.text.length,
        wordCount: cv.text.split(/\s+/).length,
        embedding: cv.embedding,
        createdAt: new Date().toISOString(),
      });
    }

    this.save();
    logger.info(`Saved ${chunkVectors.length} vector chunks for document "${docId}". Total store size: ${this.vectors.length}`);
  }

  /**
   * Deletes all vector chunks associated with a document ID.
   * @param {string} documentId
   */
  static deleteVectorsByDocumentId(documentId) {
    this.load();
    const prevCount = this.vectors.length;
    this.vectors = this.vectors.filter((v) => v.documentId !== documentId);

    if (this.vectors.length !== prevCount) {
      this.save();
      logger.info(`Deleted ${prevCount - this.vectors.length} vector chunks for document "${documentId}".`);
    }
  }

  /**
   * Performs cosine similarity search between query embedding and stored vectors.
   *
   * @param {{
   *   queryEmbedding: number[],
   *   topK?: number,
   *   threshold?: number,
   *   filterDocumentId?: string,
   *   filterCourse?: string
   * }} params
   * @returns {Array<{
   *   chunk: object,
   *   similarity: number,
   *   documentId: string,
   *   documentTitle: string,
   *   sourceFilename: string,
   *   course: string
   * }>}
   */
  static search({
    queryEmbedding,
    topK = 3,
    threshold = 0.35,
    filterDocumentId = null,
    filterCourse = null,
    allowedDocumentIds = null,
  }) {
    this.load();

    if (!queryEmbedding || !Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
      return [];
    }

    let candidates = this.vectors;

    // Strict Pre-Retrieval Authorization Filter: only search authorized document chunks
    if (allowedDocumentIds) {
      const allowedSet =
        allowedDocumentIds instanceof Set
          ? allowedDocumentIds
          : new Set(allowedDocumentIds.map((id) => id.toString()));
      candidates = candidates.filter((v) => allowedSet.has(v.documentId));
    }

    if (filterDocumentId) {
      candidates = candidates.filter((v) => v.documentId === filterDocumentId);
    }

    if (filterCourse && filterCourse.toUpperCase() !== 'ALL') {
      const targetCourse = filterCourse.toUpperCase().trim();
      candidates = candidates.filter((v) => v.course.toUpperCase() === targetCourse);
    }

    const scored = [];

    for (const vectorRecord of candidates) {
      const similarity = this.cosineSimilarity(queryEmbedding, vectorRecord.embedding);

      if (similarity >= threshold) {
        scored.push({
          chunk: {
            chunkIndex: vectorRecord.chunkIndex,
            text: vectorRecord.text,
            charCount: vectorRecord.charCount,
            wordCount: vectorRecord.wordCount,
          },
          similarity: parseFloat(similarity.toFixed(4)),
          documentId: vectorRecord.documentId,
          documentTitle: vectorRecord.documentTitle,
          sourceFilename: vectorRecord.sourceFilename,
          course: vectorRecord.course,
          category: vectorRecord.category,
        });
      }
    }

    // Sort descending by similarity score
    scored.sort((a, b) => b.similarity - a.similarity);

    return scored.slice(0, topK);
  }

  /**
   * Computes the cosine similarity between two float vectors.
   * similarity = (A . B) / (||A|| * ||B||)
   *
   * @param {number[]} a
   * @param {number[]} b
   * @returns {number}
   */
  static cosineSimilarity(a, b) {
    if (a.length !== b.length) {
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Returns current statistics of the vector store.
   */
  static getStats() {
    this.load();
    const documentIds = new Set(this.vectors.map((v) => v.documentId));

    return {
      totalVectorChunks: this.vectors.length,
      indexedDocumentsCount: documentIds.size,
      storagePath: VECTOR_STORE_FILE,
    };
  }
}

export default VectorStoreService;

