import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from .env located at backend root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/studentos',
  jwt: {
    secret: process.env.JWT_SECRET || 'studentos_dev_secret_key_2026_jwt_token_auth',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  admin: {
    defaultEmail: process.env.ADMIN_DEFAULT_EMAIL || 'admin@studentos.internal',
    defaultPassword: process.env.ADMIN_DEFAULT_PASSWORD || 'Admin@StudentOS2026!',
    defaultName: process.env.ADMIN_DEFAULT_NAME || 'System Administrator',
  },
  uploadDir: path.resolve(__dirname, '../../uploads'),
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 25,
  ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, ''),
  ollamaModel: process.env.OLLAMA_MODEL || 'qwen3:4b',
  ollamaEmbedModel: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
  email: {
    smtpHost: process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com',
    smtpPort: parseInt(process.env.BREVO_SMTP_PORT, 10) || 587,
    smtpUser: process.env.BREVO_SMTP_USER || '',
    smtpKey: process.env.BREVO_SMTP_KEY || '',
    fromEmail: process.env.BREVO_FROM_EMAIL || '',
    fromName: process.env.BREVO_FROM_NAME || 'StudentOS',
  },
};

export default config;
