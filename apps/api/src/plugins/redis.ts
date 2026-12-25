import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { Redis } from 'ioredis';
import { Queue } from 'bullmq';
import { config } from '@autopilot/config';

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis;
    executionQueue: Queue;
  }
}

const redisPlugin: FastifyPluginAsync = async (fastify) => {
  let redis: Redis | null = null;
  let executionQueue: any = null;

  try {
    redis = new Redis({
      host: config.REDIS_HOST,
      port: config.REDIS_PORT,
      password: config.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 3) return null; // stop spamming if offline
        return Math.min(times * 300, 1000);
      },
    });

    redis.on('error', (err) => {
      fastify.log.warn({ msg: 'Redis offline / fallback mode', error: err.message });
    });

    await redis.connect().catch((err) => {
      fastify.log.warn({ msg: 'Redis not running locally - queue will operate in mock/offline mode', error: err.message });
    });

    executionQueue = new Queue('workflow-execution', {
      connection: redis as any,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    });
  } catch (err: any) {
    fastify.log.warn({ msg: 'Failed initializing Redis queue', error: err.message });
  }

  fastify.decorate('redis', redis || ({
    ping: async () => 'OFFLINE_MOCK',
    status: 'offline',
    disconnect: () => {},
  } as any));

  fastify.decorate('executionQueue', executionQueue || ({
    add: async () => ({ id: 'mock-job-' + Date.now() }),
    close: async () => {},
  } as any));

  fastify.addHook('onClose', async () => {
    if (executionQueue?.close) await executionQueue.close();
    if (redis?.disconnect) redis.disconnect();
  });
};

export default fp(redisPlugin, { name: 'redis-bullmq' });
