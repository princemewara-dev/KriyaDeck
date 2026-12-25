'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Blocks,
  Mail,
  Database,
  Sparkles,
  ExternalLink,
  Share2,
  KeyRound,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { AutoPilotBridge } from '@/lib/autopilot-bridge';
import { fetchWithTimeout, getApiUrl } from '@/lib/runtime-config';

const DEFAULT_LINKEDIN_DRAFT = `Think of n8n, but built as a standalone Android + web node automation studio instead of requiring a 24/7 server.

I open-sourced KriyaDeck (Next.js, Capacitor, and Android's NotificationListenerService).

What actually works right now:
- Filters Email (Gmail, Outlook, Yahoo), WhatsApp & Instagram notifications on-device using rules and keywords
- Visual node builder (@xyflow/react) with local storage and dry-run testing
- 19 editable starter templates (exam & security alerts, message recaps, drafts with Human-in-the-Loop approval)
- Optional free-tier AI key failover (Groq -> OpenRouter -> Gemini) + optional Ollama on PC
- 1-tap share to LinkedIn composer (and optional Official UGC API with your own token)

It respects Android OS boundaries - it does not silently block SMS or clear other apps' caches.

GitHub (MIT License): https://github.com/princemewara-dev/KriyaDeck

What everyday phone task would you automate first?

#AndroidDev #n8n #NextJS #OpenSource #Automation #BuildInPublic`;

interface Integration {
  id: string;
  name: string;
  category: string;
  description: string;
  connected?: boolean;
  freeTier?: boolean;
  actionHref: string;
}

const INTEGRATION_CATALOG: Integration[] = [
  {
    id: 'ollama',
    name: 'Ollama (100% Free Local AI)',
    category: 'ai',
    freeTier: true,
    actionHref: '/settings',
    description: 'Run open-source models like Llama 3.2, Qwen2.5-Coder, and Mistral completely offline with zero API cost.',
  },
  {
    id: 'groq',
    name: 'Groq (Free Tier Cloud AI)',
    category: 'ai',
    freeTier: true,
    actionHref: '/credentials',
    description: 'Ultra-fast free-tier inference for Llama 3.3 70B & Gemma via OpenAI-compatible API.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free :free Models)',
    category: 'ai',
    freeTier: true,
    actionHref: '/credentials',
    description: 'Access community-hosted free LLM models through a single OpenAI-compatible endpoint.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'ai',
    freeTier: true,
    actionHref: '/credentials',
    description: 'Gemini 2.0 Flash / 1.5 Flash with free tier via Google AI Studio API key.',
  },
  {
    id: 'postgres',
    name: 'PostgreSQL Database',
    category: 'data',
    actionHref: '/settings',
    description: 'Direct SQL query and relational row storage in your self-hosted workspace database.',
  },
  {
    id: 'gmail',
    name: 'Gmail & Google Workspace',
    category: 'communication',
    actionHref: '/credentials',
    description: 'Trigger on incoming emails, draft replies, and send automated responses.',
  },
  {
    id: 'slack',
    name: 'Slack',
    category: 'communication',
    actionHref: '/credentials',
    description: 'Send direct messages, post channel alerts, and listen for team events.',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn (HITL Drafts)',
    category: 'communication',
    actionHref: '/credentials',
    description: 'Draft profile updates and posts with Human-in-the-Loop approval before publishing.',
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    category: 'productivity',
    actionHref: '/credentials',
    description: 'Read and append rows to Google Sheets for lead, expense, and project tracking.',
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'developer',
    actionHref: '/credentials',
    description: 'Trigger workflows on PRs, issues, commits, and dispatch repository actions.',
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT-4o / mini)',
    category: 'ai',
    actionHref: '/credentials',
    description: 'High-reasoning cloud LLM capabilities for text analysis and extraction.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    category: 'ai',
    actionHref: '/credentials',
    description: 'Long-context document analysis, summarization, and autonomous agent tasks.',
  },
];

