'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Mail,
  Globe,
  Search,
  ArrowRight,
  FolderSync,
  ShieldCheck,
  Layers,
  Briefcase,
  Smartphone,
  Wallet,
  BookOpen,
  Code2,
  CheckCircle2,
} from 'lucide-react';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';
import { useAuth } from '@/context/auth-context';
import {
  WORKFLOW_CATEGORIES,
  WORKFLOW_PRESETS,
  type PresetCategory,
  type WorkflowPreset,
} from '@/lib/workflow-presets';

const CATEGORY_STYLE: Record<PresetCategory, { icon: any; bg: string; color: string }> = {
  'Phone Alerts': { icon: Smartphone, bg: 'bg-teal-500/10 border-teal-500/20', color: 'text-teal-400' },
  'Social & Creator': { icon: Briefcase, bg: 'bg-sky-500/10 border-sky-500/20', color: 'text-sky-400' },
  'Study & Career': { icon: BookOpen, bg: 'bg-amber-500/10 border-amber-500/20', color: 'text-amber-400' },
  Productivity: { icon: Mail, bg: 'bg-emerald-500/10 border-emerald-500/20', color: 'text-emerald-400' },
  Finance: { icon: Wallet, bg: 'bg-lime-500/10 border-lime-500/20', color: 'text-lime-400' },
  'Dev & Ops': { icon: Code2, bg: 'bg-cyan-500/10 border-cyan-500/20', color: 'text-cyan-400' },
  Security: { icon: ShieldCheck, bg: 'bg-rose-500/10 border-rose-500/20', color: 'text-rose-400' },
};

function TemplatesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeWorkspace } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | PresetCategory>('All');
  const [search, setSearch] = useState('');
  const [cloningId, setCloningId] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams?.get('q');
    if (q) setSearch(q);
  }, [searchParams]);

  const filteredTemplates = WORKFLOW_PRESETS.filter((t) => {
    const matchesCat = selectedCategory === 'All' || t.category === selectedCategory;
    const q = search.toLowerCase();
    const matchesSearch =
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.highlight.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const handleUseTemplate = async (template: WorkflowPreset) => {
    try {
      setCloningId(template.id);
      const apiUrl = getApiUrl();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/workflows`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders(activeWorkspace?.id) },
          body: JSON.stringify({
            name: template.workflowData.name,
            description: template.workflowData.description,
            nodes: template.workflowData.nodes,
            connections: template.workflowData.connections,
          }),
        },
        1500
      ).catch(() => null);

      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (data && data.success && data.data?.id) {
          router.push(`/workflows/${data.data.id}`);
          return;
        }
      }

      const formattedEdges = (template.workflowData.connections || []).map((conn) => ({
        id: conn.id || `conn_${conn.source}_${conn.target}`,
        source: conn.source,
        target: conn.target,
        animated: true,
        style: { stroke: '#0d9488', strokeWidth: 2 },
      }));

      try {
        sessionStorage.setItem(
          'autopilot_ai_workflow_draft',
          JSON.stringify({
            name: template.workflowData.name,
            description: template.workflowData.description,
            nodes: template.workflowData.nodes,
            edges: formattedEdges,
          })
        );
      } catch {}

      router.push('/workflows/new');
    } catch {
      router.push('/workflows/new');
    } finally {
      setCloningId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-950/70 via-emerald-950/40 to-zinc-900 border border-teal-600/20 p-5 sm:p-8">
        <div className="relative z-10 max-w-2xl space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-600/10 border border-teal-600/20 text-xs font-semibold text-teal-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{WORKFLOW_PRESETS.length} Ready-to-Use Workflows</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Practical Automation Templates
          </h1>
          <p className="text-sm text-slate-300">
            Phone alert digests, college/job trackers, UPI summaries, Instagram/LinkedIn drafts (approval-safe),
            and dev monitors — all editable in one tap.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1">
          {WORKFLOW_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-teal-700 text-white shadow'
                  : 'bg-[#13161a] text-slate-400 hover:text-white border border-[#262a31]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTemplates.map((tpl) => {
          const style = CATEGORY_STYLE[tpl.category];
          const IconComponent = style?.icon || FolderSync;
          const isCloning = cloningId === tpl.id;

          return (
            <div
              key={tpl.id}
              className="bg-[#13161a] border border-[#262a31] hover:border-teal-600/40 rounded-2xl p-5 transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${style.bg} ${style.color}`}>
                    <IconComponent className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {tpl.standaloneCapable && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" /> Phone Ready
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-600/10 text-teal-400 border border-teal-600/20">
                      {tpl.highlight}
                    </span>
                  </div>
                </div>

                <h3 className="text-base font-bold text-white group-hover:text-teal-300 transition-colors">
                  {tpl.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{tpl.description}</p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#262a31] flex items-center justify-between">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{tpl.workflowData.nodes.length} nodes · {tpl.category}</span>
                </div>

                <button
                  disabled={isCloning}
                  onClick={() => handleUseTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <span>{isCloning ? 'Opening...' : 'Use Template'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading templates...</div>}>
      <TemplatesContent />
    </Suspense>
  );
}
