import mongoose from 'mongoose';
import { env } from './environment.js';
import { logger } from './logger.js';

let cachedConnection = null;
let connectionPromise = null;

export async function connectDatabase(uri = env.MONGODB_URI) {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  mongoose.set('strictQuery', true);

  connectionPromise = mongoose
    .connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    })
    .then((conn) => {
      cachedConnection = conn;
      logger.info('Connected to MongoDB');
      return conn;
    })
    .catch((err) => {
      connectionPromise = null;
      logger.error({ err: err.message }, 'MongoDB connection failed');
      throw err;
    });

  return connectionPromise;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cachedConnection = null;
  connectionPromise = null;
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}