export default function IntegrationsPage() {
  const [statusMap, setStatusMap] = useState<Record<string, boolean>>({});
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [liConfigured, setLiConfigured] = useState(false);
  const [liUrn, setLiUrn] = useState('');
  const [liToken, setLiToken] = useState('');
  const [liDraft, setLiDraft] = useState(DEFAULT_LINKEDIN_DRAFT);
  const [liMessage, setLiMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [liBusy, setLiBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const loadNativeLinkedIn = async () => {
      if (!Capacitor.isNativePlatform()) return;
      try {
        const s = await AutoPilotBridge.getStatus();
        if (!active) return;
        setLiConfigured(Boolean(s.linkedinConfigured));
        setLiUrn(s.linkedinUrn || '');
      } catch {}
    };
    loadNativeLinkedIn();
    const check = async () => {
      const apiUrl = getApiUrl();
      const [hRes, mRes] = await Promise.all([
        fetchWithTimeout(`${apiUrl}/api/health`, {}, 2000).catch(() => null),
        fetchWithTimeout(`${apiUrl}/api/v1/ai/models`, {}, 2000).catch(() => null),
      ]);
      if (!active) return;

      const map: Record<string, boolean> = {};
      if (hRes?.ok) {
        setBackendOnline(true);
        const h = await hRes.json().catch(() => null);
        if (h?.services?.database === 'connected') map.postgres = true;
      } else {
        setBackendOnline(false);
      }

      if (mRes?.ok) {
        const m = await mRes.json().catch(() => null);
        const providers = m?.data?.providers;
        if (Array.isArray(providers)) {
          for (const p of providers) {
            map[p.id] = Boolean(p.online);
          }
        }
      }
      setStatusMap(map);
    };
    check();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-6">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-600/10 border border-teal-600/20 text-teal-400 text-xs font-semibold mb-2">
          <Blocks className="w-3.5 h-3.5" />
          <span>Ecosystem Connectors</span>
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Integrations &amp; SaaS Hub</h1>
        <p className="text-xs text-slate-400 mt-1">
          Live status from your backend server — connect free local AI or cloud APIs in Credentials &amp; Settings.
        </p>
      </div>

      {backendOnline === false && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
          Backend API is offline, so live server status cannot be verified. On-device connectors like LinkedIn Share still work below.
        </div>
      )}

      {/* LinkedIn Integration Studio (1-Tap Native Share + Optional Official API) */}
      <div className="bg-[#13161a] border border-teal-600/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-teal-600/15 border border-teal-600/30 flex items-center justify-center text-teal-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">LinkedIn Integration (HITL Safe)</h2>
              <p className="text-[11px] text-slate-400">
                1-tap native share to LinkedIn composer (free, no token) or optional Official UGC API publish.
              </p>
            </div>
          </div>
          <span
            className={`self-start px-2.5 py-1 rounded text-[10px] font-mono font-semibold uppercase border ${
              liConfigured
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-zinc-800 text-teal-300 border-teal-600/30'
            }`}
          >
            {liConfigured ? 'API Connected' : 'Share Ready'}
          </span>
        </div>

        <textarea
          rows={5}
          value={liDraft}
          onChange={(e) => setLiDraft(e.target.value)}
          className="w-full rounded-xl bg-[#0b0d0f] border border-[#262a31] p-3 text-xs text-slate-200 focus:outline-none focus:border-teal-600"
          placeholder="Write your LinkedIn post draft..."
        />

        <div className="flex flex-wrap gap-2">
          <button
            disabled={liBusy}
            onClick={async () => {
              setLiBusy(true);
              setLiMessage(null);
              try {
                if (Capacitor.isNativePlatform()) {
                  const res = await AutoPilotBridge.shareToLinkedIn({ text: liDraft });
                  setLiMessage({ ok: res.ok, text: res.message });
                } else if (navigator.clipboard) {
                  await navigator.clipboard.writeText(liDraft);
                  setLiMessage({ ok: true, text: 'Draft copied! Paste it into LinkedIn.' });
                }
              } catch (e: any) {
                setLiMessage({ ok: false, text: e?.message || 'Share failed' });
              } finally {
                setLiBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Open in LinkedIn Composer</span>
          </button>

          {liConfigured && (
            <button
              disabled={liBusy}
              onClick={async () => {
                if (!confirm('Publish this draft to LinkedIn via official API?')) return;
                setLiBusy(true);
                setLiMessage(null);
                try {
                  const res = await AutoPilotBridge.publishLinkedInPost({ text: liDraft });
                  setLiMessage({ ok: res.ok, text: res.message });
                } catch (e: any) {
                  setLiMessage({ ok: false, text: e?.message || 'Publish failed' });
                } finally {
                  setLiBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Publish via API</span>
            </button>
          )}
        </div>

        <div className="pt-3 border-t border-[#262a31] space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <KeyRound className="w-3.5 h-3.5 text-teal-400" />
            <span>Optional: Official LinkedIn API (stored only on your phone)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="password"
              value={liToken}
              onChange={(e) => setLiToken(e.target.value)}
              placeholder="OAuth Access Token (w_member_social)"
              className="rounded-lg bg-[#0b0d0f] border border-[#262a31] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={liUrn}
              onChange={(e) => setLiUrn(e.target.value)}
              placeholder="Person URN (urn:li:person:...)"
              className="rounded-lg bg-[#0b0d0f] border border-[#262a31] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="flex gap-2">
            <button
              disabled={liBusy || !Capacitor.isNativePlatform()}
              onClick={async () => {
                setLiBusy(true);
                setLiMessage(null);
                try {
                  const s = await AutoPilotBridge.saveLinkedInConfig({ accessToken: liToken, personUrn: liUrn });
                  setLiConfigured(Boolean(s.linkedinConfigured));
                  setLiUrn(s.linkedinUrn || '');
                  setLiToken('');
                  setLiMessage({ ok: true, text: 'LinkedIn API credentials saved on device.' });
                } catch (e: any) {
                  setLiMessage({ ok: false, text: e?.message || 'Save failed' });
                } finally {
                  setLiBusy(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-teal-300 border border-[#262a31] disabled:opacity-50"
            >
              Save API Keys
            </button>
            {liConfigured && (
              <button
                disabled={liBusy}
                onClick={async () => {
                  const s = await AutoPilotBridge.saveLinkedInConfig({ clear: true });
                  setLiConfigured(Boolean(s.linkedinConfigured));
                  setLiUrn('');
                  setLiMessage({ ok: true, text: 'Cleared LinkedIn API credentials.' });
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-rose-950/50 text-xs font-semibold text-rose-400 border border-[#262a31]"
              >
                Disconnect
              </button>
            )}
          </div>
        </div>

        {liMessage && (
          <div
            className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${
              liMessage.ok
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
            }`}
          >
            {liMessage.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{liMessage.text}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {INTEGRATION_CATALOG.map((item) => {
          const isConnected = Boolean(statusMap[item.id]);
          return (
            <div
              key={item.id}
              className="bg-[#13161a] border border-[#262a31] hover:border-zinc-700 rounded-xl p-5 flex flex-col justify-between shadow-sm transition-all group"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0b0d0f] border border-[#262a31] flex items-center justify-center text-teal-400 shadow-inner">
                    {item.category === 'ai' ? (
                      <Sparkles className="w-5 h-5 text-emerald-400" />
                    ) : item.category === 'communication' ? (
                      <Mail className="w-5 h-5 text-teal-400" />
                    ) : item.category === 'data' ? (
                      <Database className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Blocks className="w-5 h-5 text-cyan-400" />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {item.freeTier && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        FREE
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase border ${
                        isConnected
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : backendOnline === false
                          ? 'bg-zinc-800 text-slate-400 border-zinc-700'
                          : 'bg-zinc-800 text-slate-300 border-zinc-700'
                      }`}
                    >
                      {isConnected ? 'Connected' : backendOnline === false ? 'Offline' : 'Not Configured'}
                    </span>
                  </div>
                </div>

                <h3 className="mt-4 text-sm font-bold text-white group-hover:text-teal-300 transition-colors">
                  {item.name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-6 pt-3 border-t border-zinc-800 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500 uppercase">{item.category}</span>
                <Link
                  href={item.actionHref}
                  className="flex items-center gap-1 text-xs font-semibold text-teal-400 hover:text-teal-300"
                >
                  <span>{isConnected ? 'Manage' : 'Configure'}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
