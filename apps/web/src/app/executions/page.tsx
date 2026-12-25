'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';
import { useAuth } from '@/context/auth-context';

interface ExecutionItem {
  id: string;
  workflowId: string;
  workflow: {
    name: string;
  };
  status: string;
  triggerType: string;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  error?: string;
  _count?: {
    nodeExecutions: number;
    logs: number;
  };
}

interface ApprovalItem {
  id: string;
  executionId: string;
  nodeId: string;
  actionType: string;
  description: string;
  details: any;
  status: string;
  createdAt: string;
  execution?: {
    workflow?: {
      id: string;
      name: string;
    };
  };
}

export default function ExecutionsPage() {
  const { activeWorkspace } = useAuth();
  const [executions, setExecutions] = useState<ExecutionItem[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const fetchData = async () => {
    const apiUrl = getApiUrl();
    try {
      const headers = getAuthHeaders(activeWorkspace?.id);
      const [execRes, appRes] = await Promise.all([
        fetchWithTimeout(`${apiUrl}/api/v1/executions`, { headers }, 2500),
        fetchWithTimeout(`${apiUrl}/api/v1/approvals?status=PENDING`, { headers }, 2500),
      ]);

      const execData = await execRes.json();
      if (execData.success) {
        setExecutions(execData.data || []);
      }

      const appData = await appRes.json();
      if (appData.success) {
        setApprovals(appData.data || []);
      }
      setOfflineError(null);
      return true;
    } catch {
      setOfflineError(`Backend API (${apiUrl}) is offline. Execution history and approvals require a running server.`);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (approvalId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      setActionInProgress(approvalId);
      const apiUrl = getApiUrl();
      await fetchWithTimeout(
        `${apiUrl}/api/v1/approvals/${approvalId}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders(activeWorkspace?.id) },
          body: JSON.stringify({ decision }),
        },
        3000
      );
      await fetchData();
    } catch {
      setOfflineError('Could not submit decision — backend server is unreachable.');
    } finally {
      setActionInProgress(null);
    }
  };

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      const ok = await fetchData();
      if (!active) return;
      timer = setTimeout(loop, ok ? 4000 : 12000);
    };
    loop();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeWorkspace?.id]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Executions & Approvals</h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time pipeline run history, human-in-the-loop approvals, and worker logs
          </p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchData();
          }}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-slate-300 text-xs font-semibold border border-zinc-700 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {offlineError && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>{offlineError}</span>
          <Link href="/settings" className="font-semibold text-amber-200 hover:underline shrink-0">
            Configure API URL →
          </Link>
        </div>
      )}

      {/* Human Approval Requests Section */}
      {approvals.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <h2 className="text-xs sm:text-sm font-semibold text-amber-300 uppercase tracking-wider">
              Pending Human Approvals ({approvals.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {approvals.map((app) => (
              <div
                key={app.id}
                className="bg-[#131b2e] border border-amber-500/30 rounded-xl p-4 shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {app.actionType}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(app.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">
                    {app.execution?.workflow?.name || 'Workflow'}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">{app.description}</p>
                  {app.details?.parameters && (
                    <div className="mt-2.5 p-2 rounded bg-[#0b0d0f] border border-[#262a31] font-mono text-[10px] text-slate-400 max-h-24 overflow-y-auto">
                      {JSON.stringify(app.details.parameters, null, 2)}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#262a31] flex flex-wrap items-center justify-end gap-2">
                  <button
                    disabled={actionInProgress === app.id}
                    onClick={() => handleDecision(app.id, 'REJECTED')}
                    className="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-all disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    disabled={actionInProgress === app.id}
                    onClick={() => handleDecision(app.id, 'APPROVED')}
                    className="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all shadow-md disabled:opacity-50"
                  >
                    {actionInProgress === app.id ? 'Processing...' : 'Approve'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Executions List */}
      {loading && executions.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading executions...</div>
      ) : executions.length === 0 ? (
        <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center mx-auto mb-3 text-emerald-400">
            <PlayCircle className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">No executions yet</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Executions will appear here when workflows are triggered manually or via webhook/cron.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card View (visible on screen < 640px) */}
          <div className="space-y-3 sm:hidden">
            {executions.map((exec) => (
              <div
                key={exec.id}
                className="bg-[#13161a] border border-[#262a31] rounded-xl p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      exec.status === 'SUCCESS'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : exec.status === 'FAILED'
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : exec.status === 'RUNNING'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse'
                        : 'bg-zinc-800 text-slate-400'
                    }`}
                  >
                    {exec.status === 'SUCCESS' && <CheckCircle2 className="w-3 h-3" />}
                    {exec.status === 'FAILED' && <AlertCircle className="w-3 h-3" />}
                    <span>{exec.status}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {exec.durationMs ? `${exec.durationMs}ms` : '—'}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-white">{exec.workflow?.name || 'Workflow'}</h4>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                    <span className="font-mono">{exec.triggerType}</span>
                    <span>·</span>
                    <span>{new Date(exec.startedAt).toLocaleTimeString()}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#262a31] flex items-center justify-end">
                  <Link
                    href={`/workflows/${exec.workflowId}`}
                    className="inline-flex items-center gap-1 text-xs text-teal-400 font-semibold"
                  >
                    <span>Inspect Canvas</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (visible on screen >= 640px) */}
          <div className="hidden sm:block bg-[#13161a] border border-[#262a31] rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-[#0d1322] border-b border-[#262a31] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Workflow</th>
                    <th className="px-6 py-3.5">Trigger</th>
                    <th className="px-6 py-3.5">Duration</th>
                    <th className="px-6 py-3.5">Started At</th>
                    <th className="px-6 py-3.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262a31]">
                  {executions.map((exec) => (
                    <tr key={exec.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            exec.status === 'SUCCESS'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : exec.status === 'FAILED'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : exec.status === 'RUNNING'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse'
                              : 'bg-zinc-800 text-slate-400'
                          }`}
                        >
                          {exec.status === 'SUCCESS' && <CheckCircle2 className="w-3 h-3" />}
                          {exec.status === 'FAILED' && <AlertCircle className="w-3 h-3" />}
                          <span>{exec.status}</span>
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-medium text-white">
                        {exec.workflow?.name || 'Workflow'}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-400">
                        {exec.triggerType}
                      </td>
                      <td className="px-6 py-3.5 text-slate-400 font-mono">
                        {exec.durationMs ? `${exec.durationMs}ms` : '—'}
                      </td>
                      <td className="px-6 py-3.5 text-slate-400 text-[11px]">
                        {new Date(exec.startedAt).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          href={`/workflows/${exec.workflowId}`}
                          className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-semibold"
                        >
                          <span>Canvas</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
