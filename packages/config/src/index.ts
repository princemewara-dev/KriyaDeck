import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

// Load .env from root if available
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config(); // fallback to local

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default('0.0.0.0'),
  WEB_URL: z.string().default('http://localhost:3000'),
  API_URL: z.string().default('http://localhost:4000'),
  WS_URL: z.string().default('ws://localhost:4000/ws'),

  // Database
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/autopilot_ai?schema=public'),

  // Redis
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Security
  JWT_SECRET: z.string().default('autopilot-jwt-super-secret-key-change-in-production-min-32-chars'),
  ENCRYPTION_KEY: z
    .string()
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  CORS_ORIGINS: z.string().optional().default(''),

  // Automation workspace
  AUTOMATION_WORKSPACE_PATH: z.string().default('./automation-workspace'),

  // AI Providers (Ollama is 100% free local offline; Groq/OpenRouter/Gemini offer free tiers)
  OPENAI_API_KEY: z.string().optional().default(''),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  GOOGLE_AI_API_KEY: z.string().optional().default(''),
  GROQ_API_KEY: z.string().optional().default(''),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),

  // OAuth
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().optional().default(''),
  SLACK_CLIENT_ID: z.string().optional().default(''),
  SLACK_CLIENT_SECRET: z.string().optional().default(''),
  SLACK_REDIRECT_URI: z.string().optional().default(''),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export function loadConfig(): EnvConfig {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment configuration:', result.error.format());
    throw new Error('Invalid environment configuration');
  }
  const cfg = result.data;
  if (cfg.NODE_ENV === 'production') {
    const isDefaultJwt = cfg.JWT_SECRET === 'autopilot-jwt-super-secret-key-change-in-production-min-32-chars';
    const isDefaultEnc = cfg.ENCRYPTION_KEY === '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    if (isDefaultJwt || isDefaultEnc) {
      throw new Error(
        'Refusing to start in production with default JWT_SECRET or ENCRYPTION_KEY. Set unique secrets in .env.'
      );
    }
  }
  return cfg;
}

export const config = loadConfig();
