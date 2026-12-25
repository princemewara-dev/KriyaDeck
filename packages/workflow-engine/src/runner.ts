import { WorkflowDefinition, NodeExecutionRecord } from '@autopilot/shared';
import { NodeRegistry } from '@autopilot/nodes';
import { DAGResolver } from './dag.js';

export interface WorkflowExecutionContext {
  executionId: string;
  workflowId: string;
  workspaceId: string;
  triggerType: string;
  triggerData?: any;
  nodeOutputs: Record<string, any>;
  variables: Record<string, any>;
  approvedNodeIds?: string[];
  abortSignal?: AbortSignal;
  isCancelled?: () => boolean;
  onNodeStart?: (nodeId: string, nodeName: string) => Promise<void>;
  onNodeComplete?: (record: NodeExecutionRecord) => Promise<void>;
  onNodeFail?: (nodeId: string, error: any) => Promise<void>;
  onApprovalRequired?: (nodeId: string, nodeName: string, actionType: string, details: any) => Promise<void>;
  onLog?: (message: string, level?: 'info' | 'warn' | 'error', nodeId?: string) => Promise<void>;
}

export class WorkflowRunner {
  private workflow: WorkflowDefinition;

  constructor(workflow: WorkflowDefinition) {
    this.workflow = workflow;
  }

  async run(context: WorkflowExecutionContext): Promise<{
    status: 'SUCCESS' | 'FAILED' | 'WAITING' | 'CANCELLED';
    durationMs: number;
    nodeExecutions: NodeExecutionRecord[];
    waitingNodeId?: string;
    error?: string;
  }> {
    const startTime = Date.now();
    const dag = new DAGResolver(this.workflow.nodes, this.workflow.connections);
    const { order, hasCycle } = dag.getExecutionOrder();

    if (hasCycle) {
      throw new Error('Cyclic dependency detected in workflow graph. Execution aborted.');
    }

    const nodeExecutions: NodeExecutionRecord[] = [];
    context.nodeOutputs = context.nodeOutputs || {};
    context.variables = context.variables || this.workflow.variables || {};

    await context.onLog?.(
      `Starting workflow "${this.workflow.name}" with ${order.length} executable node(s)`,
      'info'
    );

    for (const nodeId of order) {
      // Check for workflow cancellation
      if (context.abortSignal?.aborted || (context.isCancelled && context.isCancelled())) {
        await context.onLog?.('Workflow execution cancelled by user or signal.', 'warn', nodeId);
        return {
          status: 'CANCELLED',
          durationMs: Date.now() - startTime,
          nodeExecutions,
          error: 'Execution cancelled',
        };
      }

      const dagNode = dag.getNode(nodeId);
      if (!dagNode) continue;
      const node = dagNode.node;

      if (node.data.disabled) {
        await context.onLog?.(`Skipping disabled node "${node.data.name}"`, 'info', nodeId);
        nodeExecutions.push({
          id: `exec_node_${nodeId}`,
          nodeId,
          nodeType: node.data.type,
          nodeName: node.data.name,
          status: 'SKIPPED',
        });
        continue;
      }

      // Check if this node has previously succeeded (when resuming from an approval pause)
      if (context.nodeOutputs[nodeId] !== undefined) {
        await context.onLog?.(`Resuming: Node "${node.data.name}" already has cached output, skipping.`, 'info', nodeId);
        continue;
      }

      // Human-In-The-Loop Approval Checkpoint
      const requiresApproval =
        node.data.parameters?.requiresApproval === true ||
        node.data.parameters?.requireApproval === true ||
        node.data.type === 'logic.approval';

      const isApproved = context.approvedNodeIds?.includes(nodeId);

      if (requiresApproval && !isApproved) {
        await context.onLog?.(
          `Node "${node.data.name}" requires human approval before proceeding. Pausing execution.`,
          'warn',
          nodeId
        );

        if (context.onApprovalRequired) {
          await context.onApprovalRequired(
            nodeId,
            node.data.name,
            node.data.type,
            { parameters: node.data.parameters, incomingData: context.nodeOutputs }
          );
        }

        const record: NodeExecutionRecord = {
          id: `exec_node_${nodeId}_waiting`,
          nodeId,
          nodeType: node.data.type,
          nodeName: node.data.name,
          status: 'PENDING',
        };
        nodeExecutions.push(record);

        return {
          status: 'WAITING',
          durationMs: Date.now() - startTime,
          nodeExecutions,
          waitingNodeId: nodeId,
        };
      }

      await context.onNodeStart?.(nodeId, node.data.name);
      await context.onLog?.(`Executing node: ${node.data.name} (${node.data.type})`, 'info', nodeId);

      const nodeStart = Date.now();
      let attempt = 0;
      const maxRetries = node.data.retryOnFailure ? (node.data.maxRetries || 3) : 0;
      let lastError: any = null;
      let outputData: any = null;
      let status: 'SUCCESS' | 'FAILED' = 'FAILED';

      // Assemble inputData from incoming parent nodes or trigger data
      const inputData: Record<string, any> = {};
      if (dagNode.dependencies.length === 0 && context.triggerData) {
        inputData.trigger = context.triggerData;
        if (context.triggerData && typeof context.triggerData === 'object') {
          Object.assign(inputData, context.triggerData);
        }
      } else if (dagNode.dependencies.length === 1) {
        const parentId = dagNode.dependencies[0];
        const parentOutput = context.nodeOutputs[parentId];
        inputData[parentId] = parentOutput;
        if (parentOutput && typeof parentOutput === 'object' && !Array.isArray(parentOutput)) {
          Object.assign(inputData, parentOutput);
        }
      } else {
        for (const parentId of dagNode.dependencies) {
          inputData[parentId] = context.nodeOutputs[parentId];
        }
      }

      while (attempt <= maxRetries) {
        try {
          // Execute node logic (simulated / modular execution)
          outputData = await this.executeSingleNode(node, inputData, context);
          status = 'SUCCESS';
          break;
        } catch (err: any) {
          lastError = err;
          attempt++;
          if (attempt <= maxRetries) {
            await context.onLog?.(
              `Attempt ${attempt} failed: ${err.message}. Retrying in ${node.data.retryDelayMs || 1000}ms...`,
              'warn',
              nodeId
            );
            await new Promise((res) => setTimeout(res, node.data.retryDelayMs || 1000));
          }
        }
      }

      const nodeDuration = Date.now() - nodeStart;

      if (status === 'SUCCESS') {
        context.nodeOutputs[nodeId] = outputData;
        if (node.data.name) {
          context.nodeOutputs[node.data.name] = outputData;
        }
        const record: any = {
          id: `exec_node_${nodeId}_${Date.now()}`,
          nodeId,
          nodeType: node.data.type,
          nodeName: node.data.name,
          status: 'SUCCESS',
          durationMs: nodeDuration,
          inputData,
          outputData,
          output: outputData,
          retryCount: attempt,
        };
        nodeExecutions.push(record);
        await context.onNodeComplete?.(record);
        await context.onLog?.(
          `Node "${node.data.name}" completed successfully (${nodeDuration}ms)`,
          'info',
          nodeId
        );
      } else {
        const errorMsg = lastError?.message || 'Execution error';
        const record: any = {
          id: `exec_node_${nodeId}_${Date.now()}`,
          nodeId,
          nodeType: node.data.type,
          nodeName: node.data.name,
          status: 'FAILED',
          durationMs: nodeDuration,
          inputData,
          error: errorMsg,
          errorObj: { message: errorMsg },
          retryCount: attempt,
        };
        nodeExecutions.push(record);
        await context.onNodeFail?.(nodeId, lastError);
        await context.onLog?.(`Node "${node.data.name}" failed: ${errorMsg}`, 'error', nodeId);

        if (!node.data.continueOnError) {
          const totalDuration = Date.now() - startTime;
          return {
            status: 'FAILED',
            durationMs: totalDuration,
            nodeExecutions,
            error: `Failed at node "${node.data.name}": ${errorMsg}`,
          };
        }
      }
    }

    const totalDuration = Date.now() - startTime;
    await context.onLog?.(
      `Workflow execution finished in ${totalDuration}ms`,
      'info'
    );

    return {
      status: 'SUCCESS',
      durationMs: totalDuration,
      nodeExecutions,
    };
  }

