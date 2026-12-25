import { FastifyPluginAsync } from 'fastify';
import { CreateWorkspaceSchema } from '@autopilot/shared';

export const workspaceRoutes: FastifyPluginAsync = async (fastify) => {
  // All workspace endpoints require auth
  fastify.addHook('preHandler', fastify.authenticate);

  // List all workspaces current user is member of
  fastify.get('/workspaces', async (request, reply) => {
    try {
      const memberships = await fastify.prisma.workspaceMember.findMany({
        where: { userId: request.user!.userId },
        include: {
          workspace: {
            include: {
              _count: {
                select: {
                  workflows: true,
                  members: true,
                },
              },
            },
          },
        },
      });

      const workspaces = memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: m.workspace.slug,
        description: m.workspace.description,
        role: m.role,
        workflowCount: m.workspace._count.workflows,
        memberCount: m.workspace._count.members,
        createdAt: m.workspace.createdAt,
      }));

      return reply.send({ success: true, data: workspaces });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Create a new workspace
  fastify.post('/workspaces', async (request, reply) => {
    const parsed = CreateWorkspaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid input',
      });
    }

    const { name, description } = parsed.data;

    try {
      const slug = `${name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).substring(2, 7)}`;

      const workspace = await fastify.prisma.workspace.create({
        data: {
          name,
          slug,
          description,
          members: {
            create: {
              userId: request.user!.userId,
              role: 'OWNER',
            },
          },
        },
      });

      return reply.status(201).send({
        success: true,
        data: {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          description: workspace.description,
          role: 'OWNER',
          createdAt: workspace.createdAt,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
