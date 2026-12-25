import { FastifyPluginAsync } from 'fastify';

export const v1Routes: FastifyPluginAsync = async (fastify) => {

  // Dashboard Stats summary endpoint
  fastify.get('/dashboard/stats', async (request, reply) => {
    try {
      const [totalWorkflows, activeWorkflows, totalExecutions, failedExecutions] =
        await Promise.all([
          fastify.prisma.workflow.count().catch(() => 0),
          fastify.prisma.workflow.count({ where: { active: true } }).catch(() => 0),
          fastify.prisma.execution.count().catch(() => 0),
          fastify.prisma.execution.count({ where: { status: 'FAILED' } }).catch(() => 0),
        ]);

      return reply.send({
        success: true,
        data: {
          totalWorkflows,
          activeWorkflows,
          totalExecutions,
          failedExecutions,
          aiAgentTasks: 0,
        },
      });
    } catch (err: any) {
      return reply.send({
        success: true,
        data: {
          totalWorkflows: 0,
          activeWorkflows: 0,
          totalExecutions: 0,
          failedExecutions: 0,
          aiAgentTasks: 0,
        },
      });
    }
  });

  // Integrations endpoint
  fastify.get('/integrations', async (request, reply) => {
    return reply.send({
      success: true,
      data: [
        { id: 'gmail', name: 'Gmail', category: 'communication', status: 'available' },
        { id: 'slack', name: 'Slack', category: 'communication', status: 'available' },
        { id: 'postgres', name: 'PostgreSQL', category: 'data', status: 'available' },
        { id: 'openai', name: 'OpenAI', category: 'ai', status: 'available' },
        { id: 'anthropic', name: 'Anthropic', category: 'ai', status: 'available' },
        { id: 'ollama', name: 'Ollama (Local AI)', category: 'ai', status: 'available' },
        { id: 'google_sheets', name: 'Google Sheets', category: 'productivity', status: 'available' },
        { id: 'github', name: 'GitHub', category: 'developer', status: 'available' },
      ],
    });
  });
};
