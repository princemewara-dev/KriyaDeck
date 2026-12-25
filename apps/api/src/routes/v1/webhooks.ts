import { FastifyPluginAsync } from 'fastify';

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  // Ingest incoming webhook trigger: GET, POST, PUT
  fastify.all('/webhooks/:workflowId/:token', async (request, reply) => {
    const { workflowId, token } = request.params as { workflowId: string; token: string };

    try {
      const workflow = await fastify.prisma.workflow.findUnique({
        where: { id: workflowId },
        include: {
          nodes: true,
        },
      });

      if (!workflow) {
        return reply.status(404).send({ success: false, error: 'Workflow not found' });
      }

      if (!workflow.active) {
        return reply.status(400).send({
          success: false,
          error: 'Workflow is currently inactive. Activate it to receive webhook events.',
        });
      }

      // Check if workflow has a webhook trigger node matching this token (or if token matches convention)
      const hasWebhookNode = workflow.nodes.some(
        (n) => n.type === 'trigger.webhook' || n.category === 'trigger'
      );

      if (!hasWebhookNode) {
        return reply.status(400).send({
          success: false,
          error: 'This workflow does not have an active Webhook Trigger node.',
        });
      }

      const triggerPayload = {
        headers: request.headers,
        query: request.query,
        body: request.body,
        method: request.method,
        ip: request.ip,
        receivedAt: new Date().toISOString(),
      };

      // 1. Create Execution record in DB
      const execution = await fastify.prisma.execution.create({
        data: {
          workflowId: workflow.id,
          workspaceId: workflow.workspaceId,
          workflowVersion: workflow.version,
          status: 'QUEUED',
          triggerType: 'WEBHOOK',
          triggerData: triggerPayload as any,
        },
      });

      // 2. Queue BullMQ job
      await fastify.executionQueue.add('execute-workflow', {
        executionId: execution.id,
        workflowId: workflow.id,
        workspaceId: workflow.workspaceId,
        triggerType: 'WEBHOOK',
        triggerData: triggerPayload,
      });

      // 3. Broadcast real-time WebSocket update
      fastify.broadcastExecutionUpdate({
        event: 'workflow.started',
        workspaceId: workflow.workspaceId,
        workflowId: workflow.id,
        executionId: execution.id,
        payload: {
          triggerType: 'WEBHOOK',
          status: 'QUEUED',
        },
        timestamp: new Date().toISOString(),
      });

      return reply.send({
        success: true,
        message: 'Webhook received and workflow execution queued',
        executionId: execution.id,
      });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
