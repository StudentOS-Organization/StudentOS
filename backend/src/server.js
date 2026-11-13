import app from './app.js';
import config from './config/env.js';
import logger from './utils/logger.js';

const PORT = config.port;

const server = app.listen(PORT, () => {
  logger.info(`StudentOS Backend running in [${config.nodeEnv}] mode on port ${PORT}`);
  logger.info(`Health check available at: http://localhost:${PORT}/api/health`);
  logger.info(`API Base route: http://localhost:${PORT}/api`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Graceful shutdown
function handleGracefulShutdown(signal) {
  logger.info(`${signal} received. Initiating graceful shutdown...`);
  server.close(() => {
    logger.info('HTTP server closed. Exiting process.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forcefully terminating process after timeout.');
    process.exit(1);
  }, 5000);
}

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

export default server;
