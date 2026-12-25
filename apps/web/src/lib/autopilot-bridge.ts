import { registerPlugin } from '@capacitor/core';

export interface BridgeStatus {
  notificationAccessGranted: boolean;
  postNotificationsGranted: boolean;
  enabled: boolean;
  localAlertsEnabled: boolean;
  botTokenConfigured: boolean;
  chatId: string;
  watchGmail: boolean;
  watchWhatsApp: boolean;
  watchInstagram: boolean;
  onlyImportant: boolean;
  keywords: string;
  totalCaptured: number;
  totalLocal: number;
  totalSent: number;
  lastError: string;
  directAiProvider: string;
  directAiModel: string;
  directAiKeyConfigured: boolean;
  directAiGroqConfigured?: boolean;
  directAiOpenRouterConfigured?: boolean;
  directAiGeminiConfigured?: boolean;
  directAiAutoFailover?: boolean;
  linkedinConfigured?: boolean;
  linkedinUrn?: string;
  keystoreEncrypted?: boolean;
  maskSensitiveEnabled?: boolean;
  appLockEnabled?: boolean;
  blockScreenshotsEnabled?: boolean;
  deviceSecure?: boolean;
}

export interface CapturedEvent {
  id: string;
  app: string;
  sender: string;
  message: string;
  category: 'URGENT' | 'WORK' | 'IMPORTANT' | 'NORMAL';
  timestamp: string;
  sentLocal?: boolean;
  sentToTelegram: boolean;
  telegramError?: string;
}

export interface AutoPilotBridgeInterface {
  getStatus(): Promise<BridgeStatus>;
  openNotificationAccessSettings(): Promise<void>;
  requestPostNotificationPermission(): Promise<{ granted: boolean }>;
  sendTestLocalNotification(): Promise<{ ok: boolean; message: string }>;
  saveConfig(opts: Record<string, any>): Promise<BridgeStatus>;
  saveDirectAiConfig(opts: Record<string, any>): Promise<BridgeStatus>;
  callDirectAi(opts: Record<string, any>): Promise<{
    ok: boolean;
    text?: string;
    message?: string;
    provider?: string;
    model?: string;
    usedFailover?: boolean;
    failoverNote?: string;
  }>;
  sendTestTelegram(opts: { botToken?: string; chatId?: string }): Promise<{ ok: boolean; message: string }>;
  getRecentEvents(): Promise<{ events: CapturedEvent[] }>;
  clearEvents(): Promise<{ ok: boolean }>;
  saveLinkedInConfig(opts: { accessToken?: string; personUrn?: string; clear?: boolean }): Promise<BridgeStatus>;
  shareToLinkedIn(opts: { text: string }): Promise<{ ok: boolean; message: string }>;
  publishLinkedInPost(opts: { text: string }): Promise<{ ok: boolean; message: string }>;
  saveSecurityConfig(opts: {
    maskSensitiveEnabled?: boolean;
    appLockEnabled?: boolean;
    blockScreenshotsEnabled?: boolean;
  }): Promise<BridgeStatus>;
}

export const AutoPilotBridge = registerPlugin<AutoPilotBridgeInterface>('AutoPilotBridge');
