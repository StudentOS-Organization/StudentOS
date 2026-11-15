import mongoose from 'mongoose';
import config from './env.js';
import { logger } from '../utils/logger.js';

let isConnected = false;

/**
 * Connects to the MongoDB database using Mongoose.
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDatabase() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  try {
    mongoose.connection.on('connected', () => {
      isConnected = true;
      logger.info(`MongoDB connected successfully to ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    });

    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      logger.warn('MongoDB disconnected.');
    });

    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
    });

    isConnected = true;
    return mongoose;
  } catch (error) {
    logger.error('Failed to establish MongoDB connection:', error.message);
    throw error;
  }
}

/**
 * Disconnects from the MongoDB database.
 */
export async function disconnectDatabase() {
  if (isConnected || mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('MongoDB disconnected cleanly.');
  }
}

export default { connectDatabase, disconnectDatabase };
