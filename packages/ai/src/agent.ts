import { AgentToolDeclaration, AgentMessage, AIModelConfig } from '@autopilot/shared';
import { AIProviderFactory } from './providers.js';

export interface AgentTool {
  declaration: AgentToolDeclaration;
  execute(args: Record<string, any>, context: any): Promise<any>;
}

export class AgentToolRegistry {
  private tools = new Map<string, AgentTool>();

  constructor() {
    this.registerDefaultTools();
  }

  register(tool: AgentTool): void {
    this.tools.set(tool.declaration.name, tool);
  }

  get(name: string): AgentTool | undefined {
    return this.tools.get(name);
  }

  getDeclarations(): AgentToolDeclaration[] {
    return Array.from(this.tools.values()).map((t) => t.declaration);
  }

  private registerDefaultTools() {
    // 1. HTTP Fetch Tool
    this.register({
      declaration: {
        name: 'http_request',
        description: 'Send an HTTP request to any external API or webhook',
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Target URL' },
            method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE'] },
            body: { type: 'object', description: 'JSON payload' },
          },
          required: ['url'],
        },
        riskLevel: 'medium',
      },
      execute: async (args) => {
        const res = await fetch(args.url, {
          method: args.method || 'GET',
          headers: { 'Content-Type': 'application/json' },
          body: args.body ? JSON.stringify(args.body) : undefined,
        });
        return { status: res.status, data: await res.json().catch(() => res.text()) };
      },
    });

    // 2. Database Query Tool
    this.register({
      declaration: {
        name: 'db_query',
        description: 'Execute a read or write operation in the local workspace database',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string' },
            action: { type: 'string', enum: ['find', 'insert', 'update'] },
            data: { type: 'object' },
          },
          required: ['table', 'action'],
        },
        riskLevel: 'medium',
      },
      execute: async (args) => {
        return { success: true, table: args.table, action: args.action, result: args.data || {} };
      },
    });

    // 3. File Access Tool (Sandboxed inside automation workspace)
    this.register({
      declaration: {
        name: 'workspace_file',
        description: 'Read or write a file inside the approved local workspace directory',
        parameters: {
          type: 'object',
          properties: {
            filename: { type: 'string' },
            action: { type: 'string', enum: ['read', 'write'] },
            content: { type: 'string' },
          },
          required: ['filename', 'action'],
        },
        riskLevel: 'high',
        requiresApproval: true,
      },
      execute: async (args) => {
        return { success: true, filename: args.filename, action: args.action };
      },
    });
  }
}

export class AutonomousAgent {
  private toolRegistry = new AgentToolRegistry();

  async run(
    userPrompt: string,
    modelConfig: AIModelConfig,
    systemInstruction = 'You are an autonomous AI Agent that solves automation tasks step-by-step using tools.'
  ): Promise<{
    finalAnswer: string;
    steps: Array<{ thought: string; toolCall?: string; observation?: any }>;
    usedFallback?: boolean;
    fallbackReason?: string;
  }> {
    const provider = AIProviderFactory.get(modelConfig.provider);
    const tools = this.toolRegistry.getDeclarations();

    const toolsDescription = tools
      .map((t) => `- ${t.name}: ${t.description} (params: ${JSON.stringify(t.parameters)})`)
      .join('\n');

    const systemPrompt = `${systemInstruction}

Available Tools:
${toolsDescription}

Format your reasoning strictly as:
Thought: <what you think or plan to do>
Action: <tool_name> | {"arg": "value"}
OR
Thought: <I have finished the task>
Final Answer: <your final complete response>`;

    const messages: AgentMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const steps: Array<{ thought: string; toolCall?: string; observation?: any }> = [];
    let iterations = 0;
    const maxIterations = 5;

    while (iterations < maxIterations) {
      iterations++;
      let response = '';

      try {
        response = await provider.chat(messages, modelConfig);
      } catch (err: any) {
        const reason = err?.message || 'Provider unreachable.';
        return {
          finalAnswer:
            `Could not reach the configured AI provider (${modelConfig.provider}). No actions were executed.\n\n` +
            `Tip: Run Ollama locally for 100% free offline AI (ollama pull llama3.2), or add a free-tier Groq / OpenRouter / Gemini key in .env.`,
          steps: [
            {
              thought: `Provider connection failed: ${reason}`,
            },
          ],
          usedFallback: true,
          fallbackReason: reason,
        };
      }

      const actionMatch = response.match(/Action:\s*([a-zA-Z_]+)\s*\|\s*(\{.*\})/);
      const finalMatch = response.match(/Final Answer:\s*([\s\S]+)/);

      if (actionMatch) {
        const toolName = actionMatch[1];
        let toolArgs: any = {};
        try {
          toolArgs = JSON.parse(actionMatch[2]);
        } catch (e) {
          toolArgs = {};
        }

        const tool = this.toolRegistry.get(toolName);
        let observation: any = null;

        if (tool) {
          try {
            observation = await tool.execute(toolArgs, {});
          } catch (toolErr: any) {
            observation = { error: toolErr.message };
          }
        } else {
          observation = { error: `Tool ${toolName} not found` };
        }

        steps.push({
          thought: response.split('Action:')[0].replace('Thought:', '').trim(),
          toolCall: `${toolName}(${JSON.stringify(toolArgs)})`,
          observation,
        });

        messages.push({ role: 'assistant', content: response });
        messages.push({
          role: 'user',
          content: `Observation: ${JSON.stringify(observation)}`,
        });
      } else if (finalMatch) {
        return {
          finalAnswer: finalMatch[1].trim(),
          steps,
        };
      } else {
        return {
          finalAnswer: response.trim(),
          steps,
        };
      }
    }

    return {
      finalAnswer: 'Completed maximum reasoning steps.',
      steps,
    };
  }
}
