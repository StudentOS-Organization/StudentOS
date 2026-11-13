import config from '../config/env.js';
import { EmbeddingService } from './embedding.service.js';
import { VectorStoreService } from './vectorStore.service.js';
import { OllamaService } from './ollama.service.js';
import { PdfService } from './pdf.service.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

export class RagService {
  /**
   * Indexes a document's text into vector storage by splitting into chunks and embedding.
   *
   * @param {{
   *   id: string,
   *   title: string,
   *   course?: string,
   *   category?: string,
   *   originalFilename?: string,
   *   filename?: string,
   *   extractedText?: string,
   *   preparedChunks?: Array<{ chunkIndex: number, text: string }>
   * }} document
   * @returns {Promise<{ indexedChunksCount: number, documentId: string }>}
   */
  static async indexDocument(document) {
    if (!document || !document.id) {
      throw ApiError.badRequest('Invalid document data provided for vector indexing.');
    }

    let chunks = document.preparedChunks;

    // If chunks are not pre-computed, compute them now from text
    if (!chunks || !Array.isArray(chunks) || chunks.length === 0) {
      const fullText = document.extractedText || '';
      if (!fullText.trim()) {
        logger.warn(`Document ${document.id} has no text to index in vector store.`);
        return { indexedChunksCount: 0, documentId: document.id };
      }
      chunks = PdfService.chunkTextForRag(fullText);
    }

    if (chunks.length === 0) {
      return { indexedChunksCount: 0, documentId: document.id };
    }

    logger.info(
      `Indexing document "${document.title}" (${document.id}): generating embeddings for ${chunks.length} chunks with ${config.ollamaEmbedModel}...`
    );

    const chunkTexts = chunks.map((c) => c.text);
    const embeddings = await EmbeddingService.generateEmbeddings(chunkTexts);

    const chunkVectors = chunks.map((chunk, idx) => ({
      id: `vec-${document.id}-${chunk.chunkIndex || idx + 1}`,
      documentId: document.id,
      documentTitle: document.title,
      sourceFilename: document.originalFilename || document.filename || `${document.title}.pdf`,
      course: document.course || 'GEN 100',
      category: document.category || 'Lecture Notes',
      chunkIndex: chunk.chunkIndex || idx + 1,
      text: chunk.text,
      embedding: embeddings[idx],
    }));

    VectorStoreService.addVectors(chunkVectors);

    logger.info(`Successfully indexed ${chunkVectors.length} vector chunks for "${document.title}".`);
    return {
      indexedChunksCount: chunkVectors.length,
      documentId: document.id,
    };
  }

  /**
   * Executes a Genuine Retrieval-Augmented Generation (RAG) query:
   * 1. Embeds question using nomic-embed-text
   * 2. Retrieves top relevant chunks using cosine similarity search
   * 3. Sends ONLY the retrieved context to qwen3:4b
   * 4. Grounds answer with citations and sources
   *
   * @param {{
   *   question: string,
   *   documentId?: string,
   *   course?: string,
   *   topK?: number,
   *   threshold?: number,
   *   comprehensive?: boolean
   * }} params
   * @returns {Promise<{
   *   answer: string,
   *   isGrounded: boolean,
   *   sources: Array<{
   *     documentId: string,
   *     documentTitle: string,
   *     sourceFilename: string,
   *     course: string,
   *     similarity: number
   *   }>,
   *   retrievedChunks: Array<object>,
   *   model: string,
   *   embeddingModel: string
   * }>}
   */
  static async queryRag({
    question,
    documentId = null,
    course = null,
    topK = 3,
    threshold = 0.35,
    comprehensive = false,
  }) {
    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      throw ApiError.badRequest('Question string is required for RAG query.');
    }

    const trimmedQuestion = question.trim();

    // Auto-index document on-demand if specified documentId is not yet in vector store
    if (documentId) {
      VectorStoreService.load();
      const hasChunks = VectorStoreService.vectors.some((v) => v.documentId === documentId);
      if (!hasChunks) {
        try {
          const { DocumentService } = await import('./document.service.js');
          const docData = DocumentService.getExtractedText(documentId);
          if (docData && (docData.extractedText || (docData.preparedChunks && docData.preparedChunks.length > 0))) {
            logger.info(`Document "${documentId}" not yet indexed in vector store. Auto-indexing now...`);
            await this.indexDocument({
              id: docData.documentId,
              title: docData.title,
              course: docData.course,
              extractedText: docData.extractedText,
              preparedChunks: docData.preparedChunks,
            });
          }
        } catch (e) {
          logger.warn(`Could not auto-index document "${documentId}": ${e.message}`);
        }
      }
    }

