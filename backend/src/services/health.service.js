import mongoose from 'mongoose';
import config from '../config/env.js';
import { OllamaService } from './ollama.service.js';
import { EmbeddingService } from './embedding.service.js';
import { VectorStoreService } from './vectorStore.service.js';

export class HealthService {
  /**
   * Generates health status diagnostic metrics including Ollama, MongoDB, and RAG status.
   */
  static async getHealthStatus() {
    const memory = process.memoryUsage();
    const ollamaStatus = await OllamaService.checkConnection();
    const embedStatus = await EmbeddingService.checkEmbeddingModel();
    const vectorStats = VectorStoreService.getStats();
    const dbConnected = mongoose.connection.readyState === 1;

    return {
      status: 'ok',
      message: 'StudentOS API is healthy and operational',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: config.nodeEnv,
      version: '1.0.0',
      database: {
        connected: dbConnected,
        state: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown',
        host: dbConnected ? mongoose.connection.host : null,
        port: dbConnected ? mongoose.connection.port : null,
        name: dbConnected ? mongoose.connection.name : null,
      },
      ai: {
        provider: 'ollama',
        baseUrl: config.ollamaBaseUrl,
        configuredModel: config.ollamaModel,
        configuredEmbedModel: config.ollamaEmbedModel,
        connected: ollamaStatus.available,
        modelFound: ollamaStatus.modelFound,
        embedModelInstalled: embedStatus.installed,
        ragReady: embedStatus.installed && ollamaStatus.modelFound,
      },
      rag: {
        vectorStats,
      },
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        memoryUsageMb: {
          rss: (memory.rss / (1024 * 1024)).toFixed(1),
          heapUsed: (memory.heapUsed / (1024 * 1024)).toFixed(1),
          heapTotal: (memory.heapTotal / (1024 * 1024)).toFixed(1),
        },
      },
    };
  }
}

export default HealthService;
