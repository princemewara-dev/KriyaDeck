export type AIProviderName =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'ollama'
  | 'custom';

export interface AIModelConfig {
  provider: AIProviderName;
  model: string;
  temperature?: number;
  maxTokens?: number;
  baseUrl?: string;
  apiKey?: string;
}

export interface AgentToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, any>;
  riskLevel: 'low' | 'medium' | 'high';
  requiresApproval?: boolean;
}

export interface AgentMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, any>;
  }>;
}

export interface NaturalLanguageWorkflowPrompt {
  prompt: string;
  workspaceId: string;
  modelConfig?: Partial<AIModelConfig>;
}
