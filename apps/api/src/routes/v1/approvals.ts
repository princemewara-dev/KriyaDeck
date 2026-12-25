import { FastifyPluginAsync } from 'fastify';

export const approvalRoutes: FastifyPluginAsync = async (fastify) => {
  // List approval requests (pending or filtered by status)
  fastify.get('/approvals', async (request, reply) => {
    const { status, executionId } = request.query as { status?: string; executionId?: string };
    const workspaceId = (request.headers['x-workspace-id'] as string) || 'default-workspace';

    const where: any = {};
    if (status) {
      where.status = status;
    }
    if (executionId) {
      where.executionId = executionId;
    }

    try {
      const approvals = await fastify.prisma.approvalRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          execution: {
            include: {
              workflow: {
                select: { id: true, name: true },
              },
            },
          },
        },
      });

      return reply.send({ success: true, data: approvals });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Decision endpoint: Approve or Reject
  fastify.post('/approvals/:id/decision', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { decision, reason } = (request.body as any) || {};

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return reply.status(400).send({ success: false, error: 'Decision must be APPROVED or REJECTED' });
    }

    try {
      const approval = await fastify.prisma.approvalRequest.findUnique({
        where: { id },
        include: {
          execution: true,
        },
      });

      if (!approval) {
        return reply.status(404).send({ success: false, error: 'Approval request not found' });
      }

      if (approval.status !== 'PENDING') {
        return reply.status(400).send({ success: false, error: `Approval is already ${approval.status}` });
      }

      // 1. Update ApprovalRequest record
      const updatedApproval = await fastify.prisma.approvalRequest.update({
        where: { id },
        data: {
          status: decision,
          respondedAt: new Date(),
        },
      });

      const execution = approval.execution;

      if (decision === 'APPROVED') {
        // Re-queue BullMQ execution job to resume from checkpoint
        await fastify.executionQueue.add('execute-workflow', {
          executionId: execution.id,
          workflowId: execution.workflowId,
          workspaceId: execution.workspaceId,
          triggerType: execution.triggerType,
          triggerData: execution.triggerData,
        });

        // Broadcast WebSocket resume event
        fastify.broadcastExecutionUpdate({
          event: 'workflow.resumed',
          workspaceId: execution.workspaceId,
          workflowId: execution.workflowId,
          executionId: execution.id,
          payload: {
            nodeId: approval.nodeId,
            status: 'RESUMING',
          },
          timestamp: new Date().toISOString(),
        });
      } else {
        // REJECTED: Mark execution as FAILED / CANCELLED
        await fastify.prisma.execution.update({
          where: { id: execution.id },
          data: {
            status: 'FAILED',
            finishedAt: new Date(),
            error: reason || `Execution rejected by human approver at node "${approval.nodeId}"`,
          },
        });

        await fastify.prisma.nodeExecution.updateMany({
          where: { executionId: execution.id, nodeId: approval.nodeId },
          data: {
            status: 'FAILED',
            finishedAt: new Date(),
            error: { message: reason || 'Action rejected by human approver' },
          },
        });

        fastify.broadcastExecutionUpdate({
          event: 'workflow.rejected',
          workspaceId: execution.workspaceId,
          workflowId: execution.workflowId,
          executionId: execution.id,
          payload: {
            nodeId: approval.nodeId,
            reason,
          },
          timestamp: new Date().toISOString(),
        });
      }

      return reply.send({
        success: true,
        data: {
          id: updatedApproval.id,
          status: updatedApproval.status,
          executionId: execution.id,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
