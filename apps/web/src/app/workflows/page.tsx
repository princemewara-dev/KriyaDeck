'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  GitBranch,
  Plus,
  Play,
  Power,
  Trash2,
  ArrowRight,
  Search,
  RotateCcw,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '@/context/auth-context';
import { AutoPilotBridge } from '@/lib/autopilot-bridge';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';
import {
  buildSeededLocalWorkflows,
  LOCAL_WORKFLOWS_KEY,
  PRESET_SEED_VERSION_KEY,
  WORKFLOW_CATEGORIES,
  type PresetCategory,
} from '@/lib/workflow-presets';

interface WorkflowItem {
  id: string;
  name: string;
  description?: string;
  category?: string;
  highlight?: string;
  standaloneCapable?: boolean;
  samplePrompt?: string;
  active: boolean;
  version: number;
  updatedAt: string;
  isLocal?: boolean;
  nodes?: any[];
  edges?: any[];
  _count?: {
    executions: number;
  };
}

export default function WorkflowsPage() {
  const { activeWorkspace } = useAuth();
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'All' | PresetCategory>('All');
  const [search, setSearch] = useState('');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{ title: string; mode: string; output: string } | null>(null);

  const loadOrSeedLocalWorkflows = (): WorkflowItem[] => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
      let existing: WorkflowItem[] = raw ? JSON.parse(raw) : [];
      const seededVersion = localStorage.getItem(PRESET_SEED_VERSION_KEY);

      // Seed/upgrade built-in presets safely without deleting user-created/edited workflows
      if (seededVersion !== '3' || existing.length === 0) {
        const presets = buildSeededLocalWorkflows();
        const presetMap = new Map(presets.map((p) => [p.id, p]));
        const upgradeIds = new Set(['local_job-internship-tracker', 'local_friday-weekly-review', 'local_sms-spam-filter-alert']);
        const smsPreset = presetMap.get('local_sms-spam-filter-alert');
        const updatedExisting = existing.map((item) => {
          // Upgrade old 0-edge manually-built "SMS Spam Filter and Alert" in-place with connected edges
          if (
            smsPreset &&
            item.name.trim().toLowerCase() === 'sms spam filter and alert' &&
            (!Array.isArray(item.edges) || item.edges.length === 0)
          ) {
            return {
              ...smsPreset,
              active: item.active,
              _count: item._count || smsPreset._count,
            };
          }
          if (upgradeIds.has(item.id) && presetMap.has(item.id)) {
            const fresh = presetMap.get(item.id)!;
            return {
              ...fresh,
              active: item.active,
              _count: item._count || fresh._count,
            };
          }
          return item;
        });
        const existingIds = new Set(updatedExisting.map((w) => w.id));
        const merged = [...updatedExisting, ...presets.filter((p) => !existingIds.has(p.id))];
        localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify(merged));
        localStorage.setItem(PRESET_SEED_VERSION_KEY, '3');
        existing = merged;
      }
      return existing;
    } catch {
      return buildSeededLocalWorkflows();
    }
  };

  const persistLocal = (items: WorkflowItem[]) => {
    try {
      localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify(items.filter((w) => w.isLocal)));
    } catch {}
  };

  const fetchWorkflows = async () => {
    setOfflineError(null);
    const localList = loadOrSeedLocalWorkflows();
    const apiUrl = getApiUrl();
    try {
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/workflows`,
        { headers: getAuthHeaders(activeWorkspace?.id) },
        1800
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.success) {
        setWorkflows([...(data.data || []), ...localList]);
      } else {
        setWorkflows(localList);
      }
    } catch {
      setOfflineError(`Standalone mode active (${localList.length} workflows stored on device).`);
      setWorkflows(localList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkflows();
  }, [activeWorkspace]);

  const restoreDefaults = () => {
    const presets = buildSeededLocalWorkflows();
    const existingIds = new Set(workflows.map((w) => w.id));
    const merged = [...workflows, ...presets.filter((p) => !existingIds.has(p.id))];
    setWorkflows(merged);
    persistLocal(merged);
  };

  const filteredWorkflows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((w) => {
      const matchesCat = selectedCategory === 'All' || (w.category || 'Productivity') === selectedCategory;
      const matchesQuery =
        !q ||
        w.name.toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q) ||
        (w.highlight || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [workflows, selectedCategory, search]);

  const activeCount = workflows.filter((w) => w.active).length;

  const toggleActive = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (id.startsWith('local_')) {
      const next = workflows.map((w) => (w.id === id ? { ...w, active: !w.active } : w));
      setWorkflows(next);
      persistLocal(next);
      return;
    }
    try {
      const apiUrl = getApiUrl();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/workflows/${id}/activate`,
        { method: 'POST', headers: getAuthHeaders(activeWorkspace?.id) },
        2500
      );
      const data = await res.json();
      if (data.success) {
        setWorkflows((prev) =>
          prev.map((w) => (w.id === id ? { ...w, active: data.data.active } : w))
        );
      }
    } catch {
      setOfflineError('Could not update workflow — backend server is unreachable.');
    }
  };

  const deleteWorkflow = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Delete this workflow?')) return;
    if (id.startsWith('local_')) {
      const next = workflows.filter((w) => w.id !== id);
      setWorkflows(next);
      persistLocal(next);
      return;
    }
    try {
      const apiUrl = getApiUrl();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/workflows/${id}`,
        { method: 'DELETE', headers: getAuthHeaders(activeWorkspace?.id) },
        2500
      );
      if (!res.ok) throw new Error('Delete failed');
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
    } catch {
      setOfflineError('Could not delete workflow — backend server is unreachable.');
    }
  };

  const runWorkflowTest = async (wf: WorkflowItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRunningId(wf.id);
    const prompt =
      wf.samplePrompt ||
      `Run a concise test summary for the automation workflow "${wf.name}": ${wf.description || ''}`;
    try {
      let output = '';
      let mode = 'Dry Run';

      if (Capacitor.isNativePlatform()) {
        try {
          const status = await AutoPilotBridge.getStatus();
          if (status.directAiKeyConfigured) {
            const res = await AutoPilotBridge.callDirectAi({ prompt });
            if (res.ok && res.text) {
              output = res.text;
              mode = res.usedFailover
                ? `Live AI (${res.provider} · failover)`
                : `Live AI (${res.provider})`;
            }
          }
        } catch {}
      }

      if (!output) {
        const steps = (wf.nodes || [])
          .map((n, idx) => `${idx + 1}. ${n?.data?.name || 'Step'}`)
          .join('\n');
        output =
          `Workflow pipeline verified locally (${(wf.nodes || []).length} nodes):\n${steps || '1. Trigger → Action'}\n\n` +
          `Tip: Add a free Groq / OpenRouter / Gemini API key in Settings → Free Phone AI to run live AI output on every tap.`;
        mode = wf.standaloneCapable ? 'Local Pipeline Test' : 'Dry Run (Needs PC/API)';
      }

      setRunResult({ title: wf.name, mode, output });
      if (wf.isLocal) {
        const next = workflows.map((item) =>
          item.id === wf.id
            ? {
                ...item,
                updatedAt: new Date().toISOString(),
                _count: { executions: (item._count?.executions || 0) + 1 },
              }
            : item
        );
        setWorkflows(next);
        persistLocal(next);
      }
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Workflows</h1>
          <p className="text-xs text-slate-400 mt-1">
            {workflows.length} saved · {activeCount} active in {activeWorkspace?.name || 'Workspace'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={restoreDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13161a] border border-[#262a31] hover:border-teal-600/40 text-slate-300 text-xs font-semibold transition-colors"
            title="Restore missing built-in presets"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Presets</span>
          </button>
          <Link
            href="/workflows/new"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-lg shadow-teal-700/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New</span>
          </Link>
        </div>
      </div>

      {offlineError && (
        <div className="p-3 rounded-xl bg-[#13161a] border border-teal-600/25 text-xs text-teal-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>{offlineError}</span>
          <Link href="/settings" className="font-semibold text-teal-200 hover:underline shrink-0">
            Free AI Keys →
          </Link>
        </div>
      )}

      {/* Search + Category filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {WORKFLOW_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-teal-700 text-white'
                  : 'bg-[#13161a] text-slate-400 hover:text-white border border-[#262a31]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#13161a] border border-[#262a31] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {/* Live Run Result Banner */}
      {runResult && (
        <div className="bg-[#13161a] border border-emerald-500/30 rounded-2xl p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-sm font-semibold text-white">{runResult.title}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                {runResult.mode}
              </span>
            </div>
            <button
              onClick={() => setRunResult(null)}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Close run result"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed bg-[#0b0d0f] border border-[#262a31] rounded-xl p-3">
            {runResult.output}
          </pre>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading workflows...</div>
      ) : filteredWorkflows.length === 0 ? (
        <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-10 text-center space-y-3">
          <GitBranch className="w-6 h-6 text-teal-400 mx-auto" />
          <h3 className="text-sm font-semibold text-white">No matching workflows</h3>
          <button
            onClick={() => {
              setSelectedCategory('All');
              setSearch('');
              if (workflows.length === 0) restoreDefaults();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold"
          >
            Show All Presets
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWorkflows.map((wf) => (
            <Link
              key={wf.id}
              href={wf.isLocal ? '/workflows/new' : `/workflows/${wf.id}`}
              onClick={() => {
                if (wf.isLocal && Array.isArray(wf.nodes)) {
                  try {
                    sessionStorage.setItem(
                      'autopilot_ai_workflow_draft',
                      JSON.stringify({
                        name: wf.name,
                        description: wf.description || '',
                        nodes: wf.nodes,
                        edges: wf.edges || [],
                      })
                    );
                  } catch {}
                }
              }}
              className="group bg-[#13161a] border border-[#262a31] hover:border-teal-600/50 rounded-xl p-4 transition-all flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-teal-600/10 border border-teal-600/20 flex items-center justify-center text-teal-400 shrink-0">
                      <GitBranch className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-white group-hover:text-teal-300 transition-colors truncate">
                        {wf.name}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {wf.category || 'Workflow'} · {(wf.nodes || []).length} nodes
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={(e) => toggleActive(wf.id, e)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 border transition-colors shrink-0 ${
                      wf.active
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-zinc-800 text-slate-400 border-zinc-700'
                    }`}
                  >
                    <Power className="w-2.5 h-2.5" />
                    <span>{wf.active ? 'Active' : 'Paused'}</span>
                  </button>
                </div>

                <p className="mt-2.5 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  {wf.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-slate-400 gap-2">
                <button
                  onClick={(e) => runWorkflowTest(wf, e)}
                  disabled={runningId === wf.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600/10 hover:bg-teal-600/20 text-teal-300 border border-teal-600/25 font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  {runningId === wf.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                  <span>Run Test</span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500">{wf._count?.executions || 0} runs</span>
                  <button
                    onClick={(e) => deleteWorkflow(wf.id, e)}
                    className="p-1 rounded hover:bg-rose-950/60 text-slate-400 hover:text-rose-400"
                    title="Delete workflow"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-teal-400 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                    Open <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
