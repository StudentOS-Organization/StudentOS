import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { runBootstrap } from '../src/config/bootstrap.js';
import { logger } from '../src/utils/logger.js';

async function seed() {
  try {
    logger.info('--- Starting StudentOS Database Seeder ---');
    await connectDatabase();
    await runBootstrap();
    logger.info('--- Seeding Completed Successfully ---');
  } catch (error) {
    logger.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

seed();
