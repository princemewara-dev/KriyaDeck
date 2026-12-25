import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import { WebSocketMessage } from '@autopilot/shared';

declare module 'fastify' {
  interface FastifyInstance {
    broadcastExecutionUpdate: (message: WebSocketMessage) => void;
  }
}

const websocketPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(fastifyWebsocket);

  const activeSockets = new Set<any>();

  fastify.get('/ws', { websocket: true }, (socket, req) => {
    activeSockets.add(socket);
    fastify.log.info('WebSocket client connected. Total clients: ' + activeSockets.size);

    socket.on('message', (message: Buffer) => {
      try {
        const parsed = JSON.parse(message.toString());
        fastify.log.debug({ msg: 'WS received client message', parsed });
      } catch (err) {
        // ignore parse error
      }
    });

    socket.on('close', () => {
      activeSockets.delete(socket);
      fastify.log.info('WebSocket client disconnected. Total clients: ' + activeSockets.size);
    });

    // Send welcome heartbeat
    socket.send(
      JSON.stringify({
        event: 'connected',
        timestamp: new Date().toISOString(),
        message: 'Connected to AutoPilot AI Real-Time Stream',
      })
    );
  });

  const broadcastExecutionUpdate = (message: WebSocketMessage) => {
    const payload = JSON.stringify(message);
    for (const socket of activeSockets) {
      if (socket.readyState === 1) {
        // OPEN
        socket.send(payload);
      }
    }
  };

  fastify.decorate('broadcastExecutionUpdate', broadcastExecutionUpdate);
};

export default fp(websocketPlugin, { name: 'autopilot-ws' });
