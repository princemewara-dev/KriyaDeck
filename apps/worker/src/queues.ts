import { config } from '@autopilot/config';

export const redisConnection = {
  host: config.REDIS_HOST,
  port: config.REDIS_PORT,
  password: config.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

export const QUEUES = {
  WORKFLOW_EXECUTION: 'workflow-execution',
  AI_AGENT: 'ai-agent',
  BROWSER_TASK: 'browser-task',
  SCHEDULE_TRIGGER: 'schedule-trigger',
} as const;
