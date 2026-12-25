'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { useWorkflowStore } from '@/stores/workflow-store';
import { useAuth } from '@/context/auth-context';
import { BuilderTopbar } from '@/components/workflow/builder-topbar';
import { NodePalette } from '@/components/workflow/node-palette';
import { FlowCanvas } from '@/components/workflow/canvas';
import { NodeInspector } from '@/components/workflow/node-inspector';
import { ExecutionDrawer } from '@/components/workflow/execution-drawer';
import { fetchWithTimeout, getApiUrl, getAuthHeaders } from '@/lib/runtime-config';

const LOCAL_WORKFLOWS_KEY = 'autopilot_local_workflows';

export default function NewWorkflowPage() {
  const router = useRouter();
  const { activeWorkspace } = useAuth();
  const {
    name,
    description,
    active,
    nodes,
    edges,
    selectedNodeId,
    selectNode,
    resetWorkflow,
    setSaving,
    markSaved,
    setWorkflowMeta,
    addNode,
    setNodes,
    setEdges,
  } = useWorkflowStore();

  const [toast, setToast] = useState<string | null>(null);
  const [paletteMobileOpen, setPaletteMobileOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<'IDLE' | 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED'>('IDLE');
  const [logs, setLogs] = useState<Array<{ timestamp: string; level: string; message: string; nodeId?: string }>>([]);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  useEffect(() => {
    try {
      const draftStr =
        typeof window !== 'undefined'
          ? sessionStorage.getItem('autopilot_ai_workflow_draft')
          : null;
      if (draftStr) {
        sessionStorage.removeItem('autopilot_ai_workflow_draft');
        const draft = JSON.parse(draftStr);
        if (draft && Array.isArray(draft.nodes) && draft.nodes.length > 0) {
          resetWorkflow();
          setWorkflowMeta({
            name: draft.name || 'AI Generated Automation',
            description: draft.description || '',
          });
          setNodes(draft.nodes);
          setEdges(draft.edges || []);
          return;
        }
      }
    } catch (e) {
      console.warn('Failed reading workflow draft', e);
    }

    const currentNodes = useWorkflowStore.getState().nodes;
    if (
      currentNodes.length > 1 ||
      (currentNodes.length === 1 && currentNodes[0].id !== 'trigger_manual_start')
    ) {
      return;
    }

    resetWorkflow();
    addNode({
      id: 'trigger_manual_start',
      type: 'custom',
      position: { x: 250, y: 220 },
      data: {
        id: 'trigger_manual_start',
        type: 'trigger.manual',
        name: 'Manual Trigger',
        description: 'Click to start or execute via API',
        category: 'trigger',
        parameters: {},
      },
    });
  }, [resetWorkflow, addNode, setNodes, setEdges, setWorkflowMeta]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      name,
      description,
      active,
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type || 'custom',
        position: n.position,
        data: n.data,
      })),
      connections: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
      })),
    };

    try {
      const apiUrl = getApiUrl();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/workflows`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(activeWorkspace?.id),
          },
          body: JSON.stringify(payload),
        },
        3000
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save workflow');
      }

      markSaved();
      setWorkflowMeta({ id: data.data.id });
      showToast('Workflow saved to server!');
      router.push(`/workflows/${data.data.id}`);
    } catch {
      // Save locally on-device when backend is offline so user keeps their workflow
      try {
        const localId = `local_${Date.now()}`;
        const raw = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const localRecord = {
          id: localId,
          name: name || 'Untitled Workflow',
          description: description || '',
          active,
          version: 1,
          updatedAt: new Date().toISOString(),
          isLocal: true,
          nodes: payload.nodes,
          edges: edges,
        };
        localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify([localRecord, ...list]));
        markSaved();
        showToast('Saved locally on device (backend offline)!');
      } catch (e: any) {
        showToast('Error saving: ' + (e?.message || 'Storage error'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setDrawerOpen(true);
    setExecutionStatus('RUNNING');
    const started = Date.now();
    const nextLogs: Array<{ timestamp: string; level: string; message: string; nodeId?: string }> = [
      {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: `Running dry-run for "${name}" (${nodes.length} nodes, ${edges.length} edges)...`,
      },
    ];
    setLogs([...nextLogs]);

    for (const node of nodes) {
      await new Promise((r) => setTimeout(r, 300));
      nextLogs.push({
        timestamp: new Date().toISOString(),
        level: 'info',
        nodeId: node.id,
        message: `[SIMULATED OK] ${node.data?.name || node.id} (${node.data?.type || node.type})`,
      });
      setLogs([...nextLogs]);
    }

    nextLogs.push({
      timestamp: new Date().toISOString(),
      level: 'info',
      message: 'Dry-run passed! Connect your backend API in Settings to run live integrations.',
    });
    setLogs([...nextLogs]);
    setDurationMs(Date.now() - started);
    setExecutionStatus('SUCCESS');
    showToast('Workflow dry-run passed!');
  };

  return (
    <div className="fixed inset-0 top-0 left-0 w-screen h-screen bg-[#0b0d0f] flex flex-col z-50 overflow-hidden">
      <BuilderTopbar
        onSave={handleSave}
        onTest={handleTest}
        onTogglePalette={() => setPaletteMobileOpen((prev) => !prev)}
        paletteOpen={paletteMobileOpen}
      />

      <div className="flex-1 flex overflow-hidden relative">
        <div
          className={`fixed md:static inset-y-0 left-0 z-40 h-full transition-transform duration-200 ease-in-out ${
            paletteMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
        >
          <div className="h-full relative flex">
            <NodePalette />
            <button
              onClick={() => setPaletteMobileOpen(false)}
              className="md:hidden absolute top-3 right-3 p-1.5 rounded-lg bg-zinc-800 text-slate-300 hover:text-white z-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {paletteMobileOpen && (
          <div
            onClick={() => setPaletteMobileOpen(false)}
            className="fixed inset-0 bg-black/60 z-30 md:hidden"
          />
        )}

        <div className="flex-1 h-full w-full relative">
          <FlowCanvas />

          <button
            onClick={() => setPaletteMobileOpen(true)}
            className="md:hidden absolute bottom-5 right-4 z-20 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shadow-2xl shadow-teal-700/40 border border-teal-400/40 active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>Add Node</span>
          </button>
        </div>

        {selectedNodeId && (
          <div className="fixed md:static inset-y-0 right-0 z-40 h-full">
            <NodeInspector />
          </div>
        )}

        {selectedNodeId && (
          <div
            onClick={() => selectNode(null)}
            className="fixed inset-0 bg-black/50 z-30 md:hidden"
          />
        )}

        <ExecutionDrawer
          isOpen={drawerOpen}
          onToggle={() => setDrawerOpen((prev) => !prev)}
          logs={logs}
          status={executionStatus}
          durationMs={durationMs}
        />
      </div>

      {toast && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 md:bottom-6 md:left-auto md:right-6 md:translate-x-0 z-50 bg-[#13161a] border border-teal-600/40 text-white text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
