import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '@autopilot/config';
import { RegisterSchema, LoginSchema } from '@autopilot/shared';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Register new user
  fastify.post('/auth/register', async (request, reply) => {
    const parsed = RegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues[0]?.message || 'Validation error',
      });
    }

    const { email, password, name } = parsed.data;

    try {
      // Check existing user
      const existing = await fastify.prisma.user.findUnique({
        where: { email },
      });

      if (existing) {
        return reply.status(409).send({
          success: false,
          error: 'User with this email already exists',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      // Create user and auto-generate default workspace
      const user = await fastify.prisma.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          passwordHash,
        },
      });

      const slug = `${(name || email.split('@')[0])
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')}-workspace-${Math.random().toString(36).substring(2, 6)}`;

      const workspace = await fastify.prisma.workspace.create({
        data: {
          name: `${name || 'Personal'}'s Workspace`,
          slug,
          members: {
            create: {
              userId: user.id,
              role: 'OWNER',
            },
          },
        },
      });

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        config.JWT_SECRET,
        { expiresIn: '7d' }
      );

      return reply.status(201).send({
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            createdAt: user.createdAt,
          },
          workspaces: [
            {
              id: workspace.id,
              name: workspace.name,
              slug: workspace.slug,
              role: 'OWNER',
              isDefault: true,
            },
          ],
          activeWorkspaceId: workspace.id,
        },
      });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({
        success: false,
        error: 'Failed to create user account: ' + err.message,
      });
    }
  });

  // Login
  fastify.post('/auth/login', async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues[0]?.message || 'Validation error',
      });
    }

    const { email, password } = parsed.data;

    try {
      const user = await fastify.prisma.user.findUnique({
        where: { email },
        include: {
          memberships: {
            include: {
              workspace: true,
            },
          },
        },
      });

      if (!user) {
        return reply.status(401).send({
          success: false,
          error: 'Invalid email or password',
        });
      }

      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        return reply.status(401).send({
          success: false,
          error: 'Invalid email or password',
        });
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        config.JWT_SECRET,
        { expiresIn: '7d' }
      );

      const workspaces = user.memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: m.workspace.slug,
        role: m.role,
      }));

      return reply.send({
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            createdAt: user.createdAt,
          },
          workspaces,
          activeWorkspaceId: workspaces[0]?.id || '',
        },
      });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({
        success: false,
        error: 'Failed to authenticate: ' + err.message,
      });
    }
  });

  // Get current authenticated user profile and workspaces
  fastify.get(
    '/auth/me',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      try {
        const user = await fastify.prisma.user.findUnique({
          where: { id: request.user!.userId },
          include: {
            memberships: {
              include: {
                workspace: true,
              },
            },
          },
        });

        if (!user) {
          return reply.status(404).send({
            success: false,
            error: 'User not found',
          });
        }

        const workspaces = user.memberships.map((m) => ({
          id: m.workspace.id,
          name: m.workspace.name,
          slug: m.workspace.slug,
          role: m.role,
        }));

        return reply.send({
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              createdAt: user.createdAt,
            },
            workspaces,
          },
        });
      } catch (err: any) {
        return reply.status(500).send({
          success: false,
          error: err.message,
        });
      }
    }
  );
};
