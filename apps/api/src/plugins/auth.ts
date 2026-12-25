import fp from 'fastify-plugin';
import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { config } from '@autopilot/config';

export interface JwtPayload {
  userId: string;
  email: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: JwtPayload;
    activeWorkspaceId?: string;
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  const authenticate = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({
          success: false,
          error: 'Missing or malformed Authorization header',
        });
      }

      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
      request.user = decoded;

      // Extract optional workspace header
      const workspaceId = request.headers['x-workspace-id'] as string;
      if (workspaceId) {
        request.activeWorkspaceId = workspaceId;
      }
    } catch (err: any) {
      return reply.status(401).send({
        success: false,
        error: 'Invalid or expired token',
      });
    }
  };

  fastify.decorate('authenticate', authenticate);
};

export default fp(authPlugin, { name: 'auth-plugin' });
