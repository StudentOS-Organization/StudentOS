import fs from 'fs';
import { PDFParse } from 'pdf-parse';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export class PdfService {
  /**
   * Extracts text, page count, and metadata from a PDF file or buffer.
   * Handles empty, corrupted, and password-protected PDFs with descriptive errors.
   *
   * @param {string|Buffer} source - File path string or raw Buffer
   * @returns {Promise<{
   *   text: string,
   *   pageCount: number,
   *   wordCount: number,
   *   characterCount: number,
   *   pages: Array<{ pageNumber: number, text: string }>,
   *   preparedChunks: Array<{ chunkIndex: number, text: string, charCount: number, wordCount: number }>
   * }>}
   */
  static async extractPdfText(source) {
    let buffer;

    if (typeof source === 'string') {
      if (!fs.existsSync(source)) {
        throw ApiError.notFound(`PDF file not found on disk: ${source}`);
      }
      buffer = fs.readFileSync(source);
    } else if (Buffer.isBuffer(source)) {
      buffer = source;
    } else {
      throw ApiError.badRequest('Invalid PDF source. Expected a file path or Buffer.');
    }

    // 1. Check for empty file
    if (!buffer || buffer.length === 0) {
      throw ApiError.badRequest(
        'The uploaded PDF file is completely empty (0 bytes).',
        { code: 'EMPTY_PDF' }
      );
    }

    // 2. Validate PDF signature (magic bytes "%PDF-")
    const pdfHeader = buffer.slice(0, 5).toString('ascii');
    if (pdfHeader !== '%PDF-') {
      throw ApiError.badRequest(
        'Invalid or unsupported PDF file. The file lacks the standard %PDF header.',
        { code: 'INVALID_PDF_HEADER' }
      );
    }

    let parser;
    let textResult;
    try {
      parser = new PDFParse({ data: buffer });
      textResult = await parser.getText();
    } catch (parseError) {
      logger.error('Failed to parse PDF document:', parseError.message);

      if (parseError.name === 'PasswordException' || parseError.message?.includes('password')) {
        throw ApiError.badRequest(
          'The uploaded PDF is password-protected and cannot be parsed.',
          { code: 'PASSWORD_PROTECTED_PDF' }
        );
      }

      throw ApiError.badRequest(
        `Unable to parse PDF content. The file appears to be corrupted or malformed (${parseError.message}).`,
        { code: 'CORRUPTED_PDF', details: parseError.message }
      );
    } finally {
      if (parser) {
        try {
          await parser.destroy();
        } catch (e) {
          // ignore cleanup errors
        }
      }
    }

    const rawText = (textResult.text || '').trim();
    const pageCount = textResult.total || (textResult.pages ? textResult.pages.length : 1);

    // 3. Handle PDFs with zero pages or empty pages
    if (pageCount === 0) {
      throw ApiError.badRequest(
        'The uploaded PDF contains 0 pages.',
        { code: 'EMPTY_PDF_PAGES' }
      );
    }

    // Check if text was extracted (some PDFs are pure scanned images without OCR)
    const wordCount = rawText ? rawText.split(/\s+/).filter(Boolean).length : 0;
    const characterCount = rawText.length;

    // Build per-page text representations
    const pages = (textResult.pages || []).map((pageData, index) => ({
      pageNumber: index + 1,
      text: typeof pageData === 'string' ? pageData.trim() : (pageData?.text || '').trim(),
    }));

    // 4. Prepare text chunks for upcoming RAG pipeline (Phase 6)
    // Splits text into semantic paragraph/window chunks with token approximations
    const preparedChunks = this.chunkTextForRag(rawText);

    logger.info(
      `PDF parsed successfully: ${pageCount} pages, ${wordCount} words, ${preparedChunks.length} RAG chunks prepared.`
    );

    return {
      text: rawText,
      pageCount,
      wordCount,
      characterCount,
      hasText: rawText.length > 0,
      pages,
      preparedChunks,
    };
  }

  /**
   * Prepares extracted text into standardized chunks for the upcoming RAG pipeline (Phase 6).
   * Uses paragraph-aware chunking with sliding window bounds (approx. 500-800 characters).
   *
   * @param {string} fullText
   * @param {number} [maxChunkSize=600]
   * @param {number} [overlap=80]
   * @returns {Array<{ chunkIndex: number, text: string, charCount: number, wordCount: number }>}
   */
  static chunkTextForRag(fullText, maxChunkSize = 600, overlap = 80) {
    if (!fullText || fullText.trim().length === 0) {
      return [];
    }

    const paragraphs = fullText.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
    const chunks = [];
    let currentChunk = '';
    let chunkIndex = 1;

    for (const paragraph of paragraphs) {
      const cleanPara = paragraph.trim().replace(/\s+/g, ' ');

      if (currentChunk.length + cleanPara.length + 1 <= maxChunkSize) {
        currentChunk += (currentChunk ? '\n\n' : '') + cleanPara;
      } else {
        if (currentChunk) {
          chunks.push({
            chunkIndex,
            text: currentChunk,
            charCount: currentChunk.length,
            wordCount: currentChunk.split(/\s+/).length,
          });
          chunkIndex++;

          // Slide overlap
          const words = currentChunk.split(/\s+/);
          const overlapWords = words.slice(-Math.min(15, words.length)).join(' ');
          currentChunk = overlapWords + '\n\n' + cleanPara;
        } else {
          // Paragraph itself is larger than maxChunkSize, split into chunks
          for (let i = 0; i < cleanPara.length; i += maxChunkSize - overlap) {
            const piece = cleanPara.substring(i, i + maxChunkSize);
            chunks.push({
              chunkIndex,
              text: piece,
              charCount: piece.length,
              wordCount: piece.split(/\s+/).length,
            });
            chunkIndex++;
          }
          currentChunk = '';
        }
      }
    }

    if (currentChunk.trim().length > 0) {
      chunks.push({
        chunkIndex,
        text: currentChunk.trim(),
        charCount: currentChunk.trim().length,
        wordCount: currentChunk.trim().split(/\s+/).length,
      });
    }

    return chunks;
  }
}

export default PdfService;

