'use client';

import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  Zap,
  Bot,
  GitFork,
  Database,
  Mail,
  Calendar,
  Globe,
  Trash2,
  Copy,
  Clock,
  Code,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { WorkflowNodeData, NodeCategory } from '@autopilot/shared';
import { useWorkflowStore } from '@/stores/workflow-store';

const categoryColors: Record<NodeCategory, { border: string; bg: string; text: string; iconBg: string }> = {
  trigger: {
    border: 'border-amber-500/40 hover:border-amber-500',
    bg: 'bg-[#15130b]',
    text: 'text-amber-400',
    iconBg: 'bg-amber-500/20 text-amber-300',
  },
  ai: {
    border: 'border-emerald-600/40 hover:border-emerald-600',
    bg: 'bg-[#140f1f]',
    text: 'text-emerald-400',
    iconBg: 'bg-emerald-600/20 text-emerald-300',
  },
  logic: {
    border: 'border-blue-500/40 hover:border-blue-500',
    bg: 'bg-[#0e1626]',
    text: 'text-blue-400',
    iconBg: 'bg-blue-500/20 text-blue-300',
  },
  data: {
    border: 'border-emerald-500/40 hover:border-emerald-500',
    bg: 'bg-[#0c1815]',
    text: 'text-emerald-400',
    iconBg: 'bg-emerald-500/20 text-emerald-300',
  },
  communication: {
    border: 'border-teal-600/40 hover:border-teal-600',
    bg: 'bg-[#101426]',
    text: 'text-teal-400',
    iconBg: 'bg-teal-600/20 text-teal-300',
  },
  productivity: {
    border: 'border-cyan-500/40 hover:border-cyan-500',
    bg: 'bg-[#0c181c]',
    text: 'text-cyan-400',
    iconBg: 'bg-cyan-500/20 text-cyan-300',
  },
  developer: {
    border: 'border-slate-500/40 hover:border-slate-400',
    bg: 'bg-[#111827]',
    text: 'text-slate-300',
    iconBg: 'bg-zinc-700 text-slate-200',
  },
  browser: {
    border: 'border-rose-500/40 hover:border-rose-500',
    bg: 'bg-[#1a0e14]',
    text: 'text-rose-400',
    iconBg: 'bg-rose-500/20 text-rose-300',
  },
};

function getNodeIcon(category: NodeCategory, type: string) {
  if (category === 'trigger') return Zap;
  if (category === 'ai') return Bot;
  if (category === 'logic') return GitFork;
  if (category === 'data') return Database;
  if (category === 'browser') return Globe;
  if (type.includes('email') || type.includes('mail')) return Mail;
  if (type.includes('calendar')) return Calendar;
  if (type.includes('code')) return Code;
  return Zap;
}

