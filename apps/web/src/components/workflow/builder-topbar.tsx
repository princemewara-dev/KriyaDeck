'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  Save,
  Play,
  Check,
  Power,
  Download,
  Share2,
  Sparkles,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useWorkflowStore } from '@/stores/workflow-store';

interface BuilderTopbarProps {
  onSave: () => Promise<void>;
  onTest: () => Promise<void>;
  onTogglePalette?: () => void;
  paletteOpen?: boolean;
}

export function BuilderTopbar({
  onSave,
  onTest,
  onTogglePalette,
  paletteOpen,
}: BuilderTopbarProps) {
  const { name, active, setWorkflowMeta, isDirty, isSaving } = useWorkflowStore();
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(name);

  const handleSaveName = () => {
    if (tempName.trim()) {
      setWorkflowMeta({ name: tempName.trim() });
    }
    setIsEditingName(false);
  };

  return (
    <div className="pt-[env(safe-area-inset-top,0px)] border-b border-[#262a31] bg-[#0b0d0f] select-none shrink-0 z-30">
      <div className="h-14 px-3 sm:px-4 flex items-center justify-between gap-2">
        {/* Left controls */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href="/workflows"
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-slate-400 hover:text-white transition-colors shrink-0"
            title="Back to workflows"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>

          {isEditingName ? (
            <input
              type="text"
              autoFocus
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onBlur={handleSaveName}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
              className="bg-[#13161a] border border-teal-600 rounded px-2 py-1 text-xs sm:text-sm font-semibold text-white focus:outline-none max-w-[140px] sm:max-w-xs"
            />
          ) : (
            <div
              onClick={() => {
                setTempName(name);
                setIsEditingName(true);
              }}
              className="flex items-center gap-1.5 cursor-pointer group truncate"
            >
              <h2 className="text-xs sm:text-sm font-semibold text-white group-hover:text-teal-300 transition-colors truncate">
                {name}
              </h2>
              {isDirty && (
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unsaved changes" />
              )}
            </div>
          )}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Mobile Add Node Trigger */}
          {onTogglePalette && (
            <button
              onClick={onTogglePalette}
              className={`md:hidden p-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-all ${
                paletteOpen
                  ? 'bg-teal-700 text-white border-teal-600'
                  : 'bg-zinc-800/80 text-teal-400 border-teal-600/30'
              }`}
              title="Add Nodes"
            >
              <Plus className="w-4 h-4" />
              <span className="text-[11px]">Add</span>
            </button>
          )}

          {/* Active toggle */}
          <button
            onClick={() => setWorkflowMeta({ active: !active })}
            className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              active
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-zinc-800/40 border-zinc-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Power className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">{active ? 'Active' : 'Inactive'}</span>
          </button>

          {/* Export JSON (Hidden on very small screens) */}
          <button
            onClick={() => {
              const { name, description, nodes, edges } = useWorkflowStore.getState();
              const exportData = {
                autopilotVersion: '1.0.0',
                exportedAt: new Date().toISOString(),
                name,
                description,
                nodes,
                edges,
              };
              const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.autopilot.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="hidden sm:flex p-1.5 rounded-lg hover:bg-zinc-800 text-slate-400 hover:text-white transition-colors border border-transparent hover:border-zinc-700"
            title="Export Workflow JSON"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Test Workflow button */}
          <button
            onClick={onTest}
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-slate-200 transition-all shadow-sm active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-slate-300" />
            <span className="hidden sm:inline">Test Workflow</span>
            <span className="sm:hidden">Test</span>
          </button>

          {/* Save button */}
          <button
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-md shadow-teal-700/20 transition-all disabled:opacity-50 active:scale-95"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving' : 'Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
