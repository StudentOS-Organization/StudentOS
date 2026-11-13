import express from 'express';
import cors from 'cors';
import config from './config/env.js';
import requestLogger from './middleware/requestLogger.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import apiRouter from './routes/index.js';

const app = express();

// 1. CORS Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or Postman)
      if (!origin) return callback(null, true);
      // In development allow localhost or clientUrl
      if (
        config.nodeEnv === 'development' ||
        origin === config.clientUrl ||
        origin.startsWith('http://localhost:')
      ) {
        return callback(null, true);
      }
      callback(new Error('Blocked by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  })
);

// 2. Body Parsing Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 3. Request Logging Middleware
app.use(requestLogger);

// 4. API Endpoints Mounting
app.use('/api', apiRouter);

// 5. Root Fallback
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'StudentOS Modular Backend API',
    version: '1.0.0',
    environment: config.nodeEnv,
    endpoints: {
      health: 'GET /api/health',
      chat: 'POST /api/chat',
      uploadDocument: 'POST /api/documents/upload',
      getDocuments: 'GET /api/documents',
      deleteDocument: 'DELETE /api/documents/:id',
    },
  });
});

// 6. 404 Handler for Unknown Routes
app.use(notFoundHandler);

// 7. Global Centralized Error Handling Middleware
app.use(errorHandler);

export default app;