export const CustomWorkflowNode = memo(({ id, data, selected }: NodeProps<any>) => {
  const storeSelected = useWorkflowStore((state) => state.selectedNodeId === id);
  const isSelected = Boolean(selected || storeSelected);
  const selectNode = useWorkflowStore((state) => state.selectNode);
  const deleteNode = useWorkflowStore((state) => state.deleteNode);
  const duplicateNode = useWorkflowStore((state) => state.duplicateNode);

  const colors = categoryColors[data.category as NodeCategory] || categoryColors.developer;
  const Icon = getNodeIcon(data.category as NodeCategory, data.type);

  const handleBranch = (e: React.MouseEvent) => {
    e.stopPropagation();
    const currentNode = useWorkflowStore.getState().nodes.find((n) => n.id === id);
    if (!currentNode) return;
    const existingEdges = useWorkflowStore.getState().edges.filter((edge) => edge.source === id);
    const branchCount = existingEdges.length;

    const newId = `action_${Math.random().toString(36).substring(2, 7)}`;
    const verticalOffset =
      branchCount === 0
        ? 0
        : branchCount % 2 === 1
        ? Math.ceil(branchCount / 2) * 130
        : -Math.ceil(branchCount / 2) * 130;

    const newNode = {
      id: newId,
      type: 'custom',
      position: {
        x: currentNode.position.x + 320,
        y: currentNode.position.y + verticalOffset,
      },
      data: {
        id: newId,
        type: 'ai.agent',
        name: `Branched Action ${branchCount + 1}`,
        description: `Connected to ${currentNode.data.name}`,
        category: 'ai',
        parameters: {},
      },
    };

    useWorkflowStore.getState().addNode(newNode as any);
    useWorkflowStore.getState().onConnect({
      source: id,
      target: newId,
      sourceHandle:
        data.type === 'logic.if'
          ? branchCount === 0
            ? 'true'
            : 'false'
          : null,
      targetHandle: null,
    });
  };

  return (
    <div
      onClick={() => selectNode(id)}
      className={`relative group rounded-xl border-2 transition-all duration-200 shadow-xl min-w-[240px] max-w-[280px] p-3.5 select-none ${
        colors.bg
      } ${isSelected ? 'ring-2 ring-teal-600 border-teal-400 shadow-teal-600/20' : colors.border}`}
    >
      {/* Target input handle - accepts multiple incoming connections */}
      {data.category !== 'trigger' && (
        <Handle
          type="target"
          position={Position.Left}
          isConnectable={true}
          className="!w-3.5 !h-3.5 !bg-slate-300 hover:!bg-teal-400 !border-2 !border-[#0b0d0f] hover:scale-125 transition-all cursor-crosshair z-30 shadow-md"
          title="Connect incoming node"
        />
      )}

      {/* Node Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-inner ${colors.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-white truncate tracking-tight">
              {data.name}
            </h4>
            <span className={`text-[10px] font-mono uppercase tracking-wider block ${colors.text}`}>
              {data.category}
            </span>
          </div>
        </div>

        {/* Quick action controls on hover & status */}
        <div className="flex items-center gap-1.5">
          {data.executionStatus && (
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                data.executionStatus === 'RUNNING'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
                  : data.executionStatus === 'SUCCESS'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : data.executionStatus === 'FAILED'
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  : 'bg-zinc-700 text-slate-300'
              }`}
            >
              {data.executionStatus}
            </span>
          )}

          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
            <button
              onClick={handleBranch}
              title="Add connected branch node"
              className="p-1 rounded hover:bg-teal-950/80 text-teal-400 hover:text-teal-200 transition-colors"
            >
              <GitFork className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                duplicateNode(id);
              }}
              title="Duplicate node"
              className="p-1 rounded hover:bg-zinc-800 text-slate-400 hover:text-slate-200"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(id);
              }}
              title="Delete node"
              className="p-1 rounded hover:bg-rose-950/60 text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Node Description / Parameters preview */}
      {data.description && (
        <p className="mt-2 text-[11px] text-slate-400 line-clamp-2 leading-snug">
          {data.description}
        </p>
      )}

      {/* Status pills footer */}
      <div className="mt-3 pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
        <span className="truncate max-w-[120px]">{data.type}</span>
        {data.retryOnFailure && (
          <span className="flex items-center gap-0.5 text-amber-400">
            <Clock className="w-2.5 h-2.5" /> Retries: {data.maxRetries}
          </span>
        )}
      </div>

      {/* Output Handles - Supports 1-to-many connections */}
      {data.type === 'logic.if' ? (
        <>
          <div className="absolute -right-3 top-5 flex items-center gap-1 z-30">
            <span className="text-[8px] font-bold font-mono text-emerald-400 bg-[#0b0d0f] px-1 py-0.5 rounded border border-emerald-500/40">
              TRUE
            </span>
            <Handle
              type="source"
              id="true"
              position={Position.Right}
              isConnectable={true}
              className="!relative !transform-none !w-3.5 !h-3.5 !bg-emerald-500 hover:!bg-emerald-400 !border-2 !border-[#0b0d0f] hover:scale-125 transition-transform cursor-crosshair shadow-md shadow-emerald-500/50"
              title="True branch (drag to connect)"
            />
          </div>
          <div className="absolute -right-3 bottom-5 flex items-center gap-1 z-30">
            <span className="text-[8px] font-bold font-mono text-rose-400 bg-[#0b0d0f] px-1 py-0.5 rounded border border-rose-500/40">
              FALSE
            </span>
            <Handle
              type="source"
              id="false"
              position={Position.Right}
              isConnectable={true}
              className="!relative !transform-none !w-3.5 !h-3.5 !bg-rose-500 hover:!bg-rose-400 !border-2 !border-[#0b0d0f] hover:scale-125 transition-transform cursor-crosshair shadow-md shadow-rose-500/50"
              title="False branch (drag to connect)"
            />
          </div>
        </>
      ) : (
        <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 flex items-center z-30">
          <Handle
            type="source"
            position={Position.Right}
            isConnectable={true}
            className="!relative !transform-none !w-4 !h-4 !bg-teal-600 hover:!bg-teal-400 !border-2 !border-[#0b0d0f] hover:scale-125 transition-all cursor-crosshair shadow-lg shadow-teal-600/40"
            title="Drag to connect to multiple nodes"
          />
          <button
            onClick={handleBranch}
            title="Quick Branch: Connect to new node"
            className="opacity-0 group-hover:opacity-100 hover:scale-110 ml-1.5 w-5 h-5 rounded-full bg-teal-700 hover:bg-teal-600 text-white flex items-center justify-center text-xs shadow-lg shadow-teal-700/50 transition-all"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
});

CustomWorkflowNode.displayName = 'CustomWorkflowNode';
