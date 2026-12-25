export type ExecutionStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'WAITING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'PAUSED';

export type NodeExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS'
  | 'FAILED'
  | 'SKIPPED'
  | 'WAITING_APPROVAL';

export type ExecutionTriggerType =
  | 'MANUAL'
  | 'SCHEDULE'
  | 'WEBHOOK'
  | 'API'
  | 'AI_AGENT';

export interface NodeExecutionRecord {
  id: string;
  nodeId: string;
  nodeType: string;
  nodeName: string;
  status: NodeExecutionStatus;
  startedAt?: string | Date;
  finishedAt?: string | Date;
  durationMs?: number;
  inputData?: any;
  outputData?: any;
  error?: {
    message: string;
    stack?: string;
    code?: string;
  };
  retryCount?: number;
}

export interface ExecutionRecord {
  id: string;
  workflowId: string;
  workflowVersion: number;
  workspaceId: string;
  status: ExecutionStatus;
  triggerType: ExecutionTriggerType;
  triggerData?: any;
  startedAt: string | Date;
  finishedAt?: string | Date;
  durationMs?: number;
  nodeExecutions: NodeExecutionRecord[];
  error?: string;
}

export type WebSocketEventName =
  | 'workflow.started'
  | 'workflow.completed'
  | 'workflow.failed'
  | 'workflow.resumed'
  | 'workflow.rejected'
  | 'node.started'
  | 'node.completed'
  | 'node.failed'
  | 'approval.required'
  | 'agent.tool_started'
  | 'agent.tool_completed'
  | 'log.emitted';

export interface WebSocketMessage<T = any> {
  event: WebSocketEventName;
  workspaceId: string;
  workflowId: string;
  executionId?: string;
  nodeId?: string;
  payload: T;
  timestamp: string;
}