  private async executeSingleNode(
    node: any,
    inputData: any,
    context: WorkflowExecutionContext
  ): Promise<any> {
    const type = node.data.type;
    const handler = NodeRegistry.getHandler(type);

    if (handler) {
      const result = await handler({
        nodeId: node.id,
        executionId: context.executionId,
        inputData,
        parameters: node.data.parameters || {},
        variables: context.variables || {},
        nodeOutputs: context.nodeOutputs || {},
      });

      if (result.status === 'FAILED') {
        throw new Error(result.error || `Node ${node.data.name} returned failed status`);
      }
      return result.outputData;
    }

    // Built-in fallback mocks for communication / AI
    if (type === 'comm.slack') {
      return {
        delivered: true,
        channel: node.data.parameters?.channel || '#general',
        sentAt: new Date().toISOString(),
      };
    }

    if (type === 'comm.gmail') {
      return {
        action: 'draft_created',
        messageId: 'draft_' + Math.random().toString(36).substring(2, 8),
      };
    }

    if (type === 'ai.agent' || type === 'ai.llm') {
      return {
        text: `AI analyzed payload and extracted customer requirements successfully.`,
        model: node.data.parameters?.model || 'gpt-4o / llama3',
        tokensUsed: 142,
      };
    }

    // Default response
    return {
      success: true,
      executedNode: node.data.name,
      timestamp: new Date().toISOString(),
      output: { status: 'ok', data: inputData },
    };
  }
}
