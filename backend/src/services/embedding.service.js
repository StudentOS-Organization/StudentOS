import config from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

export class EmbeddingService {
  static isVerified = false;

  /**
   * Checks whether the configured embedding model is installed in local Ollama.
   * If not, returns guidance on the required pull command.
   *
   * @param {boolean} [forceRefresh=false]
   * @returns {Promise<{
   *   installed: boolean,
   *   model: string,
   *   requiredCommand?: string,
   *   message?: string
   * }>}
   */
  static async checkEmbeddingModel(forceRefresh = false) {
    if (this.isVerified && !forceRefresh) {
      return {
        installed: true,
        model: config.ollamaEmbedModel,
      };
    }

    try {
      const response = await fetch(`${config.ollamaBaseUrl}/api/tags`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000), // 15-second timeout for server responsiveness
      });

      if (!response.ok) {
        return {
          installed: false,
          model: config.ollamaEmbedModel,
          requiredCommand: `ollama pull ${config.ollamaEmbedModel}`,
          message: `Cannot connect to Ollama (HTTP ${response.status}). Make sure Ollama daemon is running.`,
        };
      }

      const data = await response.json();
      const modelNames = (data.models || []).map((m) => m.name || m.model);
      const isInstalled = modelNames.some(
        (name) => name === config.ollamaEmbedModel || name.startsWith(`${config.ollamaEmbedModel}:`)
      );

      if (!isInstalled) {
        this.isVerified = false;
        return {
          installed: false,
          model: config.ollamaEmbedModel,
          requiredCommand: `ollama pull ${config.ollamaEmbedModel}`,
          message: `Embedding model "${config.ollamaEmbedModel}" is not installed in Ollama. Please run "ollama pull ${config.ollamaEmbedModel}" in your terminal.`,
        };
      }

      this.isVerified = true;
      return {
        installed: true,
        model: config.ollamaEmbedModel,
      };
    } catch (err) {
      if (this.isVerified) {
        // If it was previously verified, don't flap to false on transient network timeouts
        return {
          installed: true,
          model: config.ollamaEmbedModel,
        };
      }

      return {
        installed: false,
        model: config.ollamaEmbedModel,
        requiredCommand: `ollama pull ${config.ollamaEmbedModel}`,
        message: `Ollama is unreachable at ${config.ollamaBaseUrl}: ${err.message}`,
      };
    }
  }

  /**
   * Generates a 768-dimensional float vector embedding for a single text string.
   *
   * @param {string} text
   * @returns {Promise<number[]>}
   */
  static async generateEmbedding(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      throw ApiError.badRequest('Cannot generate embedding for empty text.');
    }

    const embeddings = await this.generateEmbeddings([text]);
    return embeddings[0];
  }

  /**
   * Generates vector embeddings for an array of text strings.
   * Uses Ollama's /api/embed endpoint.
   *
   * @param {string[]} texts
   * @returns {Promise<Array<number[]>>}
   */
  static async generateEmbeddings(texts) {
    if (!texts || !Array.isArray(texts) || texts.length === 0) {
      return [];
    }

    // Verify embedding model availability if not previously verified
    if (!this.isVerified) {
      const status = await this.checkEmbeddingModel();
      if (!status.installed) {
        throw ApiError.internal(
          `Ollama embedding model "${config.ollamaEmbedModel}" is not installed. Required setup command: "${status.requiredCommand}"`,
          {
            code: 'EMBEDDING_MODEL_MISSING',
            requiredCommand: status.requiredCommand,
            model: config.ollamaEmbedModel,
          }
        );
      }
    }

    const url = `${config.ollamaBaseUrl}/api/embed`;

    // Process in batches of 10 to prevent Ollama memory exhaustion
    const batchSize = 10;
    const allEmbeddings = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);

      let response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            model: config.ollamaEmbedModel,
            input: batch,
          }),
          signal: AbortSignal.timeout(60000),
        });
      } catch (err) {
        logger.error(`Ollama embedding request failed at ${url}:`, err.message);
        throw ApiError.internal(
          `Failed to connect to Ollama embedding service (${config.ollamaEmbedModel}): ${err.message}`,
          { code: 'EMBEDDING_CONNECTION_FAILED' }
        );
      }

      if (!response.ok) {
        let errBody = {};
        try {
          errBody = await response.json();
        } catch (e) {
          errBody = { error: response.statusText };
        }

        logger.error(`Ollama embedding error (${response.status}):`, errBody);
        throw ApiError.internal(
          `Ollama embedding generation failed: ${errBody.error || response.statusText}`,
          { code: 'EMBEDDING_GENERATION_FAILED', details: errBody }
        );
      }

      const data = await response.json();
      if (!data.embeddings || !Array.isArray(data.embeddings)) {
        throw ApiError.internal('Invalid response structure received from Ollama embedding API.');
      }

      for (const emb of data.embeddings) {
        allEmbeddings.push(emb);
      }
    }

    logger.debug(`Generated ${allEmbeddings.length} embeddings with ${config.ollamaEmbedModel}`);
    return allEmbeddings;
  }
}

export default EmbeddingService;
