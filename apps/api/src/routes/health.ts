import { FastifyPluginAsync } from 'fastify';

export const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/health', async (request, reply) => {
    let dbStatus = 'disconnected';
    let redisStatus = 'disconnected';

    // Test Prisma DB connection
    try {
      await fastify.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch (err: any) {
      dbStatus = 'error: ' + (err.message || 'unknown');
    }

    // Test Redis connection
    try {
      const pingRes = await fastify.redis.ping();
      if (pingRes === 'PONG') {
        redisStatus = 'connected';
      }
    } catch (err: any) {
      redisStatus = 'error: ' + (err.message || 'unknown');
    }

    const isHealthy = dbStatus === 'connected' && redisStatus === 'connected';

    return reply.status(isHealthy ? 200 : 200).send({
      status: isHealthy ? 'healthy' : 'degraded',
      name: 'AutoPilot AI API',
      version: '1.0.0',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      services: {
        database: dbStatus,
        redis: redisStatus,
      },
    });
  });
};
