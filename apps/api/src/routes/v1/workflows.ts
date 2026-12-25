import { FastifyPluginAsync } from 'fastify';
import { WorkflowDefinitionSchema } from '@autopilot/shared';

export const workflowRoutes: FastifyPluginAsync = async (fastify) => {
  // Get all workflows for workspace
  fastify.get('/workflows', async (request, reply) => {
    try {
      const workspaceId = request.headers['x-workspace-id'] as string;
      const whereClause = workspaceId ? { workspaceId } : {};

      const workflows = await fastify.prisma.workflow.findMany({
        where: whereClause,
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: {
            select: { executions: true },
          },
        },
      });

      return reply.send({ success: true, data: workflows });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Get single workflow with its full graph (nodes and connections)
  fastify.get('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const workflow = await fastify.prisma.workflow.findUnique({
        where: { id },
        include: {
          nodes: true,
          connections: true,
          _count: {
            select: { executions: true },
          },
        },
      });

      if (!workflow) {
        return reply.status(404).send({ success: false, error: 'Workflow not found' });
      }

      // Format nodes back to React Flow format
      const formattedNodes = workflow.nodes.map((n) => ({
        id: n.nodeId,
        type: n.type,
        position: { x: n.positionX, y: n.positionY },
        data: {
          id: n.nodeId,
          type: n.type,
          name: n.name,
          description: n.description,
          category: n.category,
          icon: n.icon,
          parameters: (n.parameters as any) || {},
          credentials: (n.credentials as any) || {},
          disabled: n.disabled,
          continueOnError: n.continueOnError,
          retryOnFailure: n.retryOnFailure,
          maxRetries: n.maxRetries,
          retryDelayMs: n.retryDelayMs,
          timeoutMs: n.timeoutMs,
        },
      }));

      // Format connections back to React Flow edges
      const formattedEdges = workflow.connections.map((c) => ({
        id: c.id,
        source: c.sourceNodeId,
        target: c.targetNodeId,
        sourceHandle: c.sourceHandle,
        targetHandle: c.targetHandle,
      }));

      return reply.send({
        success: true,
        data: {
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          active: workflow.active,
          version: workflow.version,
          tags: workflow.tags,
          variables: workflow.variables,
          settings: workflow.settings,
          nodes: formattedNodes,
          connections: formattedEdges,
          createdAt: workflow.createdAt,
          updatedAt: workflow.updatedAt,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Create workflow
  fastify.post('/workflows', async (request, reply) => {
    const parsed = WorkflowDefinitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues[0]?.message || 'Validation error',
      });
    }

    const { name, description, active, nodes, connections, settings, variables, tags } = parsed.data;
    let workspaceId = request.headers['x-workspace-id'] as string;

    try {
      // Find or fallback to first workspace
      if (!workspaceId) {
        const defaultWs = await fastify.prisma.workspace.findFirst();
        if (defaultWs) workspaceId = defaultWs.id;
        else {
          const createdWs = await fastify.prisma.workspace.create({
            data: {
              name: 'Default Workspace',
              slug: 'default-' + Math.random().toString(36).substring(2, 6),
            },
          });
          workspaceId = createdWs.id;
        }
      }

      const workflow = await fastify.prisma.workflow.create({
        data: {
          workspaceId,
          name,
          description: description || '',
          active: active ?? false,
          version: 1,
          tags: tags || [],
          variables: variables || {},
          settings: settings || {},
          nodes: {
            create: nodes.map((n) => ({
              nodeId: n.id,
              type: n.type,
              name: n.data.name,
              description: n.data.description || '',
              category: n.data.category,
              icon: n.data.icon || '',
              positionX: n.position.x,
              positionY: n.position.y,
              parameters: n.data.parameters || {},
              credentials: n.data.credentials || {},
              disabled: n.data.disabled || false,
              continueOnError: n.data.continueOnError || false,
              retryOnFailure: n.data.retryOnFailure || false,
              maxRetries: n.data.maxRetries || 0,
              retryDelayMs: n.data.retryDelayMs || 1000,
              timeoutMs: n.data.timeoutMs || 30000,
            })),
          },
          connections: {
            create: connections.map((c) => ({
              sourceNodeId: c.source,
              targetNodeId: c.target,
              sourceHandle: c.sourceHandle || null,
              targetHandle: c.targetHandle || null,
            })),
          },
        },
      });

      return reply.status(201).send({
        success: true,
        data: {
          id: workflow.id,
          name: workflow.name,
          active: workflow.active,
          version: workflow.version,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Update existing workflow graph
  fastify.put('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = WorkflowDefinitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues[0]?.message || 'Validation error',
      });
    }

    const { name, description, active, nodes, connections, settings, variables, tags } = parsed.data;

    try {
      const existing = await fastify.prisma.workflow.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ success: false, error: 'Workflow not found' });
      }

      // Transaction to replace nodes & connections atomically
      await fastify.prisma.$transaction(async (tx) => {
        // Delete old nodes and connections
        await tx.workflowConnection.deleteMany({ where: { workflowId: id } });
        await tx.workflowNode.deleteMany({ where: { workflowId: id } });

        // Update workflow meta and recreate graph elements
        await tx.workflow.update({
          where: { id },
          data: {
            name,
            description: description || '',
            active: active ?? false,
            version: { increment: 1 },
            tags: tags || [],
            variables: variables || {},
            settings: settings || {},
            nodes: {
              create: nodes.map((n) => ({
                nodeId: n.id,
                type: n.type,
                name: n.data.name,
                description: n.data.description || '',
                category: n.data.category,
                icon: n.data.icon || '',
                positionX: n.position.x,
                positionY: n.position.y,
                parameters: n.data.parameters || {},
                credentials: n.data.credentials || {},
                disabled: n.data.disabled || false,
                continueOnError: n.data.continueOnError || false,
                retryOnFailure: n.data.retryOnFailure || false,
                maxRetries: n.data.maxRetries || 0,
                retryDelayMs: n.data.retryDelayMs || 1000,
                timeoutMs: n.data.timeoutMs || 30000,
              })),
            },
            connections: {
              create: connections.map((c) => ({
                sourceNodeId: c.source,
                targetNodeId: c.target,
                sourceHandle: c.sourceHandle || null,
                targetHandle: c.targetHandle || null,
              })),
            },
          },
        });
      });

      return reply.send({ success: true, message: 'Workflow updated successfully' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Toggle active status
  fastify.post('/workflows/:id/activate', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const current = await fastify.prisma.workflow.findUnique({ where: { id } });
      if (!current) {
        return reply.status(404).send({ success: false, error: 'Workflow not found' });
      }

      const updated = await fastify.prisma.workflow.update({
        where: { id },
        data: { active: !current.active },
      });

      return reply.send({ success: true, data: { active: updated.active } });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Delete workflow
  fastify.delete('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await fastify.prisma.workflow.delete({ where: { id } });
      return reply.send({ success: true, message: 'Workflow deleted' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
