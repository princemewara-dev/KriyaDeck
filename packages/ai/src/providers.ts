import { AIModelConfig, AgentMessage } from '@autopilot/shared';

export interface AIProvider {
  name: string;
  chat(messages: AgentMessage[], config: AIModelConfig): Promise<string>;
}

const DEFAULT_TIMEOUT_MS = 30000;

function makeTimeoutSignal(timeoutMs = DEFAULT_TIMEOUT_MS): AbortSignal {
  return AbortSignal.timeout(timeoutMs);
}

// 1. OpenAI & OpenAI-compatible provider (OpenAI, Groq, OpenRouter, LM Studio, vLLM)
export class OpenAIProvider implements AIProvider {
  name: string;
  private defaultBaseUrl: string;
  private defaultModel: string;
  private envKeyName: string;
  private requiresKey: boolean;

  constructor(options?: {
    name?: string;
    defaultBaseUrl?: string;
    defaultModel?: string;
    envKeyName?: string;
    requiresKey?: boolean;
  }) {
    this.name = options?.name || 'openai';
    this.defaultBaseUrl = options?.defaultBaseUrl || 'https://api.openai.com/v1';
    this.defaultModel = options?.defaultModel || 'gpt-4o-mini';
    this.envKeyName = options?.envKeyName || 'OPENAI_API_KEY';
    this.requiresKey = options?.requiresKey ?? true;
  }

  async chat(messages: AgentMessage[], config: AIModelConfig): Promise<string> {
    const baseUrl = (config.baseUrl || this.defaultBaseUrl).replace(/\/+$/, '');
    const apiKey = config.apiKey || process.env[this.envKeyName];
    const isLocal =
      baseUrl.includes('localhost') ||
      baseUrl.includes('127.0.0.1') ||
      baseUrl.includes('host.docker.internal');

    if (this.requiresKey && !apiKey && !isLocal) {
      throw new Error(
        `${this.name.toUpperCase()} API key is required. Set ${this.envKeyName} in .env or add it in Credentials/Settings.`
      );
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      };
      if (this.name === 'openrouter') {
        headers['HTTP-Referer'] = process.env.WEB_URL || 'http://localhost:3000';
        headers['X-Title'] = 'AutoPilot AI';
      }

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: config.model || this.defaultModel,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          temperature: config.temperature ?? 0.7,
          max_tokens: config.maxTokens ?? 2000,
        }),
        signal: makeTimeoutSignal(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `${this.name} request failed (${res.status})`);
      }

      return data.choices?.[0]?.message?.content || '';
    } catch (err: any) {
      throw new Error(`${this.name} Provider Error: ${err.message}`);
    }
  }
}

// 2. Anthropic Claude Provider
export class AnthropicProvider implements AIProvider {
  name = 'anthropic';

  async chat(messages: AgentMessage[], config: AIModelConfig): Promise<string> {
    const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('Anthropic API key is required. Set ANTHROPIC_API_KEY in .env.');
    }

    try {
      const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
      const promptMsgs = messages.filter((m) => m.role !== 'system');

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model || 'claude-3-5-sonnet-20241022',
          system: systemMsg || undefined,
          messages: promptMsgs.map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          })),
          max_tokens: config.maxTokens ?? 2000,
          temperature: config.temperature ?? 0.7,
        }),
        signal: makeTimeoutSignal(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `Anthropic request failed (${res.status})`);
      }

      return data.content?.[0]?.text || '';
    } catch (err: any) {
      throw new Error(`Anthropic Provider Error: ${err.message}`);
    }
  }
}

// 3. Google Gemini Provider (Free tier available via Google AI Studio)
export class GeminiProvider implements AIProvider {
  name = 'gemini';

  async chat(messages: AgentMessage[], config: AIModelConfig): Promise<string> {
    const apiKey = config.apiKey || process.env.GOOGLE_AI_API_KEY;
    if (!apiKey) {
      throw new Error('Google AI API key is required. Set GOOGLE_AI_API_KEY in .env.');
    }

    const model = config.model || 'gemini-2.0-flash';
    try {
      const systemParts = messages
        .filter((m) => m.role === 'system')
        .map((m) => ({ text: m.content }));
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const payload: Record<string, any> = {
        contents,
        generationConfig: {
          temperature: config.temperature ?? 0.7,
          maxOutputTokens: config.maxTokens ?? 2000,
        },
      };
      if (systemParts.length > 0) {
        payload.system_instruction = { parts: systemParts };
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(payload),
          signal: makeTimeoutSignal(),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `Gemini API request failed (${res.status})`);
      }

      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (err: any) {
      throw new Error(`Gemini Provider Error: ${err.message}`);
    }
  }
}

// 4. Ollama Local Offline LLM Provider (100% Free Forever, Open-Source, Zero API Key)
export class OllamaProvider implements AIProvider {
  name = 'ollama';

  async chat(messages: AgentMessage[], config: AIModelConfig): Promise<string> {
    const baseUrl = (config.baseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, '');
    const model = config.model || 'llama3.2';

    try {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          stream: false,
          options: {
            temperature: config.temperature ?? 0.7,
          },
        }),
        signal: makeTimeoutSignal(45000),
      });

      if (!res.ok) {
        throw new Error(`Ollama returned status ${res.status}. Is Ollama running with model "${model}" on ${baseUrl}?`);
      }

      const data = await res.json();
      return data.message?.content || '';
    } catch (err: any) {
      throw new Error(`Ollama (Local Free AI) Error: ${err.message}`);
    }
  }
}

export class AIProviderFactory {
  private static providers = new Map<string, AIProvider>([
    ['ollama', new OllamaProvider()],
    [
      'groq',
      new OpenAIProvider({
        name: 'groq',
        defaultBaseUrl: 'https://api.groq.com/openai/v1',
        defaultModel: 'llama-3.3-70b-versatile',
        envKeyName: 'GROQ_API_KEY',
      }),
    ],
    [
      'openrouter',
      new OpenAIProvider({
        name: 'openrouter',
        defaultBaseUrl: 'https://openrouter.ai/api/v1',
        defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
        envKeyName: 'OPENROUTER_API_KEY',
      }),
    ],
    [
      'lmstudio',
      new OpenAIProvider({
        name: 'lmstudio',
        defaultBaseUrl: 'http://localhost:1234/v1',
        defaultModel: 'local-model',
        envKeyName: 'LMSTUDIO_API_KEY',
        requiresKey: false,
      }),
    ],
    ['openai', new OpenAIProvider()],
    ['anthropic', new AnthropicProvider()],
    ['gemini', new GeminiProvider()],
  ]);

  static get(providerName: string): AIProvider {
    const provider = this.providers.get((providerName || 'ollama').toLowerCase());
    if (!provider) {
      return this.providers.get('ollama')!;
    }
    return provider;
  }
}
