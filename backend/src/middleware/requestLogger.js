import { logger } from '../utils/logger.js';

/**
 * Middleware that logs each incoming HTTP request and response metrics.
 */
export function requestLogger(req, res, next) {
  const startTime = process.hrtime();

  res.on('finish', () => {
    const diff = process.hrtime(startTime);
    const timeInMs = (diff[0] * 1000 + diff[1] / 1e6).toFixed(2);
    const status = res.statusCode;

    const logMessage = `HTTP ${req.method} ${req.originalUrl} ${status} - ${timeInMs}ms`;

    if (status >= 500) {
      logger.error(logMessage);
    } else if (status >= 400) {
      logger.warn(logMessage);
    } else {
      logger.info(logMessage);
    }
  });

  next();
}

export default requestLogger;

