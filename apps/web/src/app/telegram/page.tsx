'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  BellRing,
  Send,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Smartphone,
  Mail,
  MessageCircle,
  Camera,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import { AutoPilotBridge, BridgeStatus, CapturedEvent } from '@/lib/autopilot-bridge';

const DEFAULT_STATUS: BridgeStatus = {
  notificationAccessGranted: false,
  postNotificationsGranted: false,
  enabled: false,
  localAlertsEnabled: true,
  botTokenConfigured: false,
  chatId: '',
  watchGmail: true,
  watchWhatsApp: true,
  watchInstagram: true,
  onlyImportant: true,
  keywords: '',
  totalCaptured: 0,
  totalLocal: 0,
  totalSent: 0,
  lastError: '',
  directAiProvider: 'groq',
  directAiModel: 'llama-3.3-70b-versatile',
  directAiKeyConfigured: false,
};

export default function PhoneAlertsPage() {
  const [isNative, setIsNative] = useState(false);
  const [status, setStatus] = useState<BridgeStatus>(DEFAULT_STATUS);
  const [events, setEvents] = useState<CapturedEvent[]>([]);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [keywords, setKeywords] = useState('');
  const [showTelegram, setShowTelegram] = useState(false);
  const [catFilter, setCatFilter] = useState<'ALL' | 'URGENT' | 'WORK' | 'IMPORTANT' | 'NORMAL'>('ALL');
  const [alertSearch, setAlertSearch] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const s = await AutoPilotBridge.getStatus();
      setStatus(s);
      setChatId((prev) => prev || s.chatId || '');
      setKeywords((prev) => prev || s.keywords || '');
      const ev = await AutoPilotBridge.getRecentEvents();
      setEvents(Array.isArray(ev?.events) ? ev.events : []);
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'Native bridge unavailable.' });
    }
  }, []);

  useEffect(() => {
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    if (native) {
      refresh();
      const onFocus = () => refresh();
      window.addEventListener('focus', onFocus);
      const timer = setInterval(refresh, 5000);
      return () => {
        window.removeEventListener('focus', onFocus);
        clearInterval(timer);
      };
    }
  }, [refresh]);

  const handleGrantAccess = async () => {
    if (!isNative) return;
    try {
      await AutoPilotBridge.openNotificationAccessSettings();
      setFeedback({
        ok: true,
        msg: 'Enable "KriyaDeck Message Monitor" in Android Notification Access settings, then return here.',
      });
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'Could not open settings.' });
    }
  };

  const handleRequestPostPerm = async () => {
    if (!isNative) return;
    const res = await AutoPilotBridge.requestPostNotificationPermission();
    setFeedback({
      ok: res.granted,
      msg: res.granted ? 'Phone notification permission granted!' : 'Please tap Allow in the system popup.',
    });
    refresh();
  };

  const handleTestLocalAlert = async () => {
    if (!isNative) return;
    setBusy(true);
    try {
      const res = await AutoPilotBridge.sendTestLocalNotification();
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setBusy(false);
    }
  };

  const sanitizeKeywordsInput = (raw: string) =>
    raw
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.replace(/[^\p{L}\p{N}]/gu, '').length >= 2)
      .join(', ');

  const handleSave = async (overrides?: Partial<BridgeStatus>) => {
    if (!isNative) return;
    setBusy(true);
    setFeedback(null);
    try {
      const cleanKeywords = sanitizeKeywordsInput(keywords);
      const payload: Record<string, any> = {
        enabled: overrides?.enabled ?? status.enabled,
        localAlertsEnabled: overrides?.localAlertsEnabled ?? status.localAlertsEnabled,
        watchGmail: overrides?.watchGmail ?? status.watchGmail,
        watchWhatsApp: overrides?.watchWhatsApp ?? status.watchWhatsApp,
        watchInstagram: overrides?.watchInstagram ?? status.watchInstagram,
        onlyImportant: overrides?.onlyImportant ?? status.onlyImportant,
        chatId: chatId.trim(),
        keywords: cleanKeywords,
      };
      if (botToken.trim()) payload.botToken = botToken.trim();
      const next = await AutoPilotBridge.saveConfig(payload);
      setStatus(next);
      setKeywords(next.keywords || '');
      setBotToken('');
      const dropped = keywords.trim().length > 0 && cleanKeywords.length === 0;
      setFeedback({
        ok: true,
        msg: dropped
          ? 'Ignored invalid punctuation-only keyword entry. Rules saved cleanly.'
          : 'Phone alert rules saved securely on this device.',
      });
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'Failed to save configuration.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTestTelegram = async () => {
    if (!isNative) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await AutoPilotBridge.sendTestTelegram({
        botToken: botToken.trim() || undefined,
        chatId: chatId.trim() || undefined,
      });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    if (!isNative) return;
    await AutoPilotBridge.clearEvents();
    await refresh();
  };

  const badgeStyle = (cat: CapturedEvent['category']) => {
    if (cat === 'URGENT') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    if (cat === 'WORK') return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    if (cat === 'IMPORTANT') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-zinc-800 text-slate-400 border-zinc-700';
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold mb-2">
            <Smartphone className="w-3.5 h-3.5" />
            <span>100% Standalone On-Phone</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Smart Phone Alerts
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Categorizes Email, WhatsApp, and Instagram notifications directly on your phone — works with zero laptop and zero Telegram bot.
          </p>
        </div>

        {isNative && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleTestLocalAlert}
              disabled={busy}
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white disabled:opacity-40"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Test Alert</span>
            </button>
            <button
              onClick={refresh}
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-slate-200"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Top Status Strip */}
      {isNative && (
        <div className="grid grid-cols-4 gap-2 text-center">
          <button
            onClick={() => handleSave({ enabled: !status.enabled })}
            className={`p-2.5 rounded-xl border transition-colors ${
              status.enabled
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-[#13161a] border-[#262a31] text-slate-400'
            }`}
          >
            <p className="text-[10px] uppercase">Monitor</p>
            <p className="text-xs font-bold mt-0.5">{status.enabled ? 'ON' : 'OFF'}</p>
          </button>
          <div className="p-2.5 rounded-xl bg-[#13161a] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Scanned</p>
            <p className="text-xs font-bold text-white mt-0.5">{status.totalCaptured}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#13161a] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Alerted</p>
            <p className="text-xs font-bold text-emerald-400 mt-0.5">{status.totalLocal}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#13161a] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Saved</p>
            <p className="text-xs font-bold text-teal-300 mt-0.5">{events.length}</p>
          </div>
        </div>
      )}

      {!isNative && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>Open this page inside the <strong>KriyaDeck Android APK</strong> to enable on-device alerts.</span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.ok
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Step 1: Permissions */}
      <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>1. Android Permissions (No Device Admin Needed)</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0b0d0f] border border-[#262a31] flex flex-col justify-between gap-3">
            <div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                  status.notificationAccessGranted
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}
              >
                {status.notificationAccessGranted ? 'Granted' : 'Required'}
              </span>
              <p className="text-xs font-semibold text-white mt-2">Read Incoming Alerts</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Allows categorizing Gmail, WhatsApp &amp; Instagram.</p>
            </div>
            <button
              onClick={handleGrantAccess}
              disabled={!isNative}
              className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold disabled:opacity-40"
            >
              {status.notificationAccessGranted ? 'Open Settings' : 'Grant Notification Access'}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0b0d0f] border border-[#262a31] flex flex-col justify-between gap-3">
            <div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                  status.postNotificationsGranted
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}
              >
                {status.postNotificationsGranted ? 'Granted' : 'Required'}
              </span>
              <p className="text-xs font-semibold text-white mt-2">Show Direct Alerts</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Posts priority alerts right on your phone without Telegram.</p>
            </div>
            <div className="flex gap-2">
              {!status.postNotificationsGranted && (
                <button
                  onClick={handleRequestPostPerm}
                  disabled={!isNative}
                  className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40"
                >
                  Allow
                </button>
              )}
              <button
                onClick={handleTestLocalAlert}
                disabled={!isNative || busy}
                className="flex-1 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-slate-200 text-xs font-semibold disabled:opacity-40"
              >
                Send Test Alert
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Monitoring Rules */}
      <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <BellRing className="w-4 h-4 text-emerald-400" />
              <span>2. Smart Categorizer Rules</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Labels messages as URGENT / WORK / IMPORTANT / NORMAL.</p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={status.enabled}
              disabled={!isNative}
              onChange={(e) => handleSave({ enabled: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
            <span className={`text-xs font-bold ${status.enabled ? 'text-emerald-400' : 'text-slate-400'}`}>
              {status.enabled ? 'ACTIVE' : 'OFF'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { key: 'watchGmail' as const, label: 'Email / Gmail', icon: Mail },
            { key: 'watchWhatsApp' as const, label: 'WhatsApp', icon: MessageCircle },
            { key: 'watchInstagram' as const, label: 'Instagram', icon: Camera },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl bg-[#0b0d0f] border border-[#262a31] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-slate-200 font-medium">
                  <Icon className="w-4 h-4 text-teal-400" />
                  {item.label}
                </span>
                <input
                  type="checkbox"
                  checked={status[item.key]}
                  disabled={!isNative}
                  onChange={(e) => handleSave({ [item.key]: e.target.checked } as any)}
                  className="accent-teal-600 w-4 h-4"
                />
              </label>
            );
          })}
        </div>

        <div className="space-y-2.5 text-xs text-slate-300">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={status.localAlertsEnabled}
              disabled={!isNative}
              onChange={(e) => handleSave({ localAlertsEnabled: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
            <span>Direct On-Phone Notifications (Recommended — zero setup, works offline)</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={status.onlyImportant}
              disabled={!isNative}
              onChange={(e) => handleSave({ onlyImportant: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
            <span>Alert only on Important / Work / Urgent messages</span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Extra Important Keywords (comma-separated)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. mom, dad, placement, client, urgent"
              className="flex-1 bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-600"
            />
            <button
              onClick={() => handleSave()}
              disabled={!isNative || busy}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
            >
              Save Keywords
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#262a31] text-xs">
          <div className="p-2.5 rounded-xl bg-[#0b0d0f] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Captured</p>
            <p className="text-lg font-bold text-white mt-0.5">{status.totalCaptured}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#0b0d0f] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Phone Alerts</p>
            <p className="text-lg font-bold text-emerald-400 mt-0.5">{status.totalLocal}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#0b0d0f] border border-[#262a31]">
            <p className="text-[10px] uppercase text-slate-400">Telegram</p>
            <p className="text-lg font-bold text-sky-400 mt-0.5">{status.totalSent}</p>
          </div>
        </div>
      </div>

      {/* Optional Telegram Forwarding (Collapsed by default!) */}
      <div className="bg-[#13161a] border border-[#262a31] rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowTelegram((prev) => !prev)}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors"
        >
          <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
            <Send className="w-3.5 h-3.5 text-sky-400" />
            <span>Optional: Also forward alerts to Telegram Bot</span>
            {status.botTokenConfigured && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Configured
              </span>
            )}
          </span>
          {showTelegram ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showTelegram && (
          <div className="px-5 pb-5 pt-2 border-t border-[#262a31] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder={status.botTokenConfigured ? 'Token saved (leave blank to keep)' : 'Bot Token (123456:ABC...)'}
                className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="Telegram Chat ID"
                className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleSave()}
                disabled={!isNative || busy}
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40"
              >
                Save Telegram
              </button>
              <button
                onClick={handleSendTestTelegram}
                disabled={!isNative || busy}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-sky-300 text-xs font-semibold disabled:opacity-40"
              >
                Test Telegram
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Feed */}
      <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Recent Categorized Alerts ({events.length})</h2>
          {events.length > 0 && (
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {events.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(['ALL', 'URGENT', 'WORK', 'IMPORTANT', 'NORMAL'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCatFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono whitespace-nowrap border transition-colors ${
                    catFilter === cat
                      ? 'bg-teal-700 text-white border-teal-600'
                      : 'bg-[#0b0d0f] text-slate-400 border-[#262a31] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={alertSearch}
                onChange={(e) => setAlertSearch(e.target.value)}
                placeholder="Filter alerts by sender or text..."
                className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        )}

        {events.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No alerts captured yet. Grant permissions above and flip the switch to ACTIVE.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto">
            {events
              .filter((ev) => catFilter === 'ALL' || ev.category === catFilter)
              .filter((ev) => {
                const q = alertSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  ev.sender.toLowerCase().includes(q) ||
                  ev.message.toLowerCase().includes(q) ||
                  ev.app.toLowerCase().includes(q)
                );
              })
              .map((ev) => (
              <div key={ev.id} className="p-3 rounded-xl bg-[#0b0d0f] border border-[#262a31] space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded border font-mono font-bold ${badgeStyle(ev.category)}`}>
                      {ev.category}
                    </span>
                    <span className="font-semibold text-slate-300">{ev.app}</span>
                  </div>
                  <span className="text-slate-500">
                    {ev.timestamp}
                    {ev.sentLocal ? ' · Alerted ✓' : ''}
                    {ev.sentToTelegram ? ' · TG ✓' : ''}
                  </span>
                </div>
                <p className="text-xs font-semibold text-white">{ev.sender}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{ev.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
