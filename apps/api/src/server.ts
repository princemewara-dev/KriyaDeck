import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import { config } from '@autopilot/config';

import prismaPlugin from './plugins/prisma.js';
import redisPlugin from './plugins/redis.js';
import websocketPlugin from './plugins/websocket.js';
import authPlugin from './plugins/auth.js';
import { healthRoutes } from './routes/health.js';
import { v1Routes } from './routes/v1/index.js';
import { authRoutes } from './routes/v1/auth.js';
import { workspaceRoutes } from './routes/v1/workspaces.js';
import { workflowRoutes } from './routes/v1/workflows.js';
import { executionRoutes } from './routes/v1/executions.js';
import { webhookRoutes } from './routes/v1/webhooks.js';
import { aiRoutes } from './routes/v1/ai.js';
import { credentialRoutes } from './routes/v1/credentials.js';
import { approvalRoutes } from './routes/v1/approvals.js';

export async function buildServer() {
  const fastify = Fastify({
    logger: {
      level: config.NODE_ENV === 'development' ? 'info' : 'warn',
    },
    disableRequestLogging: config.NODE_ENV === 'production',
  });

  // Security & Utility Plugins
  await fastify.register(helmet, {
    contentSecurityPolicy: false, // For API & WS
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
  });

  const allowedExtraOrigins = (config.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await fastify.register(cors, {
    origin: (origin, cb) => {
      // Allow requests with no origin (native mobile apps, curl, server-to-server)
      if (!origin) {
        cb(null, true);
        return;
      }
      const isLocalOrCapacitor = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin) ||
        origin.startsWith('capacitor://');
      const isConfigured = origin === config.WEB_URL || allowedExtraOrigins.includes(origin);
      if (isLocalOrCapacitor || isConfigured || config.NODE_ENV !== 'production') {
        cb(null, true);
        return;
      }
      cb(new Error('CORS origin not allowed'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-workspace-id'],
  });

  await fastify.register(sensible);

  // Core Data, Auth & Messaging Plugins
  await fastify.register(prismaPlugin);
  await fastify.register(redisPlugin);
  await fastify.register(websocketPlugin);
  await fastify.register(authPlugin);

  // Register Routes
  await fastify.register(healthRoutes, { prefix: '/api' });
  await fastify.register(v1Routes, { prefix: '/api/v1' });
  await fastify.register(authRoutes, { prefix: '/api/v1' });
  await fastify.register(workspaceRoutes, { prefix: '/api/v1' });
  await fastify.register(workflowRoutes, { prefix: '/api/v1' });
  await fastify.register(executionRoutes, { prefix: '/api/v1' });
  await fastify.register(webhookRoutes, { prefix: '/api/v1' });
  await fastify.register(aiRoutes, { prefix: '/api/v1' });
  await fastify.register(credentialRoutes, { prefix: '/api/v1' });
  await fastify.register(approvalRoutes, { prefix: '/api/v1' });

  // Root welcome
  fastify.get('/', async () => {
    return {
      name: 'AutoPilot AI Automation Server',
      status: 'online',
      docs: '/api/health',
    };
  });

  return fastify;
}

async function start() {
  try {
    const server = await buildServer();
    const address = await server.listen({
      port: config.PORT,
      host: config.HOST,
    });
    console.log(`AutoPilot AI API server is running at: ${address}`);
    console.log(`WebSocket endpoint available at: ws://${config.HOST}:${config.PORT}/ws`);
  } catch (err) {
    console.error('Fatal error starting AutoPilot AI API server:', err);
    process.exit(1);
  }
}

start();

