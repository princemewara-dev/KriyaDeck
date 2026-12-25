import { FastifyPluginAsync } from 'fastify';
import { AIWorkflowGenerator, AutonomousAgent } from '@autopilot/ai';
import { config } from '@autopilot/config';

export const aiRoutes: FastifyPluginAsync = async (fastify) => {
  const workflowGenerator = new AIWorkflowGenerator();
  const autonomousAgent = new AutonomousAgent();

  // 1. Generate workflow from natural language prompt
  fastify.post('/ai/generate-workflow', async (request, reply) => {
    const { prompt, modelConfig } = (request.body as any) || {};

    if (!prompt || typeof prompt !== 'string') {
      return reply.status(400).send({
        success: false,
        error: 'Prompt string is required to generate a workflow',
      });
    }

    try {
      const mergedConfig = {
        provider: 'ollama',
        ...modelConfig,
        ...(modelConfig?.provider === 'ollama' || !modelConfig?.provider
          ? { baseUrl: modelConfig?.baseUrl || config.OLLAMA_BASE_URL }
          : {}),
      };
      const result = await workflowGenerator.generateFromPrompt(prompt, mergedConfig);
      return reply.send({
        success: true,
        data: result,
      });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // 2. Chat with Autonomous AI Agent with Tool execution
  fastify.post('/ai/agent-chat', async (request, reply) => {
    const { prompt, modelConfig, systemInstruction } = (request.body as any) || {};

    if (!prompt) {
      return reply.status(400).send({ success: false, error: 'Prompt is required' });
    }

    try {
      const provider = modelConfig?.provider || 'ollama';
      const defaultModels: Record<string, string> = {
        ollama: 'llama3.2',
        groq: 'llama-3.3-70b-versatile',
        openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
        lmstudio: 'local-model',
        openai: 'gpt-4o-mini',
        anthropic: 'claude-3-5-sonnet-20241022',
        gemini: 'gemini-2.0-flash',
      };
      const agentConfig = {
        provider,
        model: modelConfig?.model || defaultModels[provider] || 'llama3.2',
        ...(provider === 'ollama'
          ? { baseUrl: modelConfig?.baseUrl || config.OLLAMA_BASE_URL }
          : {}),
        ...modelConfig,
      };

      const result = await autonomousAgent.run(prompt, agentConfig, systemInstruction);
      return reply.send({
        success: true,
        data: result,
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // 3. List available AI providers and check local Ollama status
  fastify.get('/ai/models', async (request, reply) => {
    let ollamaOnline = false;
    let localModels: string[] = [];

    try {
      const baseUrl = config.OLLAMA_BASE_URL.replace(/\/+$/, '');
      const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (res.ok) {
        ollamaOnline = true;
        const data = (await res.json()) as any;
        localModels = (data.models || []).map((m: any) => m.name);
      }
    } catch {
      // Ollama not running locally
    }

    return reply.send({
      success: true,
      data: {
        providers: [
          {
            id: 'ollama',
            name: 'Ollama (100% Free Local Offline)',
            freeTier: true,
            online: ollamaOnline,
            models: localModels.length > 0 ? localModels : ['llama3.2', 'qwen2.5-coder', 'mistral'],
          },
          {
            id: 'groq',
            name: 'Groq (Free Tier Cloud)',
            freeTier: true,
            online: Boolean(config.GROQ_API_KEY),
            models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it'],
          },
          {
            id: 'openrouter',
            name: 'OpenRouter (Free :free Models)',
            freeTier: true,
            online: Boolean(config.OPENROUTER_API_KEY),
            models: [
              'meta-llama/llama-3.3-70b-instruct:free',
              'qwen/qwen-2.5-coder-32b-instruct:free',
              'google/gemma-3-12b-it:free',
            ],
          },
          {
            id: 'lmstudio',
            name: 'LM Studio (Free Local)',
            freeTier: true,
            online: false,
            models: ['local-model'],
          },
          {
            id: 'gemini',
            name: 'Google Gemini (Free Tier Available)',
            freeTier: true,
            online: Boolean(config.GOOGLE_AI_API_KEY),
            models: ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'],
          },
          {
            id: 'openai',
            name: 'OpenAI (Paid)',
            freeTier: false,
            online: Boolean(config.OPENAI_API_KEY),
            models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
          },
          {
            id: 'anthropic',
            name: 'Anthropic Claude (Paid)',
            freeTier: false,
            online: Boolean(config.ANTHROPIC_API_KEY),
            models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
          },
        ],
      },
    });
  });
};
