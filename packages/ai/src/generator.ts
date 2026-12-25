import { WorkflowDefinition, AIModelConfig } from '@autopilot/shared';
import { AIProviderFactory } from './providers.js';

export interface GeneratedWorkflowResponse {
  workflow: WorkflowDefinition;
  explanation: string;
  suggestedCredentials: string[];
  usedFallback?: boolean;
  fallbackReason?: string;
}

const DEFAULT_MODEL_BY_PROVIDER: Record<string, string> = {
  ollama: 'llama3.2',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
  lmstudio: 'local-model',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-20241022',
  gemini: 'gemini-2.0-flash',
};

export class AIWorkflowGenerator {
  /**
   * Translates a plain English automation prompt into a complete, valid WorkflowDefinition DAG
   */
  async generateFromPrompt(
    prompt: string,
    modelConfig?: Partial<AIModelConfig>
  ): Promise<GeneratedWorkflowResponse> {
    const providerName = (modelConfig?.provider || 'ollama') as AIModelConfig['provider'];
    const config: AIModelConfig = {
      provider: providerName,
      model: modelConfig?.model || DEFAULT_MODEL_BY_PROVIDER[providerName] || 'llama3.2',
      ...modelConfig,
    };

    const systemPrompt = `You are AutoPilot AI Workflow Architect.
Your job is to convert natural language descriptions of workflows into a valid JSON object matching this schema:
{
  "name": "Short descriptive title",
  "description": "What this does",
  "nodes": [
    {
      "id": "unique_string",
      "type": "trigger.email" | "ai.agent" | "data.postgres" | "comm.slack" | "comm.gmail" | "logic.if",
      "name": "Display Name",
      "category": "trigger" | "ai" | "data" | "communication" | "logic",
      "position": { "x": 100, "y": 200 },
      "parameters": {}
    }
  ],
  "connections": [
    {
      "id": "conn_1",
      "source": "source_node_id",
      "target": "target_node_id"
    }
  ],
  "explanation": "Markdown description of how the workflow operates",
  "suggestedCredentials": ["gmail", "slack", "postgres"]
}

Nodes must be connected in sequential order with x positions staggered by +280px (e.g. x: 100, x: 380, x: 660, x: 940).
Output ONLY the pure JSON object without markdown fences or backticks.`;

    try {
      const provider = AIProviderFactory.get(config.provider);
      const rawText = await provider.chat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        config
      );

      // Clean JSON if backticks present
      const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      return {
        workflow: {
          name: parsed.name || 'AI Generated Automation',
          description: parsed.description || prompt,
          version: 1,
          active: false,
          nodes: (parsed.nodes || []).map((n: any) => ({
            id: n.id,
            type: n.type || 'custom',
            position: n.position || { x: 250, y: 200 },
            data: {
              id: n.id,
              type: n.type,
              name: n.name,
              category: n.category || 'ai',
              parameters: n.parameters || {},
            },
          })),
          connections: parsed.connections || [],
        },
        explanation: parsed.explanation || 'Workflow generated based on your requirements.',
        suggestedCredentials: parsed.suggestedCredentials || [],
      };
    } catch (err: any) {
      // Honest rule-based DAG synthesizer fallback when selected AI provider is unreachable
      const fallback = this.synthesizeRuleBasedWorkflow(prompt);
      return {
        ...fallback,
        usedFallback: true,
        fallbackReason: err?.message || 'Selected AI provider is unreachable.',
      };
    }
  }

  /**
   * Deterministic semantic DAG generator if external AI API is unreachable
   */
  private synthesizeRuleBasedWorkflow(prompt: string): GeneratedWorkflowResponse {
    const lower = prompt.toLowerCase();
    const nodes: any[] = [];
    const connections: any[] = [];
    const credentials: string[] = [];
    let currentX = 150;
    const y = 220;

    // 1. Identify Trigger
    let triggerId = 'trigger_manual_1';
    let triggerName = 'Manual Trigger';
    let triggerType = 'trigger.manual';

    if (lower.includes('email') || lower.includes('gmail')) {
      triggerId = 'gmail_trigger_1';
      triggerName = 'Gmail Trigger';
      triggerType = 'trigger.email';
      credentials.push('gmail');
    } else if (lower.includes('webhook') || lower.includes('http')) {
      triggerId = 'webhook_trigger_1';
      triggerName = 'Webhook Trigger';
      triggerType = 'trigger.webhook';
    } else if (lower.includes('schedule') || lower.includes('every') || lower.includes('daily')) {
      triggerId = 'schedule_trigger_1';
      triggerName = 'Schedule Trigger';
      triggerType = 'trigger.schedule';
    }

    nodes.push({
      id: triggerId,
      type: 'custom',
      position: { x: currentX, y },
      data: {
        id: triggerId,
        type: triggerType,
        name: triggerName,
        category: 'trigger',
        parameters: {},
      },
    });

    let prevNodeId = triggerId;

    // 2. AI Analyzer / Extractor
    if (lower.includes('ai') || lower.includes('analyze') || lower.includes('summarize') || lower.includes('extract')) {
      currentX += 280;
      const aiNodeId = 'ai_analyzer_2';
      nodes.push({
        id: aiNodeId,
        type: 'custom',
        position: { x: currentX, y },
        data: {
          id: aiNodeId,
          type: 'ai.agent',
          name: 'AI Analyzer & Extractor',
          category: 'ai',
          parameters: {
            prompt: 'Extract customer name, inquiry requirements, and sentiment.',
            model: 'gpt-4o / llama3',
          },
        },
      });
      connections.push({
        id: `conn_${prevNodeId}_${aiNodeId}`,
        source: prevNodeId,
        target: aiNodeId,
      });
      prevNodeId = aiNodeId;
    }

    // 3. Database
    if (lower.includes('db') || lower.includes('database') || lower.includes('postgres') || lower.includes('save') || lower.includes('store')) {
      currentX += 280;
      const dbNodeId = 'postgres_save_3';
      nodes.push({
        id: dbNodeId,
        type: 'custom',
        position: { x: currentX, y },
        data: {
          id: dbNodeId,
          type: 'data.postgres',
          name: 'PostgreSQL Database',
          category: 'data',
          parameters: {
            table: 'customer_leads',
            operation: 'insert',
          },
        },
      });
      credentials.push('postgres');
      connections.push({
        id: `conn_${prevNodeId}_${dbNodeId}`,
        source: prevNodeId,
        target: dbNodeId,
      });
      prevNodeId = dbNodeId;
    }

    // 4. Draft Reply
    if (lower.includes('reply') || lower.includes('draft') || lower.includes('response')) {
      currentX += 280;
      const draftNodeId = 'gmail_draft_4';
      nodes.push({
        id: draftNodeId,
        type: 'custom',
        position: { x: currentX, y },
        data: {
          id: draftNodeId,
          type: 'comm.gmail',
          name: 'Generate Gmail Draft',
          category: 'communication',
          parameters: {
            action: 'create_draft',
          },
        },
      });
      connections.push({
        id: `conn_${prevNodeId}_${draftNodeId}`,
        source: prevNodeId,
        target: draftNodeId,
      });
      prevNodeId = draftNodeId;
    }

    // 5. Slack / Notification
    if (lower.includes('slack') || lower.includes('notify') || lower.includes('alert') || lower.includes('discord')) {
      currentX += 280;
      const slackNodeId = 'slack_notify_5';
      nodes.push({
        id: slackNodeId,
        type: 'custom',
        position: { x: currentX, y },
        data: {
          id: slackNodeId,
          type: 'comm.slack',
          name: 'Slack Notification',
          category: 'communication',
          parameters: {
            channel: '#alerts-inbox',
          },
        },
      });
      credentials.push('slack');
      connections.push({
        id: `conn_${prevNodeId}_${slackNodeId}`,
        source: prevNodeId,
        target: slackNodeId,
      });
    }

    return {
      workflow: {
        name: 'Automated ' + triggerName.replace(' Trigger', '') + ' Pipeline',
        description: prompt,
        version: 1,
        active: false,
        nodes,
        connections,
      },
      explanation: `Synthesized ${nodes.length} nodes using rule-based mode: Trigger (${triggerName}) → Processing & Analysis → Destination Action. All nodes are connected in a clean sequential DAG graph.`,
      suggestedCredentials: Array.from(new Set(credentials)),
    };
  }
}
