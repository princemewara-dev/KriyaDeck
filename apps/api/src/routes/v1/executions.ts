import { FastifyPluginAsync } from 'fastify';

export const executionRoutes: FastifyPluginAsync = async (fastify) => {
  // Execute a workflow immediately (Manual / Test execution)
  fastify.post('/workflows/:id/execute', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { triggerData } = (request.body as any) || {};
    const workspaceId = (request.headers['x-workspace-id'] as string) || 'default-workspace';

    try {
      const workflow = await fastify.prisma.workflow.findUnique({
        where: { id },
      });

      if (!workflow) {
        return reply.status(404).send({ success: false, error: 'Workflow not found' });
      }

      // 1. Create Execution record in DB
      const execution = await fastify.prisma.execution.create({
        data: {
          workflowId: workflow.id,
          workspaceId: workflow.workspaceId,
          workflowVersion: workflow.version,
          status: 'QUEUED',
          triggerType: 'MANUAL',
          triggerData: triggerData || { source: 'dashboard_test' },
        },
      });

      // 2. Queue BullMQ job
      await fastify.executionQueue.add('execute-workflow', {
        executionId: execution.id,
        workflowId: workflow.id,
        workspaceId: workflow.workspaceId,
        triggerType: 'MANUAL',
        triggerData,
      });

      // 3. Broadcast WebSocket event
      fastify.broadcastExecutionUpdate({
        event: 'workflow.started',
        workspaceId: workflow.workspaceId,
        workflowId: workflow.id,
        executionId: execution.id,
        payload: {
          status: 'QUEUED',
          startedAt: execution.startedAt,
        },
        timestamp: new Date().toISOString(),
      });

      return reply.status(201).send({
        success: true,
        data: {
          executionId: execution.id,
          status: execution.status,
          workflowId: workflow.id,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // List executions
  fastify.get('/executions', async (request, reply) => {
    const { workflowId } = request.query as { workflowId?: string };
    const where = workflowId ? { workflowId } : {};

    try {
      const executions = await fastify.prisma.execution.findMany({
        where,
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          workflow: {
            select: { name: true },
          },
          _count: {
            select: { nodeExecutions: true, logs: true },
          },
        },
      });

      return reply.send({ success: true, data: executions });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Get execution details with node executions and logs
  fastify.get('/executions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const execution = await fastify.prisma.execution.findUnique({
        where: { id },
        include: {
          workflow: true,
          nodeExecutions: {
            orderBy: { createdAt: 'asc' },
          },
          logs: {
            orderBy: { timestamp: 'asc' },
          },
        },
      });

      if (!execution) {
        return reply.status(404).send({ success: false, error: 'Execution not found' });
      }

      return reply.send({ success: true, data: execution });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Cancel running execution
  fastify.post('/executions/:id/cancel', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const updated = await fastify.prisma.execution.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          finishedAt: new Date(),
        },
      });

      return reply.send({ success: true, data: updated });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
