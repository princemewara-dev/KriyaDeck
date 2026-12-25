import { Job } from 'bullmq';
import { prisma } from '@autopilot/database';
import { WorkflowRunner } from '@autopilot/workflow-engine';
import { WorkflowDefinition } from '@autopilot/shared';

export interface WorkflowJobData {
  executionId: string;
  workflowId: string;
  workspaceId: string;
  triggerType: string;
  triggerData?: any;
}

export async function processWorkflowJob(job: Job<WorkflowJobData>) {
  const { executionId, workflowId, workspaceId, triggerType, triggerData } = job.data;
  console.log(`[Worker] Executing DAG Job #${job.id} for Execution: ${executionId}`);

  try {
    // 1. Fetch complete workflow graph from DB
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found in database`);
    }

    // Mark execution RUNNING
    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    // Format to WorkflowDefinition
    const formattedWorkflow: WorkflowDefinition = {
      id: workflow.id,
      name: workflow.name,
      description: workflow.description || '',
      version: workflow.version,
      active: workflow.active,
      variables: (workflow.variables as any) || {},
      settings: (workflow.settings as any) || {},
      nodes: workflow.nodes.map((n) => ({
        id: n.nodeId,
        type: n.type,
        position: { x: n.positionX, y: n.positionY },
        data: {
          id: n.nodeId,
          type: n.type,
          name: n.name,
          description: n.description || '',
          category: n.category as any,
          parameters: (n.parameters as any) || {},
          disabled: n.disabled,
          continueOnError: n.continueOnError,
          retryOnFailure: n.retryOnFailure,
          maxRetries: n.maxRetries,
          retryDelayMs: n.retryDelayMs,
          timeoutMs: n.timeoutMs,
        },
      })),
      connections: workflow.connections.map((c) => ({
        id: c.id,
        source: c.sourceNodeId,
        target: c.targetNodeId,
        sourceHandle: c.sourceHandle,
        targetHandle: c.targetHandle,
      })),
    };

    const runner = new WorkflowRunner(formattedWorkflow);

    // Check if any approval records exist and are APPROVED for this execution
    const existingApprovals = await prisma.approvalRequest.findMany({
      where: { executionId, status: 'APPROVED' },
    });
    const approvedNodeIds = existingApprovals.map((a) => a.nodeId);

    // Collect already succeeded node executions for state resume
    const existingNodeExecutions = await prisma.nodeExecution.findMany({
      where: { executionId, status: 'SUCCESS' },
    });
    const cachedNodeOutputs: Record<string, any> = {};
    for (const ne of existingNodeExecutions) {
      if (ne.outputData) {
        cachedNodeOutputs[ne.nodeId] = ne.outputData;
      }
    }

    // Run DAG engine with live DB logging
    const result = await runner.run({
      executionId,
      workflowId,
      workspaceId,
      triggerType,
      triggerData,
      nodeOutputs: cachedNodeOutputs,
      variables: formattedWorkflow.variables || {},
      approvedNodeIds,
      onApprovalRequired: async (nodeId, nodeName, actionType, details) => {
        // Create pending approval request in database
        await prisma.approvalRequest.create({
          data: {
            executionId,
            nodeId,
            actionType,
            description: `Approval required to execute node "${nodeName}"`,
            details: details || {},
            status: 'PENDING',
          },
        });

        // Set node execution state to WAITING_APPROVAL
        await prisma.nodeExecution.upsert({
          where: {
            executionId_nodeId: { executionId, nodeId },
          },
          update: {
            status: 'WAITING_APPROVAL',
          },
          create: {
            executionId,
            nodeId,
            nodeType: actionType,
            nodeName,
            status: 'WAITING_APPROVAL',
          },
        });
      },
      onNodeStart: async (nodeId, nodeName) => {
        await prisma.nodeExecution.upsert({
          where: {
            executionId_nodeId: { executionId, nodeId },
          },
          update: {
            status: 'RUNNING',
            startedAt: new Date(),
          },
          create: {
            executionId,
            nodeId,
            nodeType: 'custom',
            nodeName,
            status: 'RUNNING',
            startedAt: new Date(),
          },
        });
      },
      onNodeComplete: async (record) => {
        await prisma.nodeExecution.update({
          where: {
            executionId_nodeId: { executionId, nodeId: record.nodeId },
          },
          data: {
            status: 'SUCCESS',
            finishedAt: new Date(),
            durationMs: record.durationMs,
            inputData: record.inputData,
            outputData: record.outputData,
            retryCount: record.retryCount,
          },
        });
      },
      onNodeFail: async (nodeId, error) => {
        await prisma.nodeExecution.update({
          where: {
            executionId_nodeId: { executionId, nodeId },
          },
          data: {
            status: 'FAILED',
            finishedAt: new Date(),
            error: { message: error?.message || 'Node error' },
          },
        });
      },
      onLog: async (message, level = 'info', nodeId) => {
        await prisma.executionLog.create({
          data: {
            executionId,
            nodeId: nodeId || null,
            level,
            message,
          },
        });
      },
    });

    // Update execution final status
    if (result.status === 'WAITING') {
      await prisma.execution.update({
        where: { id: executionId },
        data: {
          status: 'WAITING',
        },
      });
      console.log(`[Worker] Execution ${executionId} paused: waiting for human approval.`);
      return result;
    }

    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: result.status === 'SUCCESS' ? 'SUCCESS' : 'FAILED',
        finishedAt: new Date(),
        durationMs: result.durationMs,
        error: result.error || null,
      },
    });

    console.log(`[Worker] Execution ${executionId} finished with status: ${result.status}`);
    return result;
  } catch (err: any) {
    console.error(`[Worker] Execution ${executionId} fatal failure:`, err);
    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        error: err.message || 'Worker processing error',
      },
    });
    throw err;
  }
}