    // 1. Generate embedding for student's question
    logger.info(`Generating question embedding for: "${trimmedQuestion.slice(0, 60)}..."`);
    const questionEmbedding = await EmbeddingService.generateEmbedding(trimmedQuestion);

    // 2. Perform Cosine Similarity Search
    const searchResults = VectorStoreService.search({
      queryEmbedding: questionEmbedding,
      topK,
      threshold,
      filterDocumentId: documentId,
      filterCourse: course,
    });

    logger.info(`RAG Search retrieved ${searchResults.length} relevant chunks (top score: ${searchResults[0]?.similarity || 0})`);

    // 3. Handle Case: No relevant information found in documents
    if (searchResults.length === 0) {
      return {
        answer:
          'I could not find relevant information in the uploaded academic documents to answer your question. Please verify your course documents or check official university announcements.',
        isGrounded: false,
        sources: [],
        retrievedChunks: [],
        model: config.ollamaModel,
        embeddingModel: config.ollamaEmbedModel,
      };
    }

    // 4. Construct Grounded Prompt with ONLY the retrieved chunks (NOT the entire document)
    let contextBlock = '=== RETRIEVED ACADEMIC CONTEXT ===\n';
    searchResults.forEach((res, index) => {
      contextBlock += `\n[Excerpt ${index + 1}] Source: "${res.sourceFilename}" (Course: ${res.course} | Chunk #${res.chunk.chunkIndex} | Relevance: ${(res.similarity * 100).toFixed(1)}%)\n`;
      contextBlock += `${res.chunk.text}\n`;
    });
    contextBlock += '\n=== END RETRIEVED CONTEXT ===';

    const ragSystemPrompt = `You are StudentOS Academic Assistant. Your task is to answer the student's question accurately and completely, strictly grounded in the retrieved academic excerpts below.

CRITICAL RULES:
1. Rely ONLY on the clear facts directly stated in the retrieved excerpts.
2. Do NOT invent, assume, or extrapolate dates, examination protocols, course codes, or professor names not present in the excerpts.
3. If the retrieved excerpts do not contain the answer, state clearly: "Based on the provided document excerpts, this information is not mentioned."
4. Directly cite the relevant details from the text. Keep answers structured and clean.
5. Answer directly. Do NOT output internal thoughts or <think> tags.
${comprehensive
    ? '6. This is a comprehensive request. Include every unit, chapter, topic, or item present in the retrieved excerpts. Do not stop after the first unit, and use numbered headings or a table so the student can verify coverage.'
    : '6. Keep the answer focused on the specific question while including all relevant details from the excerpts.'}`;

    const messages = [
      { role: 'system', content: ragSystemPrompt },
      {
        role: 'user',
        content: `${contextBlock}\n\nStudent Question: ${trimmedQuestion}\n\nGrounded Academic Answer:`,
      },
    ];

    // 5. Query qwen3:4b with grounded context
    const aiResult = await OllamaService.generateChat({
      messages,
      options: {
        temperature: 0.1,
        num_predict: comprehensive ? 3072 : 1024,
      },
    });

    // 6. Format unique source citations
    const sourceMap = new Map();
    for (const res of searchResults) {
      if (!sourceMap.has(res.documentId)) {
        sourceMap.set(res.documentId, {
          documentId: res.documentId,
          documentTitle: res.documentTitle,
          sourceFilename: res.sourceFilename,
          course: res.course,
          category: res.category,
          topSimilarity: res.similarity,
          matchingChunks: 1,
        });
      } else {
        const s = sourceMap.get(res.documentId);
        s.matchingChunks += 1;
        s.topSimilarity = Math.max(s.topSimilarity, res.similarity);
      }
    }

    const sources = Array.from(sourceMap.values()).map((s) => ({
      documentId: s.documentId,
      documentTitle: s.documentTitle,
      sourceFilename: s.sourceFilename,
      course: s.course,
      category: s.category,
      similarity: s.topSimilarity,
    }));

    return {
      answer: aiResult.content,
      isGrounded: true,
      sources,
      retrievedChunks: searchResults.map((r) => ({
        sourceFilename: r.sourceFilename,
        course: r.course,
        chunkIndex: r.chunk.chunkIndex,
        similarity: r.similarity,
        text: r.chunk.text,
      })),
      model: aiResult.model,
      embeddingModel: config.ollamaEmbedModel,
    };
  }
}

export default RagService;
