'use client';

import React, { useState } from 'react';
import {
  Zap,
  Bot,
  GitFork,
  Database,
  Mail,
  Calendar,
  Globe,
  Code,
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  Server,
  Layers,
} from 'lucide-react';
import { NodeCategory } from '@autopilot/shared';
import { useWorkflowStore } from '@/stores/workflow-store';

interface PaletteNodeItem {
  type: string;
  name: string;
  description: string;
  category: NodeCategory;
  icon?: string;
  defaultParams?: Record<string, any>;
}

const AVAILABLE_NODES: PaletteNodeItem[] = [
  // Triggers
  {
    type: 'trigger.manual',
    name: 'Manual Trigger',
    description: 'Start workflow manually from dashboard or API',
    category: 'trigger',
  },
  {
    type: 'trigger.webhook',
    name: 'Webhook Trigger',
    description: 'Trigger workflow when an HTTP request is received',
    category: 'trigger',
  },
  {
    type: 'trigger.schedule',
    name: 'Schedule Trigger',
    description: 'Run on a recurring cron schedule or interval',
    category: 'trigger',
  },
  {
    type: 'trigger.email',
    name: 'Gmail Trigger',
    description: 'Poll for new matching incoming customer emails',
    category: 'trigger',
  },

  // AI
  {
    type: 'ai.agent',
    name: 'AI Agent',
    description: 'Autonomous multi-step planner with dynamic tool execution',
    category: 'ai',
  },
  {
    type: 'ai.llm',
    name: 'LLM Generator',
    description: 'Generate text or answers using OpenAI, Anthropic, or Ollama',
    category: 'ai',
  },
  {
    type: 'ai.extract',
    name: 'Extract Structured Data',
    description: 'Parse unstructured text into clean JSON schema',
    category: 'ai',
  },
  {
    type: 'ai.router',
    name: 'AI Semantic Router',
    description: 'Direct execution flow based on AI classification',
    category: 'ai',
  },

  // Logic
  {
    type: 'logic.if',
    name: 'IF / Else',
    description: 'Branch execution based on condition expressions',
    category: 'logic',
  },
  {
    type: 'logic.approval',
    name: 'Human Approval',
    description: 'Pause execution until human reviews and approves action',
    category: 'logic',
  },
  {
    type: 'logic.loop',
    name: 'For Each Loop',
    description: 'Iterate over items in an array sequentially or parallel',
    category: 'logic',
  },
  {
    type: 'logic.code',
    name: 'Code Sandbox',
    description: 'Execute custom JavaScript or TypeScript logic safely',
    category: 'logic',
  },
  {
    type: 'logic.set',
    name: 'Set Variables',
    description: 'Define and manipulate workflow variables',
    category: 'logic',
  },

  // Data
  {
    type: 'data.fs',
    name: 'Sandboxed Filesystem',
    description: 'Read, write, list and manage files in secure workspace sandbox',
    category: 'data',
  },
  {
    type: 'data.postgres',
    name: 'PostgreSQL',
    description: 'Query, insert, or update rows in PostgreSQL',
    category: 'data',
  },
  {
    type: 'data.http',
    name: 'HTTP Request',
    description: 'Send custom REST, GET, POST, PUT, or DELETE request',
    category: 'data',
  },
  {
    type: 'data.redis',
    name: 'Redis',
    description: 'Get, set, and manage keys in Redis cache',
    category: 'data',
  },

  // Communication
  {
    type: 'comm.slack',
    name: 'Slack Message',
    description: 'Send message to Slack channel or user',
    category: 'communication',
  },
  {
    type: 'comm.gmail',
    name: 'Gmail Draft / Send',
    description: 'Create draft or send an email via Gmail API',
    category: 'communication',
  },
  {
    type: 'comm.discord',
    name: 'Discord Notification',
    description: 'Send formatted embed webhook to Discord channel',
    category: 'communication',
  },

  // Browser
  {
    type: 'browser.navigate',
    name: 'Browser Navigator',
    description: 'Headless Playwright browser navigate and screenshot',
    category: 'browser',
  },
  {
    type: 'browser.extract',
    name: 'Web Scraper',
    description: 'Extract data from web elements using CSS selectors',
    category: 'browser',
  },
];

export function NodePalette() {
  const [search, setSearch] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    trigger: true,
    ai: true,
    logic: true,
    data: true,
    communication: true,
    browser: true,
  });

  const { addNode } = useWorkflowStore();

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const filteredNodes = AVAILABLE_NODES.filter(
    (n) =>
      n.name.toLowerCase().includes(search.toLowerCase()) ||
      n.description.toLowerCase().includes(search.toLowerCase()) ||
      n.category.toLowerCase().includes(search.toLowerCase())
  );

  const categories = Array.from(new Set(filteredNodes.map((n) => n.category)));

  const handleAddNode = (template: PaletteNodeItem) => {
    const newId = `${template.type.replace('.', '_')}_${Math.random().toString(36).substring(2, 7)}`;
    addNode({
      id: newId,
      type: 'custom',
      position: {
        x: 300 + Math.random() * 80,
        y: 200 + Math.random() * 80,
      },
      data: {
        id: newId,
        type: template.type,
        name: template.name,
        description: template.description,
        category: template.category,
        parameters: template.defaultParams || {},
      },
    });
  };

  const onDragStart = (event: React.DragEvent, nodeType: PaletteNodeItem) => {
    event.dataTransfer.setData('application/autopilot-node', JSON.stringify(nodeType));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="w-72 bg-[#0d1322] border-r border-[#262a31] flex flex-col h-full select-none shrink-0">
      {/* Search header */}
      <div className="p-3.5 border-b border-[#262a31]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes & triggers..."
            className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
          />
        </div>
      </div>

      {/* Nodes tree */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {categories.map((cat) => {
          const catNodes = filteredNodes.filter((n) => n.category === cat);
          const isExpanded = expandedCategories[cat] !== false;

          return (
            <div key={cat} className="space-y-1">
              <button
                onClick={() => toggleCategory(cat)}
                className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200 rounded"
              >
                <span>{cat} ({catNodes.length})</span>
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              {isExpanded && (
                <div className="space-y-1 pl-1">
                  {catNodes.map((item) => (
                    <div
                      key={item.type}
                      draggable
                      onDragStart={(e) => onDragStart(e, item)}
                      onClick={() => handleAddNode(item)}
                      className="group flex items-center justify-between p-2 rounded-lg bg-[#13161a]/60 hover:bg-zinc-800/80 border border-transparent hover:border-zinc-700 cursor-grab active:cursor-grabbing transition-all"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-medium text-slate-200 group-hover:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-slate-400 line-clamp-1">
                          {item.description}
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddNode(item);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded bg-teal-700/30 hover:bg-teal-700 text-teal-300 hover:text-white transition-all shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
