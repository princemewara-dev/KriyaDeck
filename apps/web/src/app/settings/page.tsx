'use client';

import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Cpu,
  Shield,
  Save,
  CheckCircle2,
  HardDrive,
  Server,
  Zap,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AIProviderId,
  DEFAULT_APP_SETTINGS,
  fetchWithTimeout,
  loadAppSettings,
  saveAppSettings,
} from '@/lib/runtime-config';

import { AutoPilotBridge } from '@/lib/autopilot-bridge';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'ai' | 'connection' | 'engine' | 'security' | 'storage'>('connection');
  const [isSaved, setIsSaved] = useState(false);

  const [apiUrl, setApiUrl] = useState(DEFAULT_APP_SETTINGS.apiUrl);
  const [ollamaUrl, setOllamaUrl] = useState(DEFAULT_APP_SETTINGS.ollamaUrl);
  const [defaultProvider, setDefaultProvider] = useState<AIProviderId>(DEFAULT_APP_SETTINGS.defaultProvider);
  const [defaultModel, setDefaultModel] = useState(DEFAULT_APP_SETTINGS.defaultModel);
  const [workerConcurrency, setWorkerConcurrency] = useState(DEFAULT_APP_SETTINGS.workerConcurrency);
  const [maxExecutionSeconds, setMaxExecutionSeconds] = useState(DEFAULT_APP_SETTINGS.maxExecutionSeconds);
  const [enableHitlApprovals, setEnableHitlApprovals] = useState(DEFAULT_APP_SETTINGS.enableHitlApprovals);
  const [sandboxFolder, setSandboxFolder] = useState(DEFAULT_APP_SETTINGS.sandboxFolder);

  const [testStatus, setTestStatus] = useState<{ state: 'idle' | 'testing' | 'ok' | 'fail'; message: string }>({
    state: 'idle',
    message: '',
  });
  const [isNative, setIsNative] = useState(false);
  const [phoneAiProvider, setPhoneAiProvider] = useState<'groq' | 'openrouter' | 'gemini'>('groq');
  const [phoneAiModel, setPhoneAiModel] = useState('llama-3.3-70b-versatile');
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [openrouterKeyInput, setOpenrouterKeyInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [groqSaved, setGroqSaved] = useState(false);
  const [openrouterSaved, setOpenrouterSaved] = useState(false);
  const [geminiSaved, setGeminiSaved] = useState(false);
  const [autoFailover, setAutoFailover] = useState(true);
  const [phoneAiKeySaved, setPhoneAiKeySaved] = useState(false);
  const [phoneAiStatus, setPhoneAiStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [keystoreEncrypted, setKeystoreEncrypted] = useState<boolean | null>(null);
  const [maskSensitiveEnabled, setMaskSensitiveEnabled] = useState(true);
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [blockScreenshotsEnabled, setBlockScreenshotsEnabled] = useState(false);
  const [deviceSecure, setDeviceSecure] = useState(true);
  const [securityMsg, setSecurityMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const s = loadAppSettings();
    setApiUrl(s.apiUrl);
    setOllamaUrl(s.ollamaUrl);
    setDefaultProvider(s.defaultProvider);
    setDefaultModel(s.defaultModel);
    setWorkerConcurrency(s.workerConcurrency);
    setMaxExecutionSeconds(s.maxExecutionSeconds);
    setEnableHitlApprovals(s.enableHitlApprovals);
    setSandboxFolder(s.sandboxFolder);

    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    if (native) {
      setActiveTab('ai');
      AutoPilotBridge.getStatus()
        .then((st) => {
          if (st.directAiProvider === 'openrouter' || st.directAiProvider === 'gemini' || st.directAiProvider === 'groq') {
            setPhoneAiProvider(st.directAiProvider);
          }
          if (st.directAiModel) setPhoneAiModel(st.directAiModel);
          setPhoneAiKeySaved(Boolean(st.directAiKeyConfigured));
          setGroqSaved(Boolean(st.directAiGroqConfigured));
          setOpenrouterSaved(Boolean(st.directAiOpenRouterConfigured));
          setGeminiSaved(Boolean(st.directAiGeminiConfigured));
          setAutoFailover(st.directAiAutoFailover !== false);
          if (typeof st.keystoreEncrypted === 'boolean') setKeystoreEncrypted(st.keystoreEncrypted);
          setMaskSensitiveEnabled(st.maskSensitiveEnabled !== false);
          setAppLockEnabled(Boolean(st.appLockEnabled));
          setBlockScreenshotsEnabled(Boolean(st.blockScreenshotsEnabled));
          setDeviceSecure(st.deviceSecure !== false);
        })
        .catch(() => null);
    }
  }, []);

  const handleSavePhoneAi = async () => {
    if (!isNative) return;
    setPhoneAiStatus(null);
    const st = await AutoPilotBridge.saveDirectAiConfig({
      provider: phoneAiProvider,
      model: phoneAiModel,
      autoFailover,
      ...(groqKeyInput.trim() ? { groqKey: groqKeyInput.trim() } : {}),
      ...(openrouterKeyInput.trim() ? { openrouterKey: openrouterKeyInput.trim() } : {}),
      ...(geminiKeyInput.trim() ? { geminiKey: geminiKeyInput.trim() } : {}),
    });
    setPhoneAiKeySaved(Boolean(st?.directAiKeyConfigured));
    setGroqSaved(Boolean(st?.directAiGroqConfigured));
    setOpenrouterSaved(Boolean(st?.directAiOpenRouterConfigured));
    setGeminiSaved(Boolean(st?.directAiGeminiConfigured));
    setAutoFailover(st?.directAiAutoFailover !== false);
    setGroqKeyInput('');
    setOpenrouterKeyInput('');
    setGeminiKeyInput('');
    setPhoneAiStatus({
      ok: true,
      msg: 'Standalone Phone AI & auto-failover keys saved privately on this device!',
    });
  };

  const handleTestPhoneAi = async () => {
    if (!isNative) return;
    setPhoneAiStatus({ ok: true, msg: 'Contacting AI directly over phone network (with auto-failover)...' });
    const inlineKey =
      phoneAiProvider === 'groq'
        ? groqKeyInput.trim()
        : phoneAiProvider === 'openrouter'
        ? openrouterKeyInput.trim()
        : geminiKeyInput.trim();
    const res = await AutoPilotBridge.callDirectAi({
      provider: phoneAiProvider,
      model: phoneAiModel,
      ...(inlineKey ? { apiKey: inlineKey } : {}),
      userPrompt: 'Reply in one short sentence: KriyaDeck mobile direct mode is working!',
    });
    const extra = res.failoverNote ? ` (${res.failoverNote})` : '';
    setPhoneAiStatus({
      ok: res.ok,
      msg: res.ok ? `AI (${res.provider}) replied: ${res.text}${extra}` : res.message || 'Failed',
    });
  };

  const handleSave = () => {
    saveAppSettings({
      apiUrl,
      ollamaUrl,
      defaultProvider,
      defaultModel,
      workerConcurrency: Number.isFinite(workerConcurrency) ? workerConcurrency : 5,
      maxExecutionSeconds: Number.isFinite(maxExecutionSeconds) ? maxExecutionSeconds : 120,
      enableHitlApprovals,
      sandboxFolder,
    });
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleTestConnection = async () => {
    const target = apiUrl.trim().replace(/\/+$/, '');
    setTestStatus({ state: 'testing', message: `Testing ${target}/api/health...` });
    try {
      const res = await fetchWithTimeout(`${target}/api/health`, {}, 3000);
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setTestStatus({
          state: 'ok',
          message: `Connected (${data.status}). DB: ${data.services?.database}, Redis: ${data.services?.redis}`,
        });
      } else {
        setTestStatus({ state: 'fail', message: `HTTP ${res.status} from ${target}` });
      }
    } catch (err: any) {
      setTestStatus({
        state: 'fail',
        message: `Unreachable (${err?.message || 'network error'}). Make sure the API server is running and reachable from this device.`,
      });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">System Settings</h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure backend server URL (for mobile &amp; LAN), free AI providers, worker limits, and sandboxing
          </p>
        </div>

        <button
          onClick={handleSave}
          className="self-start sm:self-auto whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-md shadow-teal-700/25 transition-all active:scale-95"
        >
          {isSaved ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          <span>{isSaved ? 'Settings Saved' : 'Save Changes'}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 border-b border-[#262a31] pb-2 overflow-x-auto">
        {[
          { id: 'connection', name: 'Server & Mobile URL', icon: Server },
          { id: 'ai', name: 'AI Models (Free First)', icon: Cpu },
          { id: 'engine', name: 'Execution Engine', icon: Zap },
          { id: 'security', name: 'Safety & Approvals', icon: Shield },
          { id: 'storage', name: 'Sandboxed Storage', icon: HardDrive },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-teal-700/15 text-teal-400 border border-teal-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-zinc-800/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.name}</span>
            </button>
          );
        })}
      </div>

      <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 sm:p-6 shadow-sm">
        {activeTab === 'connection' && (
          <div className="space-y-5 max-w-3xl">
            <div>
              <h3 className="text-sm font-bold text-white">Backend API Server URL</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                On PC use <code className="text-slate-300">http://localhost:4000</code>. On Android phone over Wi-Fi, enter your PC&apos;s LAN IP (for example <code className="text-slate-300">http://192.168.1.10:4000</code>) or your deployed HTTPS URL.
              </p>
              <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="http://192.168.1.10:4000"
                  className="flex-1 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-teal-600"
                />
                <button
                  onClick={handleTestConnection}
                  disabled={testStatus.state === 'testing'}
                  className="whitespace-nowrap shrink-0 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {testStatus.state === 'testing' ? 'Testing...' : 'Test Connection'}
                </button>
              </div>

              {testStatus.state !== 'idle' && (
                <div
                  className={`mt-3 p-3 rounded-lg border text-xs flex items-start gap-2 ${
                    testStatus.state === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : testStatus.state === 'fail'
                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                      : 'bg-zinc-800/60 border-zinc-700 text-slate-300'
                  }`}
                >
                  {testStatus.state === 'ok' ? (
                    <Wifi className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{testStatus.message}</span>
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              All settings are saved locally in this browser / Android WebView and persist across restarts.
            </p>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-6 max-w-3xl">
            <div className="space-y-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-emerald-300">Standalone Phone AI (Auto-Failover)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Works over 4G/5G/Wi-Fi with zero laptop. Add 1 or more free keys — if one hits its limit, AutoPilot automatically switches to the next!
                  </p>
                </div>
                {phoneAiKeySaved && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                    Ready
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={phoneAiProvider}
                  onChange={(e) => {
                    const p = e.target.value as 'groq' | 'openrouter' | 'gemini';
                    setPhoneAiProvider(p);
                    setPhoneAiModel(
                      p === 'groq'
                        ? 'llama-3.3-70b-versatile'
                        : p === 'openrouter'
                        ? 'meta-llama/llama-3.3-70b-instruct:free'
                        : 'gemini-2.0-flash'
                    );
                  }}
                  className="bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="groq">Primary: Groq (Free Fast)</option>
                  <option value="openrouter">Primary: OpenRouter (:free)</option>
                  <option value="gemini">Primary: Google Gemini (Free)</option>
                </select>
                <input
                  type="text"
                  value={phoneAiModel}
                  onChange={(e) => setPhoneAiModel(e.target.value)}
                  className="bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFailover}
                  onChange={(e) => setAutoFailover(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4"
                />
                <span>Auto-switch to backup free AI when limit / error occurs</span>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>Groq API Key <span className="text-slate-500">(console.groq.com)</span></span>
                  {groqSaved && <span className="text-emerald-400 font-mono text-[10px]">SAVED</span>}
                </div>
                <input
                  type="password"
                  value={groqKeyInput}
                  onChange={(e) => setGroqKeyInput(e.target.value)}
                  placeholder={groqSaved ? 'Saved (leave blank to keep)' : 'gsk_...'}
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
                />

                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>OpenRouter Key <span className="text-slate-500">(openrouter.ai/keys)</span></span>
                  {openrouterSaved && <span className="text-emerald-400 font-mono text-[10px]">SAVED</span>}
                </div>
                <input
                  type="password"
                  value={openrouterKeyInput}
                  onChange={(e) => setOpenrouterKeyInput(e.target.value)}
                  placeholder={openrouterSaved ? 'Saved (leave blank to keep)' : 'sk-or-...'}
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
                />

                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>Gemini API Key <span className="text-slate-500">(aistudio.google.com/apikey)</span></span>
                  {geminiSaved && <span className="text-emerald-400 font-mono text-[10px]">SAVED</span>}
                </div>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={geminiSaved ? 'Saved (leave blank to keep)' : 'AIza...'}
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSavePhoneAi}
                  disabled={!isNative}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40"
                >
                  Save Phone AI
                </button>
                <button
                  onClick={handleTestPhoneAi}
                  disabled={!isNative}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-emerald-300 text-xs font-semibold disabled:opacity-40"
                >
                  Test AI + Failover
                </button>
              </div>
              {!isNative && (
                <p className="text-[11px] text-slate-500">
                  Available inside the Android APK. On PC, set your free key in <code>.env</code> or use local Ollama.
                </p>
              )}
              {phoneAiStatus && (
                <p className={`text-xs ${phoneAiStatus.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {phoneAiStatus.msg}
                </p>
              )}
            </div>

            <div className="border-t border-[#262a31] pt-5">
              <h3 className="text-sm font-bold text-white">Default AI Provider (Web &amp; PC)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Groq, OpenRouter (:free models), and Gemini offer fast free tiers. Ollama runs offline on your PC.
              </p>
              <select
                value={defaultProvider}
                onChange={(e) => {
                  const p = e.target.value as AIProviderId;
                  setDefaultProvider(p);
                  const defaults: Record<AIProviderId, string> = {
                    ollama: 'llama3.2',
                    groq: 'llama-3.3-70b-versatile',
                    openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
                    lmstudio: 'local-model',
                    gemini: 'gemini-2.0-flash',
                    openai: 'gpt-4o-mini',
                    anthropic: 'claude-3-5-sonnet-20241022',
                  };
                  setDefaultModel(defaults[p]);
                }}
                className="mt-2.5 w-full sm:w-96 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="groq">Groq — Free Tier Cloud API</option>
                <option value="openrouter">OpenRouter — Free :free Models</option>
                <option value="gemini">Google Gemini — Free Tier Available</option>
                <option value="ollama">Ollama — 100% Free Local Offline (PC)</option>
                <option value="lmstudio">LM Studio — Free Local (PC)</option>
                <option value="openai">OpenAI — Paid</option>
                <option value="anthropic">Anthropic Claude — Paid</option>
              </select>
            </div>

            <div className="border-t border-[#262a31] pt-5">
              <h3 className="text-sm font-bold text-white">Default Model Name</h3>
              <input
                type="text"
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                className="mt-2.5 w-full sm:w-96 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
            </div>

            <div className="border-t border-[#262a31] pt-5">
              <h3 className="text-sm font-bold text-white">Local Ollama Service Endpoint (PC / Laptop Only)</h3>
              <input
                type="text"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                className="mt-2.5 w-full sm:w-96 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
            </div>
          </div>
        )}

        {activeTab === 'engine' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h3 className="text-sm font-bold text-white">Worker Thread Concurrency</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Preferred BullMQ jobs executed simultaneously per worker process (saved as local preference).
              </p>
              <input
                type="number"
                min={1}
                max={20}
                value={workerConcurrency}
                onChange={(e) => setWorkerConcurrency(parseInt(e.target.value, 10) || 1)}
                className="mt-2.5 w-32 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="border-t border-[#262a31] pt-5">
              <h3 className="text-sm font-bold text-white">Execution Timeout Limit (Seconds)</h3>
              <input
                type="number"
                min={10}
                max={600}
                step={10}
                value={maxExecutionSeconds}
                onChange={(e) => setMaxExecutionSeconds(parseInt(e.target.value, 10) || 120)}
                className="mt-2.5 w-32 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6 max-w-3xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-white">Enforce Human-in-the-Loop (HITL)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Require manual review before executing high-impact nodes (deletes, public posts, emails, payments).
                </p>
              </div>
              <input
                type="checkbox"
                checked={enableHitlApprovals}
                onChange={(e) => setEnableHitlApprovals(e.target.checked)}
                className="accent-teal-600 w-4 h-4 cursor-pointer mt-1 shrink-0"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2.5">
              <Shield className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                When enabled, approval gates pause execution with status <code>WAITING</code> until approved in Executions.
              </span>
            </div>

            <div className="border-t border-[#262a31] pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">On-Device Android Security Hardening</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Real protections inside the KriyaDeck Android APK to prevent leaks if someone accesses your unlocked phone.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                    HTTPS-ONLY
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-teal-500/10 text-teal-300 border border-teal-500/25">
                    {keystoreEncrypted === null ? 'KEYSTORE' : keystoreEncrypted ? 'KEYSTORE AES-256' : 'KEYSTORE N/A'}
                  </span>
                </div>
              </div>

              <div className="space-y-3 bg-[#0b0d0f] border border-[#262a31] rounded-xl p-4">
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white">OTP &amp; Card Number Masking</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Automatically redacts 4–8 digit OTP/PIN/CVV codes and masks card/account numbers before saving logs, forwarding to Telegram, or calling cloud AI.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={maskSensitiveEnabled}
                    disabled={!isNative}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setSecurityMsg(null);
                      try {
                        const st = await AutoPilotBridge.saveSecurityConfig({ maskSensitiveEnabled: next });
                        setMaskSensitiveEnabled(st.maskSensitiveEnabled !== false);
                        setSecurityMsg({ ok: true, text: next ? 'OTP & card masking enabled.' : 'Warning: OTP masking turned off.' });
                      } catch (err: any) {
                        setSecurityMsg({ ok: false, text: err?.message || 'Failed to save setting.' });
                      }
                    }}
                    className="accent-emerald-500 w-4 h-4 mt-1 shrink-0"
                  />
                </label>

                <div className="border-t border-[#262a31]" />

                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white">Biometric / Device PIN App Lock</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Locks KriyaDeck when it leaves the foreground and requires fingerprint, face, or device PIN on reopen.
                      {!deviceSecure && isNative ? ' (Set a phone PIN/fingerprint in Android Settings first.)' : ''}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={appLockEnabled}
                    disabled={!isNative}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setSecurityMsg(null);
                      try {
                        const st = await AutoPilotBridge.saveSecurityConfig({ appLockEnabled: next });
                        setAppLockEnabled(Boolean(st.appLockEnabled));
                        setSecurityMsg({ ok: true, text: next ? 'App Lock enabled! Re-opening KriyaDeck will require unlock.' : 'App Lock disabled.' });
                      } catch (err: any) {
                        setSecurityMsg({ ok: false, text: err?.message || 'Enable a phone screen lock first.' });
                      }
                    }}
                    className="accent-teal-500 w-4 h-4 mt-1 shrink-0"
                  />
                </label>

                <div className="border-t border-[#262a31]" />

                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white">Block Screenshots &amp; Recents Preview</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Enables Android <code>FLAG_SECURE</code> so screenshots, screen recording, and task-switcher previews hide KriyaDeck.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={blockScreenshotsEnabled}
                    disabled={!isNative}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setSecurityMsg(null);
                      try {
                        const st = await AutoPilotBridge.saveSecurityConfig({ blockScreenshotsEnabled: next });
                        setBlockScreenshotsEnabled(Boolean(st.blockScreenshotsEnabled));
                        setSecurityMsg({ ok: true, text: next ? 'Screenshot protection (FLAG_SECURE) enabled.' : 'Screenshot protection disabled.' });
                      } catch (err: any) {
                        setSecurityMsg({ ok: false, text: err?.message || 'Failed to update setting.' });
                      }
                    }}
                    className="accent-teal-500 w-4 h-4 mt-1 shrink-0"
                  />
                </label>
              </div>

              {securityMsg && (
                <p className={`text-xs ${securityMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {securityMsg.text}
                </p>
              )}
              {!isNative && (
                <p className="text-[11px] text-slate-500">
                  Hardware Keystore, Biometric App Lock, and FLAG_SECURE are active inside the Android APK.
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'storage' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h3 className="text-sm font-bold text-white">Restricted Workspace Folder</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Relative directory sandbox boundary for backend file operations. Configure <code>AUTOMATION_WORKSPACE_PATH</code> in <code>.env</code> for server enforcement.
              </p>
              <input
                type="text"
                value={sandboxFolder}
                onChange={(e) => setSandboxFolder(e.target.value)}
                className="mt-2.5 w-full sm:w-96 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
