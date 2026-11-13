import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import config from '../config/env.js';

/**
 * 404 Not Found handler for undefined routes.
 */
export function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Endpoint not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Global centralized error-handling middleware.
 */
export function errorHandler(err, req, res, next) {
  let error = err;

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      error = ApiError.badRequest(
        `File exceeds maximum upload limit of ${config.maxFileSizeMb}MB`,
        { code: err.code }
      );
    } else {
      error = ApiError.badRequest(`File upload error: ${err.message}`, { code: err.code });
    }
  }

  // Convert standard Error into ApiError if needed
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'An unexpected internal error occurred';
    error = new ApiError(statusCode, message, null);
    error.stack = err.stack;
  }

  // Log error if server fault
  if (error.statusCode >= 500) {
    logger.error(`[Unhandled Error] ${error.message}`, error.stack);
  }

  const response = {
    success: false,
    error: {
      message: error.message,
      statusCode: error.statusCode,
      ...(error.details ? { details: error.details } : {}),
      ...(config.nodeEnv === 'development' ? { stack: error.stack } : {}),
    },
  };

  res.status(error.statusCode).json(response);
}

export default errorHandler;

