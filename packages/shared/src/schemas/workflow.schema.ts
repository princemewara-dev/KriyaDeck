import { z } from 'zod';

export const NodePositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const NodeCategorySchema = z.enum([
  'trigger',
  'ai',
  'logic',
  'data',
  'communication',
  'productivity',
  'developer',
  'browser',
]);

export const WorkflowNodeDataSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string().min(1),
  description: z.string().optional(),
  category: NodeCategorySchema,
  icon: z.string().optional(),
  parameters: z.record(z.any()).default({}),
  credentials: z.record(z.string()).optional(),
  disabled: z.boolean().optional().default(false),
  continueOnError: z.boolean().optional().default(false),
  retryOnFailure: z.boolean().optional().default(false),
  maxRetries: z.number().int().min(0).max(10).optional().default(0),
  retryDelayMs: z.number().int().min(0).optional().default(1000),
  timeoutMs: z.number().int().min(100).max(600000).optional().default(30000),
});

export const WorkflowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  position: NodePositionSchema,
  data: WorkflowNodeDataSchema,
});

export const WorkflowConnectionSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
});

export const WorkflowDefinitionSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Workflow name is required'),
  description: z.string().optional(),
  version: z.number().int().min(1).default(1),
  active: z.boolean().default(false),
  nodes: z.array(WorkflowNodeSchema).default([]),
  connections: z.array(WorkflowConnectionSchema).default([]),
  settings: z.object({
    saveExecutionProgress: z.boolean().optional().default(true),
    timeoutSeconds: z.number().int().min(1).max(3600).optional().default(300),
    errorWorkflowId: z.string().optional(),
    timezone: z.string().optional().default('UTC'),
  }).optional().default({}),
  variables: z.record(z.any()).optional().default({}),
  tags: z.array(z.string()).optional().default([]),
});

export type ValidatedWorkflowDefinition = z.infer<typeof WorkflowDefinitionSchema>;
