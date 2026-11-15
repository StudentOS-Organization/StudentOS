import config from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

export class OllamaService {
  /**
   * Verifies connectivity to the local Ollama daemon and checks for the configured model.
   * @returns {Promise<{ available: boolean, modelFound: boolean, models: string[] }>}
   */
  static async checkConnection() {
    try {
      const response = await fetch(`${config.ollamaBaseUrl}/api/tags`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        return {
          available: false,
          modelFound: false,
          error: `Ollama returned HTTP ${response.status}`,
          models: [],
        };
      }

      const data = await response.json();
      const modelNames = (data.models || []).map((m) => m.name || m.model);
      const modelFound = modelNames.some(
        (name) => name === config.ollamaModel || name.startsWith(`${config.ollamaModel}:`)
      );

      return {
        available: true,
        modelFound,
        models: modelNames,
      };
    } catch (err) {
      return {
        available: false,
        modelFound: false,
        error: err.message,
        models: [],
      };
    }
  }

  /**
   * Generates a chat response using the local Ollama /api/chat HTTP endpoint.
   * @param {Array<{ role: string, content: string }>} messages
   * @param {object} [options]
   * @returns {Promise<{ content: string, model: string, totalDuration?: number, evalCount?: number }>}
   */
  static async generateChat({ messages, options = {} }) {
    const url = `${config.ollamaBaseUrl}/api/chat`;

    logger.info(`Sending prompt to local Ollama (${config.ollamaModel}) at ${url}`);

    const payload = {
      model: config.ollamaModel,
      messages,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.2,
        num_predict: options.num_predict ?? 2048,
        ...(options.top_p ? { top_p: options.top_p } : {}),
      },
    };

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(180000), // 3-minute timeout for complex completions
      });
    } catch (fetchError) {
      logger.error(`Failed to connect to Ollama at ${config.ollamaBaseUrl}:`, fetchError.message);

      if (fetchError.name === 'TimeoutError') {
        throw ApiError.internal(
          `Ollama request timed out after 180 seconds while generating with model "${config.ollamaModel}".`,
          { code: 'OLLAMA_TIMEOUT' }
        );
      }

      throw ApiError.internal(
        `Unable to reach local Ollama server at ${config.ollamaBaseUrl}. Please ensure the Ollama service is running on your machine.`,
        {
          code: 'OLLAMA_CONNECTION_FAILED',
          targetUrl: config.ollamaBaseUrl,
          details: fetchError.message,
        }
      );
    }

    if (!response.ok) {
      let errorBody = {};
      try {
        errorBody = await response.json();
      } catch (e) {
        errorBody = { error: response.statusText };
      }

      logger.error(`Ollama returned error status ${response.status}:`, errorBody);

      if (response.status === 404) {
        throw ApiError.internal(
          `Ollama model "${config.ollamaModel}" not found. Please ensure it is pulled using "ollama run ${config.ollamaModel}".`,
          { code: 'OLLAMA_MODEL_NOT_FOUND', error: errorBody }
        );
      }

      throw ApiError.internal(
        `Ollama generation failed: ${errorBody.error || response.statusText}`,
        { code: 'OLLAMA_GENERATION_FAILED', statusCode: response.status, details: errorBody }
      );
    }

    const data = await response.json();
    let rawContent = data.message?.content || '';

    // If model output contains <think> tags (reasoning model), extract final clean response
    let cleanContent = rawContent;
    if (rawContent.includes('<think>')) {
      if (rawContent.includes('</think>')) {
        const afterThink = rawContent.split('</think>').pop().trim();
        if (afterThink.length > 0) {
          cleanContent = afterThink;
        } else {
          cleanContent = rawContent.replace(/<\/?think>/gi, '').trim();
        }
      } else {
        cleanContent = rawContent.replace(/<think>/gi, '').trim();
      }
    }

    logger.info(
      `Ollama (${config.ollamaModel}) response received. Tokens: ${data.eval_count || 'N/A'}`
    );

    return {
      content: cleanContent,
      rawContent,
      model: data.model || config.ollamaModel,
      totalDuration: data.total_duration,
      evalCount: data.eval_count,
    };
  }
}

export default OllamaService;

