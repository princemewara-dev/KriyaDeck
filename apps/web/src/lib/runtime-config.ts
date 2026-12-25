export type AIProviderId =
  | 'ollama'
  | 'groq'
  | 'openrouter'
  | 'lmstudio'
  | 'openai'
  | 'anthropic'
  | 'gemini';

export interface AppSettings {
  apiUrl: string;
  ollamaUrl: string;
  defaultProvider: AIProviderId;
  defaultModel: string;
  workerConcurrency: number;
  maxExecutionSeconds: number;
  enableHitlApprovals: boolean;
  sandboxFolder: string;
}

export const SETTINGS_STORAGE_KEY = 'autopilot_system_settings';
export const API_URL_STORAGE_KEY = 'autopilot_api_url';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  ollamaUrl: 'http://localhost:11434',
  defaultProvider: 'groq',
  defaultModel: 'llama-3.3-70b-versatile',
  workerConcurrency: 5,
  maxExecutionSeconds: 120,
  enableHitlApprovals: true,
  sandboxFolder: './automation-workspace',
};

export function getApiUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const custom = localStorage.getItem(API_URL_STORAGE_KEY)?.trim();
      if (custom) return custom.replace(/\/+$/, '');
      const savedRaw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.apiUrl && typeof parsed.apiUrl === 'string' && parsed.apiUrl.trim()) {
          return parsed.apiUrl.trim().replace(/\/+$/, '');
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  return 'http://localhost:4000';
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      apiUrl: (parsed.apiUrl || DEFAULT_APP_SETTINGS.apiUrl).replace(/\/+$/, ''),
      ollamaUrl: (parsed.ollamaUrl || DEFAULT_APP_SETTINGS.ollamaUrl).replace(/\/+$/, ''),
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  const normalized: AppSettings = {
    ...settings,
    apiUrl: settings.apiUrl.trim().replace(/\/+$/, '') || DEFAULT_APP_SETTINGS.apiUrl,
    ollamaUrl: settings.ollamaUrl.trim().replace(/\/+$/, '') || DEFAULT_APP_SETTINGS.ollamaUrl,
  };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  localStorage.setItem(API_URL_STORAGE_KEY, normalized.apiUrl);
}

export function getAuthHeaders(workspaceId?: string | null): Record<string, string> {
  const headers: Record<string, string> = {};
  if (workspaceId) headers['x-workspace-id'] = workspaceId;
  if (typeof window !== 'undefined') {
    try {
      const token = localStorage.getItem('autopilot_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch {
      // ignore
    }
  }
  return headers;
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 3000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
