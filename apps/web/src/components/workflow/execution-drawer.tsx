'use client';

import React, { useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Terminal,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertCircle,
  X,
  Play,
  RotateCcw,
} from 'lucide-react';

interface ExecutionDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  logs: Array<{ timestamp: string; level: string; message: string; nodeId?: string }>;
  selectedNodeOutput?: any;
  selectedNodeInput?: any;
  error?: string | null;
  status: 'IDLE' | 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED';
  durationMs?: number | null;
}

export function ExecutionDrawer({
  isOpen,
  onToggle,
  logs,
  selectedNodeOutput,
  selectedNodeInput,
  error,
  status,
  durationMs,
}: ExecutionDrawerProps) {
  const [activeTab, setActiveTab] = useState<'logs' | 'input' | 'output' | 'errors'>('logs');

  if (!isOpen) {
    return (
      <div className="absolute bottom-5 left-4 md:left-1/2 md:-translate-x-1/2 z-20">
        <button
          onClick={onToggle}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#13161a] hover:bg-[#262a31] border border-[#343a44] text-slate-200 hover:text-white text-xs font-semibold shadow-2xl transition-all"
        >
          <Terminal className="w-3.5 h-3.5 text-teal-400" />
          <span>Execution Panel</span>
          {status !== 'IDLE' && (
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] uppercase font-mono ${
                status === 'RUNNING'
                  ? 'bg-amber-500/20 text-amber-400 animate-pulse'
                  : status === 'SUCCESS'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : status === 'FAILED'
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'bg-zinc-700 text-slate-300'
              }`}
            >
              {status}
            </span>
          )}
          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute bottom-0 left-0 right-0 h-72 bg-[#0b0d0f] border-t border-[#262a31] flex flex-col z-30 shadow-2xl">
      {/* Header tabs bar */}
      <div className="h-11 border-b border-[#262a31] px-3 sm:px-4 flex items-center justify-between gap-2 bg-[#0d1322] select-none">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          <button
            onClick={() => setActiveTab('logs')}
            className={`whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'logs'
                ? 'bg-teal-700/20 text-teal-400 border border-teal-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Logs ({logs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('output')}
            className={`whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'output'
                ? 'bg-teal-700/20 text-teal-400 border border-teal-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            <span>Output</span>
          </button>

          <button
            onClick={() => setActiveTab('input')}
            className={`whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'input'
                ? 'bg-teal-700/20 text-teal-400 border border-teal-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>Input</span>
          </button>

          {error && (
            <button
              onClick={() => setActiveTab('errors')}
              className={`whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'errors'
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                  : 'text-rose-400 hover:text-rose-300'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Errors</span>
            </button>
          )}
        </div>

        {/* Execution status indicator & collapse */}
        <div className="flex items-center gap-3">
          {status !== 'IDLE' && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                  status === 'RUNNING'
                    ? 'bg-amber-500/20 text-amber-400 animate-pulse'
                    : status === 'SUCCESS'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : status === 'FAILED'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-zinc-700 text-slate-300'
                }`}
              >
                {status}
              </span>
              {durationMs && (
                <span className="text-slate-400 text-[10px]">{durationMs}ms</span>
              )}
            </div>
          )}

          <button
            onClick={onToggle}
            className="p-1 rounded hover:bg-zinc-800 text-slate-400 hover:text-white"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content drawer body */}
      <div className="flex-1 overflow-y-auto p-4 font-mono text-xs text-slate-300">
        {activeTab === 'logs' && (
          <div className="space-y-1.5">
            {logs.length === 0 ? (
              <p className="text-slate-500 italic">No execution logs yet. Click 'Test Workflow' to start a run.</p>
            ) : (
              logs.map((l, i) => (
                <div key={i} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="text-slate-400 text-[10px] shrink-0">
                    {new Date(l.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={`text-[10px] uppercase px-1 rounded shrink-0 ${
                      l.level === 'error'
                        ? 'bg-rose-500/20 text-rose-400'
                        : l.level === 'warn'
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'text-teal-400'
                    }`}
                  >
                    [{l.level}]
                  </span>
                  <span className={l.level === 'error' ? 'text-rose-300' : 'text-slate-200'}>
                    {l.message}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'output' && (
          <pre className="bg-[#13161a] p-3 rounded-lg border border-[#262a31] text-emerald-400 overflow-x-auto">
            {selectedNodeOutput
              ? JSON.stringify(selectedNodeOutput, null, 2)
              : 'Select a completed node on canvas to view its output JSON.'}
          </pre>
        )}

        {activeTab === 'input' && (
          <pre className="bg-[#13161a] p-3 rounded-lg border border-[#262a31] text-teal-300 overflow-x-auto">
            {selectedNodeInput
              ? JSON.stringify(selectedNodeInput, null, 2)
              : 'No input payload recorded for current selection.'}
          </pre>
        )}

        {activeTab === 'errors' && (
          <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-300">
            <p className="font-semibold text-xs mb-1">Execution Failure</p>
            <p className="text-[11px] font-mono">{error || 'Unknown error occurred.'}</p>
          </div>
        )}
      </div>
    </div>
  );
}
