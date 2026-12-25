import { Worker } from 'bullmq';
import { redisConnection, QUEUES } from './queues.js';
import { processWorkflowJob } from './processors/workflow.processor.js';

console.log('Starting AutoPilot AI Worker Daemon...');

const workflowWorker = new Worker(
  QUEUES.WORKFLOW_EXECUTION,
  async (job) => {
    return processWorkflowJob(job as any);
  },
  {
    connection: redisConnection as any,
    concurrency: 5,
  }
);

workflowWorker.on('ready', () => {
  console.log(`[Worker] Workflow execution worker connected to Redis at ${redisConnection.host}:${redisConnection.port}`);
});

workflowWorker.on('completed', (job) => {
  console.log(`[Worker] Job ${job.id} marked complete.`);
});

workflowWorker.on('failed', (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed with error: ${err.message}`);
});

workflowWorker.on('error', (err) => {
  console.warn(`[Worker] Queue connection error: ${err.message}`);
});

async function shutdown() {
  console.log('Shutting down AutoPilot AI worker gracefully...');
  await workflowWorker.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
