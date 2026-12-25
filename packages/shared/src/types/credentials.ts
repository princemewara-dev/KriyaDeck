export type CredentialType =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'ollama'
  | 'gmail'
  | 'google_oauth'
  | 'slack'
  | 'discord'
  | 'github'
  | 'postgres'
  | 'custom_api';

export interface CredentialSummary {
  id: string;
  name: string;
  type: CredentialType;
  workspaceId: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}
