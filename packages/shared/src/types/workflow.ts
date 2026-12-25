export type NodeCategory =
  | 'trigger'
  | 'ai'
  | 'logic'
  | 'data'
  | 'communication'
  | 'productivity'
  | 'developer'
  | 'browser';

export interface NodePosition {
  x: number;
  y: number;
}

export interface NodePort {
  id: string;
  name: string;
  type: 'main' | 'error' | 'branch' | 'loop';
  description?: string;
}

export interface WorkflowNodeData {
  id: string;
  type: string;
  name: string;
  description?: string;
  category: NodeCategory;
  icon?: string;
  parameters: Record<string, any>;
  credentials?: Record<string, string>;
  disabled?: boolean;
  continueOnError?: boolean;
  retryOnFailure?: boolean;
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  [key: string]: any;
}

export interface WorkflowNode {
  id: string;
  type: string;
  position: NodePosition;
  data: WorkflowNodeData;
}

export interface WorkflowConnection {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface WorkflowDefinition {
  id?: string;
  name: string;
  description?: string;
  version: number;
  active: boolean;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  settings?: {
    saveExecutionProgress?: boolean;
    timeoutSeconds?: number;
    errorWorkflowId?: string;
    timezone?: string;
  };
  variables?: Record<string, any>;
  tags?: string[];
}
