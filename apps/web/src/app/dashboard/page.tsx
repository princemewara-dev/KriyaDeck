'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import Link from 'next/link';
import {
  GitBranch,
  PlayCircle,
  AlertCircle,
  Sparkles,
  Bot,
  Plus,
  ArrowUpRight,
  Database,
  Server,
  Layers,
  CheckCircle2,
  Settings,
  Smartphone,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';
import { AutoPilotBridge, BridgeStatus } from '@/lib/autopilot-bridge';
import { useAuth } from '@/context/auth-context';

interface HealthData {
  status: string;
  uptime: number;
  services: {
    database: string;
    redis: string;
  };
}

interface DashboardStats {
  totalWorkflows: number;
  activeWorkflows: number;
  totalExecutions: number;
  failedExecutions: number;
  aiAgentTasks: number;
}

export default function DashboardPage() {
  const { activeWorkspace } = useAuth();
  const [health, setHealth] = useState<HealthData | null>(null);
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);
  const [apiUrlDisplay, setApiUrlDisplay] = useState('http://localhost:4000');
  const [stats, setStats] = useState<DashboardStats>({
    totalWorkflows: 0,
    activeWorkflows: 0,
    totalExecutions: 0,
    failedExecutions: 0,
    aiAgentTasks: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isNative, setIsNative] = useState(false);
  const [showInfra, setShowInfra] = useState(false);
  const [bridge, setBridge] = useState<BridgeStatus | null>(null);

  useEffect(() => {
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    setShowInfra(!native);
    if (native) {
      AutoPilotBridge.getStatus().then(setBridge).catch(() => null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchData() {
      try {
        const apiUrl = getApiUrl();
        if (active) setApiUrlDisplay(apiUrl);
        const resHealth = await fetchWithTimeout(`${apiUrl}/api/health`, {}, 2000).catch(() => null);
        if (!active) return;
        if (resHealth?.ok) {
          const data = await resHealth.json();
          setHealth(data);
          setApiReachable(true);

          const resStats = await fetchWithTimeout(
            `${apiUrl}/api/v1/dashboard/stats`,
            { headers: getAuthHeaders(activeWorkspace?.id) },
            2000
          ).catch(() => null);
          if (active && resStats?.ok) {
            const statsData = await resStats.json();
            if (statsData.success) {
              setStats(statsData.data);
            }
          }
        } else {
          setHealth(null);
          setApiReachable(false);
        }
      } catch {
        if (active) {
          setHealth(null);
          setApiReachable(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [activeWorkspace?.id]);

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto pb-6">
      {/* Phone-First Simple Quick Actions */}
      {isNative && (
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/telegram"
            className="bg-[#13161a] border border-emerald-500/30 rounded-2xl p-4 space-y-2 active:scale-98 transition-transform"
          >
            <div className="flex items-center justify-between">
              <Smartphone className="w-5 h-5 text-emerald-400" />
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  bridge?.enabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {bridge?.enabled ? 'ACTIVE' : 'OFF'}
              </span>
            </div>
            <div>
              <p className="text-sm font-bold text-white">Phone Alerts</p>
              <p className="text-[11px] text-slate-400">
                {bridge ? `${bridge.totalLocal} alerts · ${bridge.totalCaptured} scanned` : 'Email, WA & Insta'}
              </p>
            </div>
          </Link>

          <Link
            href="/settings"
            className="bg-[#13161a] border border-teal-600/30 rounded-2xl p-4 space-y-2 active:scale-98 transition-transform"
          >
            <div className="flex items-center justify-between">
              <Sparkles className="w-5 h-5 text-teal-400" />
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  bridge?.directAiKeyConfigured
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {bridge?.directAiKeyConfigured ? 'READY' : 'ADD KEY'}
              </span>
            </div>
            <div>
              <p className="text-sm font-bold text-white">Free Phone AI</p>
              <p className="text-[11px] text-slate-400">
                {bridge?.directAiProvider
                  ? `${bridge.directAiProvider.toUpperCase()} · Auto-swap`
                  : 'Groq / Gemini / OR'}
              </p>
            </div>
          </Link>

          <Link
            href="/ai-agent"
            className="bg-[#13161a] border border-emerald-600/30 rounded-2xl p-4 space-y-2 active:scale-98 transition-transform"
          >
            <Bot className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-white">AI Assistant</p>
              <p className="text-[11px] text-slate-400">Chat &amp; build flows</p>
            </div>
          </Link>

          <Link
            href="/templates"
            className="bg-[#13161a] border border-cyan-500/30 rounded-2xl p-4 space-y-2 active:scale-98 transition-transform"
          >
            <Layers className="w-5 h-5 text-cyan-400" />
            <div>
              <p className="text-sm font-bold text-white">Templates</p>
              <p className="text-[11px] text-slate-400">1-tap automations</p>
            </div>
          </Link>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-900/40 via-emerald-900/20 to-zinc-900/80 border border-teal-600/20 p-5 sm:p-8">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-600/10 border border-teal-600/30 text-teal-400 text-xs font-medium mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isNative ? 'Standalone Phone Automation' : 'AI-First Visual Automation Platform'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {isNative ? 'KriyaDeck' : 'Welcome to KriyaDeck'}
          </h1>
          <p className="mt-2 text-slate-300 text-xs sm:text-sm leading-relaxed">
            {isNative
              ? 'Filters your important Gmail, WhatsApp & Instagram alerts automatically and runs free cloud AI right from your phone — no laptop needed.'
              : 'Build visual workflows with drag-and-drop nodes, or let the AI Agent synthesize complex automations from natural language prompts.'}
          </p>

          <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            {isNative ? (
              <Link
                href="/telegram"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/25 transition-all active:scale-98"
              >
                <Smartphone className="w-4 h-4" />
                <span>Open Smart Phone Alerts</span>
              </Link>
            ) : (
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-bold shadow-lg shadow-emerald-700/30 transition-all border border-emerald-400/30 active:scale-98"
              >
                <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span>Open Interactive Testing Lab</span>
              </Link>
            )}
            <Link
              href="/workflows/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-lg shadow-teal-700/30 transition-all active:scale-98"
            >
              <Plus className="w-4 h-4" />
              <span>Create Workflow</span>
            </Link>
            <Link
              href="/ai-agent"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-slate-200 text-xs font-semibold border border-zinc-700 transition-all active:scale-98"
            >
              <Bot className="w-4 h-4 text-emerald-400" />
              <span>Ask AI to Build Automation</span>
            </Link>
            <Link
              href="/templates"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-700 text-slate-300 text-xs font-semibold border border-zinc-800 transition-all active:scale-98"
            >
              <Layers className="w-4 h-4 text-slate-400" />
              <span>Browse Templates</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Grid - concise labels so nothing truncates on phones */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Workflows</span>
            <GitBranch className="w-4 h-4 text-teal-400 shrink-0 ml-1" />
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-white">{stats.totalWorkflows}</span>
            <span className="text-[10px] sm:text-xs text-slate-400 font-mono">created</span>
          </div>
        </div>

        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Active</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 ml-1" />
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-emerald-400">{stats.activeWorkflows}</span>
            <span className="text-[10px] sm:text-xs text-emerald-500/70 font-mono">live</span>
          </div>
        </div>

        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Runs</span>
            <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0 ml-1" />
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-white">{stats.totalExecutions}</span>
            <span className="text-[10px] sm:text-xs text-slate-400 font-mono">total</span>
          </div>
        </div>

        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">Failed</span>
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 ml-1" />
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-rose-400">{stats.failedExecutions}</span>
            <span className="text-[10px] sm:text-xs text-rose-400/60 font-mono">errors</span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-[#13161a] border border-[#262a31] rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider">AI Tasks</span>
            <Bot className="w-4 h-4 text-teal-400 shrink-0 ml-1" />
          </div>
          <div className="mt-2 sm:mt-3 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-white">{stats.aiAgentTasks}</span>
            <span className="text-[10px] sm:text-xs text-teal-400/60 font-mono">reasoned</span>
          </div>
        </div>
      </div>

      {/* System Health & Status Banner (collapsible on phone for simplicity!) */}
      <div className="bg-[#13161a] border border-[#262a31] rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowInfra((v) => !v)}
          className="w-full p-4 sm:p-5 flex items-center justify-between gap-2 text-left hover:bg-zinc-800/20 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Server className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-300 truncate">
              {isNative ? 'Optional: PC / Server Backend' : 'Infrastructure Health Status'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-slate-400">
              {health
                ? `Online · ${Math.floor(health.uptime)}s`
                : loading
                ? 'Checking...'
                : isNative
                ? 'Standalone'
                : 'Offline'}
            </span>
            {showInfra ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </div>
        </button>

        {showInfra && (
          <div className="px-4 sm:px-6 pb-4 sm:pb-6 pt-1 border-t border-[#262a31]">

        {apiReachable === false && (
          <div
            className={`mb-4 p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              isNative
                ? 'bg-teal-600/10 border-teal-600/20 text-teal-200'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
            }`}
          >
            <span>
              {isNative ? (
                <>
                  Running in <strong>Standalone Phone Mode</strong> — Phone Alerts, Testing Lab &amp; Standalone Phone AI work with zero laptop. Optional: set a PC/Cloud URL in Settings for server-backed workflows (<code className="font-mono text-teal-100">{apiUrlDisplay}</code>).
                </>
              ) : (
                <>
                  Could not reach API server at <code className="font-mono text-amber-200">{apiUrlDisplay}</code>. On mobile, set your PC&apos;s LAN IP or hosted URL in Settings.
                </>
              )}
            </span>
            <Link
              href="/settings"
              className={`inline-flex items-center gap-1 font-semibold hover:underline shrink-0 ${
                isNative ? 'text-teal-200' : 'text-amber-200'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Configure URL</span>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* API Server */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#0b0d0f] border border-[#262a31]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Server className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <p className="text-xs font-medium text-slate-200 truncate">Fastify API & WebSockets</p>
                <p className="text-[10px] text-slate-400 truncate">{apiUrlDisplay}</p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ml-2 ${
                health?.status === 'healthy'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : apiReachable
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              }`}
            >
              {health?.status === 'healthy' ? 'Online' : apiReachable ? 'Degraded' : loading ? 'Checking' : 'Offline'}
            </span>
          </div>

          {/* PostgreSQL */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#0b0d0f] border border-[#262a31]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Database className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <p className="text-xs font-medium text-slate-200 truncate">PostgreSQL (Prisma)</p>
                <p className="text-[10px] text-slate-400">Port 5432</p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ml-2 ${
                health?.services.database === 'connected'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              {health?.services.database === 'connected' ? 'Connected' : 'Standby'}
            </span>
          </div>

          {/* Redis & BullMQ */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#0b0d0f] border border-[#262a31]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Layers className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <p className="text-xs font-medium text-slate-200 truncate">Redis & BullMQ Worker</p>
                <p className="text-[10px] text-slate-400">Port 6379</p>
              </div>
            </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ml-2 ${
                  health?.services.redis === 'connected'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                }`}
              >
                {health?.services.redis === 'connected' ? 'Connected' : 'Standby'}
              </span>
            </div>
          </div>
          </div>
        )}
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        {/* Visual Builder Card */}
        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-5 sm:p-6 hover:border-teal-600/50 transition-all flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-teal-600/10 border border-teal-600/20 flex items-center justify-center mb-3 sm:mb-4">
              <GitBranch className="w-5 h-5 text-teal-400" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white">Visual Node Builder</h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Assemble complex workflows with drag-and-drop triggers, AI agents, conditional branches, loops, and custom code nodes.
            </p>
          </div>
          <div className="mt-4 sm:mt-6">
            <Link
              href="/workflows/new"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300"
            >
              <span>Open Visual Canvas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* AI Agent Builder Card */}
        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-5 sm:p-6 hover:border-emerald-600/50 transition-all flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center mb-3 sm:mb-4">
              <Bot className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white">Build with AI</h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Describe your automation in plain English. The AI agent generates valid DAG workflows and maps node configurations automatically.
            </p>
          </div>
          <div className="mt-4 sm:mt-6">
            <Link
              href="/ai-agent"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              <span>Prompt the AI Agent</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Template Library Card */}
        <div className="bg-[#13161a] border border-[#262a31] rounded-xl p-5 sm:p-6 hover:border-cyan-500/50 transition-all flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-3 sm:mb-4">
              <Layers className="w-5 h-5 text-cyan-400" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white">Ready-Made Templates</h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Pre-configured workflows for Gmail triage, Slack alerts, Sentry error triage, web scraping, and database syncing.
            </p>
          </div>
          <div className="mt-4 sm:mt-6">
            <Link
              href="/templates"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
            >
              <span>Browse Catalog</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
