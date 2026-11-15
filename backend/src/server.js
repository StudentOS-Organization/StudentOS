import app from './app.js';
import config from './config/env.js';
import logger from './utils/logger.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { runBootstrap } from './config/bootstrap.js';

const PORT = config.port;

let server;

async function startServer() {
  try {
    // 1. Establish MongoDB connection
    await connectDatabase();

    // 2. Run initial seed & bootstrap (Departments + Main Admin)
    await runBootstrap();

    // 3. Start HTTP server
    server = app.listen(PORT, () => {
      logger.info(`StudentOS Backend running in [${config.nodeEnv}] mode on port ${PORT}`);
      logger.info(`Health check available at: http://localhost:${PORT}/api/health`);
      logger.info(`API Base route: http://localhost:${PORT}/api`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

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
async function handleGracefulShutdown(signal) {
  logger.info(`${signal} received. Initiating graceful shutdown...`);
  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed.');
      await disconnectDatabase();
      logger.info('Exiting process cleanly.');
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }

  setTimeout(() => {
    logger.error('Forcefully terminating process after timeout.');
    process.exit(1);
  }, 5000);
}

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

export default server;
