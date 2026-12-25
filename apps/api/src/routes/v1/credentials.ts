import { FastifyPluginAsync } from 'fastify';
import { encryptCredential, decryptCredential, maskSecret } from '@autopilot/shared';

export const credentialRoutes: FastifyPluginAsync = async (fastify) => {
  // List all credentials for workspace (with masked secrets)
  fastify.get('/credentials', async (request, reply) => {
    const workspaceId = request.headers['x-workspace-id'] as string;

    try {
      let targetWsId = workspaceId;
      if (!targetWsId) {
        const ws = await fastify.prisma.workspace.findFirst();
        targetWsId = ws?.id || '';
      }
      if (!targetWsId) {
        return reply.send({ success: true, data: [] });
      }

      const credentials = await fastify.prisma.credential.findMany({
        where: { workspaceId: targetWsId },
        orderBy: { updatedAt: 'desc' },
      });

      const sanitized = credentials.map((c) => {
        let maskedInfo = '••••••••';
        try {
          const decrypted = decryptCredential(c.data);
          const parsed = JSON.parse(decrypted);
          if (parsed.apiKey) maskedInfo = maskSecret(parsed.apiKey);
          else if (parsed.password) maskedInfo = '••••••••';
          else if (parsed.accessToken) maskedInfo = maskSecret(parsed.accessToken);
        } catch (e) {
          // ignore
        }

        return {
          id: c.id,
          name: c.name,
          type: c.type,
          maskedSecret: maskedInfo,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      });

      return reply.send({ success: true, data: sanitized });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Save new credential (AES-256-GCM Encrypted at rest)
  fastify.post('/credentials', async (request, reply) => {
    const { name, type, data } = (request.body as any) || {};
    let workspaceId = request.headers['x-workspace-id'] as string;

    if (!name || !type || !data) {
      return reply.status(400).send({
        success: false,
        error: 'name, type, and data object are required',
      });
    }

    try {
      if (!workspaceId) {
        const ws = await fastify.prisma.workspace.findFirst();
        workspaceId = ws?.id || 'default-workspace';
      }

      // Encrypt serialized credentials object
      const encryptedData = encryptCredential(JSON.stringify(data));

      const cred = await fastify.prisma.credential.create({
        data: {
          workspaceId,
          name,
          type,
          data: encryptedData,
        },
      });

      const maskedSecret = data.apiKey
        ? maskSecret(String(data.apiKey))
        : data.accessToken
        ? maskSecret(String(data.accessToken))
        : '••••••••';

      return reply.status(201).send({
        success: true,
        data: {
          id: cred.id,
          name: cred.name,
          type: cred.type,
          maskedSecret,
          createdAt: cred.createdAt,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Delete credential
  fastify.delete('/credentials/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await fastify.prisma.credential.delete({ where: { id } });
      return reply.send({ success: true, message: 'Credential removed' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
};
