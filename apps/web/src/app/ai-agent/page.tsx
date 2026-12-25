'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import {
  Bot,
  Sparkles,
  ArrowRight,
  GitBranch,
  Layers,
  CheckCircle2,
  Cpu,
  Terminal,
  Zap,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useWorkflowStore } from '@/stores/workflow-store';
import { useAuth } from '@/context/auth-context';
import { AIProviderId, fetchWithTimeout, getApiUrl, getAuthHeaders, loadAppSettings } from '@/lib/runtime-config';

import { AutoPilotBridge } from '@/lib/autopilot-bridge';

export default function AiAgentPage() {
  const router = useRouter();
  const { activeWorkspace } = useAuth();
  const { setWorkflowMeta, setNodes, setEdges } = useWorkflowStore();

  const [prompt, setPrompt] = useState(
    'When I receive an important Gmail email, analyze it with AI, extract customer name and requirements, save to PostgreSQL, create a reply draft, and notify me on Slack.'
  );
  const [provider, setProvider] = useState<AIProviderId>(() => loadAppSettings().defaultProvider || 'groq');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'generator' | 'chat'>('generator');

  // Autonomous Agent Chat state
  const [agentPrompt, setAgentPrompt] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentHistory, setAgentHistory] = useState<Array<{ role: 'user' | 'agent'; text: string; steps?: any[] }>>([
    {
      role: 'agent',
      text: "Hello! I'm your KriyaDeck Agent. On your phone, add a free Groq, OpenRouter, or Gemini key in Settings → Standalone Phone AI (no laptop needed). On PC, local Ollama works offline too. What automation should I build?",
    },
  ]);

  const handleGenerateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const apiUrl = getApiUrl();
      const settings = loadAppSettings();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/ai/generate-workflow`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders(activeWorkspace?.id) },
          body: JSON.stringify({
            prompt,
            modelConfig: {
              provider,
              ...(provider === 'ollama' ? { baseUrl: settings.ollamaUrl } : {}),
            },
          }),
        },
        6000
      ).catch(() => null);

      if (res && res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.success && json?.data) {
          setResult(json.data);
          return;
        }
      }

      // Try standalone direct free cloud AI on Android phone (no laptop needed!)
      if (Capacitor.isNativePlatform()) {
        const directRes = await AutoPilotBridge.callDirectAi({
          ...(provider === 'groq' || provider === 'openrouter' || provider === 'gemini' ? { provider } : {}),
          systemPrompt: 'Return ONLY a JSON object with keys: name, description, nodes (array of {id,type,name,category,position:{x,y},parameters}), connections (array of {id,source,target}), explanation.',
          userPrompt: prompt,
        }).catch(() => null);
        if (directRes?.ok && directRes.text) {
          try {
            const clean = directRes.text.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(clean);
            if (Array.isArray(parsed?.nodes) && parsed.nodes.length > 0) {
              setResult({
                workflow: {
                  name: parsed.name || 'AI Generated Automation',
                  description: parsed.description || prompt,
                  version: 1,
                  active: false,
                  nodes: parsed.nodes.map((n: any, idx: number) => ({
                    id: n.id || `node_${idx + 1}`,
                    type: 'custom',
                    position: n.position || { x: 150 + idx * 280, y: 220 },
                    data: {
                      id: n.id || `node_${idx + 1}`,
                      type: n.type || 'ai.agent',
                      name: n.name || `Step ${idx + 1}`,
                      category: n.category || 'ai',
                      parameters: n.parameters || {},
                    },
                  })),
                  connections: parsed.connections || [],
                },
                explanation:
                  parsed.explanation ||
                  (directRes.failoverNote
                    ? `Generated on phone! ${directRes.failoverNote}`
                    : `Generated directly on phone via ${directRes.provider}!`),
              });
              return;
            }
          } catch {
            // fall through cleanly to rule-based synthesizer
          }
        }
      }

      // If backend is offline or returned an error, synthesize locally & say so honestly
      const fallbackResult = synthesizeLocalWorkflow(prompt);
      const isNative = Capacitor.isNativePlatform();
      setResult({
        ...fallbackResult,
        usedFallback: true,
        fallbackReason: isNative
          ? 'No backend or Standalone Phone AI key configured. Built locally with the rule-based synthesizer — add a free Groq/OpenRouter/Gemini key in Settings → Standalone Phone AI for live LLM generation.'
          : `Backend API (${apiUrl}) is offline. Built locally with the rule-based synthesizer — no LLM call was made.`,
      });
    } catch {
      const fallbackResult = synthesizeLocalWorkflow(prompt);
      setResult({
        ...fallbackResult,
        usedFallback: true,
        fallbackReason: 'Built locally with the rule-based synthesizer because the AI backend could not be reached.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenInCanvas = async () => {
    if (!result?.workflow) return;

    const formattedEdges = (result.workflow.connections || []).map((conn: any) => ({
      id: conn.id || `conn_${conn.source}_${conn.target}`,
      source: conn.source,
      target: conn.target,
      animated: true,
      style: { stroke: '#0d9488', strokeWidth: 2 },
    }));

    const workflowPayload = {
      name: result.workflow.name || 'AI Generated Automation',
      description: result.workflow.description || prompt,
      nodes: result.workflow.nodes || [],
      edges: formattedEdges,
    };

    // Store in sessionStorage so navigation or mount cycle in /workflows/new never loses the nodes
    try {
      sessionStorage.setItem('autopilot_ai_workflow_draft', JSON.stringify(workflowPayload));
    } catch (_) {}

    // Mount to Zustand store
    setWorkflowMeta({
      name: workflowPayload.name,
      description: workflowPayload.description,
    });
    setNodes(workflowPayload.nodes);
    setEdges(workflowPayload.edges);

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
          body: JSON.stringify({
            name: workflowPayload.name,
            description: workflowPayload.description,
            nodes: workflowPayload.nodes,
            connections: result.workflow.connections || [],
          }),
        },
        2000
      ).catch(() => null);

      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success && data?.data?.id) {
          try {
            sessionStorage.removeItem('autopilot_ai_workflow_draft');
          } catch (_) {}
          router.push(`/workflows/${data.data.id}`);
          return;
        }
      }
    } catch (err) {
      console.warn('Backend save unavailable, opening in local canvas store:', err);
    }

    router.push('/workflows/new');
  };

  const handleAgentSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentPrompt.trim() || agentLoading) return;

    const userText = agentPrompt.trim();
    setAgentPrompt('');
    setAgentHistory((prev) => [...prev, { role: 'user', text: userText }]);
    setAgentLoading(true);

    try {
      const apiUrl = getApiUrl();
      const settings = loadAppSettings();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/v1/ai/agent-chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeaders(activeWorkspace?.id) },
          body: JSON.stringify({
            prompt: userText,
            modelConfig: {
              provider,
              ...(provider === 'ollama' ? { baseUrl: settings.ollamaUrl } : {}),
            },
          }),
        },
        8000
      ).catch(() => null);

      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success && data?.data) {
          setAgentHistory((prev) => [
            ...prev,
            {
              role: 'agent',
              text: data.data.finalAnswer,
              steps: data.data.steps,
            },
          ]);
          return;
        }
      }

      // Try standalone direct free cloud AI on Android phone (no laptop needed!)
      if (Capacitor.isNativePlatform()) {
        const directRes = await AutoPilotBridge.callDirectAi({
          ...(provider === 'groq' || provider === 'openrouter' || provider === 'gemini' ? { provider } : {}),
          systemPrompt: 'You are KriyaDeck, a helpful and concise automation assistant running standalone on Android.',
          userPrompt: userText,
        }).catch(() => null);
        if (directRes?.ok && directRes.text) {
          setAgentHistory((prev) => [
            ...prev,
            {
              role: 'agent',
              text: directRes.text!,
              steps: [
                {
                  thought: directRes.failoverNote
                    ? directRes.failoverNote
                    : `Answered directly on phone via ${directRes.provider} (${directRes.model || 'free tier'}).`,
                },
              ],
            },
          ]);
          return;
        }
      }

      setAgentHistory((prev) => [
        ...prev,
        {
          role: 'agent',
          text:
            `No AI provider is reachable right now.\n\n` +
            `• On Phone (no laptop): Go to Settings → AI Models → Standalone Phone AI and save a free Groq, OpenRouter, or Gemini API key.\n` +
            `• On PC: Run Ollama locally (ollama serve && ollama pull llama3.2).`,
          steps: [
            { thought: 'Attempted connection to configured API endpoint — server offline.' },
          ],
        },
      ]);
    } catch {
      setAgentHistory((prev) => [
        ...prev,
        { role: 'agent', text: 'Sorry, I encountered an error contacting the agent backend.' },
      ]);
    } finally {
      setAgentLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600/10 border border-emerald-600/20 text-emerald-400 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Autonomous Intelligence Layer</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            AI Agent & Workflow Synthesizer
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Generate visual workflows from natural language or converse with the multi-step autonomous tool agent
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center p-1 rounded-xl bg-[#13161a] border border-[#262a31] w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('generator')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'generator'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Build with AI</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'chat'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Autonomous Agent</span>
          </button>
        </div>
      </div>

      {/* Mode 1: Natural Language Workflow Generator */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-6 shadow-xl">
            <form onSubmit={handleGenerateWorkflow} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <label className="block text-xs font-semibold text-slate-200">
                  Describe Your Automation Pipeline
                </label>
                <div className="flex flex-col xs:flex-row xs:items-center gap-1.5 sm:gap-2 text-xs min-w-0">
                  <span className="text-slate-400 shrink-0">Provider:</span>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as AIProviderId)}
                    className="w-full sm:w-auto max-w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs font-mono"
                  >
                    <option value="ollama">Ollama (Free Local Offline)</option>
                    <option value="groq">Groq (Free Tier Cloud)</option>
                    <option value="openrouter">OpenRouter (Free Models)</option>
                    <option value="lmstudio">LM Studio (Free Local)</option>
                    <option value="gemini">Google Gemini (Free Tier)</option>
                    <option value="openai">OpenAI (Paid)</option>
                    <option value="anthropic">Anthropic Claude (Paid)</option>
                  </select>
                </div>
              </div>

              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. When a new GitHub issue is opened, summarize it with AI and post to Slack..."
                className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-xl p-4 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-600 leading-relaxed resize-none font-sans"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Quick Prompts:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPrompt(
                        'When an HTTP webhook receives a lead, validate with IF condition, insert into PostgreSQL, and send a Slack alert.'
                      )
                    }
                    className="hover:text-emerald-400 underline"
                  >
                    Lead Ingestion
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPrompt(
                        'Every morning at 8am, scrape news headlines with Browser Agent, summarize with AI, and email the digest.'
                      )
                    }
                    className="hover:text-emerald-400 underline"
                  >
                    Morning Digest
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-semibold shadow-lg shadow-emerald-700/30 transition-all disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{loading ? 'Synthesizing Pipeline...' : 'Generate Visual Workflow'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Result Preview */}
          {result && (
            <div className="bg-[#13161a] border border-emerald-600/30 rounded-2xl p-6 shadow-2xl space-y-5 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>{result.workflow.name}</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {String(result.explanation || '').replace(/\*\*/g, '')}
                  </p>
                  {result.usedFallback && (
                    <p className="mt-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5 inline-block">
                      Rule-based fallback: {result.fallbackReason}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleOpenInCanvas}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold shadow-lg shadow-teal-700/30 transition-all shrink-0"
                >
                  <span>Open in Visual Canvas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Synthesized Nodes Flow */}
              <div className="pt-4 border-t border-[#262a31]">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-3">
                  Synthesized DAG Sequence ({result.workflow.nodes.length} Nodes)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {result.workflow.nodes.map((node: any, idx: number) => (
                    <React.Fragment key={node.id}>
                      <div className="p-3 rounded-xl bg-[#0b0d0f] border border-[#262a31] flex items-center gap-2.5">
                        <div className="w-6 h-6 rounded bg-emerald-600/20 text-emerald-300 flex items-center justify-center text-xs font-mono font-bold">
                          {idx + 1}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-white">{node.data?.name || node.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{node.data?.type || node.type}</p>
                        </div>
                      </div>
                      {idx < result.workflow.nodes.length - 1 && (
                        <ArrowRight className="w-4 h-4 text-slate-600 shrink-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Autonomous Agent Chat & Tool Execution */}
      {activeTab === 'chat' && (
        <div className="bg-[#13161a] border border-[#262a31] rounded-2xl flex flex-col h-[600px] shadow-xl overflow-hidden">
          {/* Chat message stream */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {agentHistory.map((item, index) => (
              <div
                key={index}
                className={`flex gap-3 ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {item.role === 'agent' && (
                  <div className="w-8 h-8 rounded-xl bg-emerald-600/20 border border-emerald-600/30 text-emerald-300 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-xl p-4 rounded-2xl text-xs leading-relaxed ${
                    item.role === 'user'
                      ? 'bg-teal-700 text-white rounded-br-none'
                      : 'bg-[#0b0d0f] border border-[#262a31] text-slate-200 rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{item.text}</p>

                  {/* Iterative Tool Execution Steps */}
                  {item.steps && item.steps.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-zinc-800 space-y-2">
                      <span className="text-[10px] font-mono uppercase text-slate-400 block font-semibold">
                        Agent Tool Execution Steps:
                      </span>
                      {item.steps.map((step, sIdx) => (
                        <div key={sIdx} className="bg-[#0d1322] p-2.5 rounded-lg border border-[#262a31] space-y-1">
                          <p className="text-slate-400 text-[11px] italic">Thought: {step.thought}</p>
                          {step.toolCall && (
                            <p className="text-teal-400 font-mono text-[10px] font-semibold">
                              Action: {step.toolCall}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {agentLoading && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <Bot className="w-4 h-4 animate-bounce" />
                <span>Agent reasoning and selecting tools...</span>
              </div>
            )}
          </div>

          {/* Chat input form */}
          <form onSubmit={handleAgentSend} className="p-4 border-t border-[#262a31] bg-[#0d1322] flex gap-2">
            <input
              type="text"
              value={agentPrompt}
              onChange={(e) => setAgentPrompt(e.target.value)}
              placeholder="Ask the autonomous agent to execute a task or inspect a service..."
              className="flex-1 bg-[#0b0d0f] border border-[#262a31] rounded-xl px-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={agentLoading}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold shadow-md transition-all disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function synthesizeLocalWorkflow(prompt: string) {
  const lower = prompt.toLowerCase();
  const nodes: any[] = [];
  const connections: any[] = [];
  const credentials: string[] = [];
  let currentX = 150;
  const y = 220;

  // 1. Trigger Node
  let triggerId = 'trigger_manual_1';
  let triggerName = 'Manual Trigger';
  let triggerType = 'trigger.manual';

  if (lower.includes('email') || lower.includes('gmail')) {
    triggerId = 'gmail_trigger_1';
    triggerName = 'Gmail Trigger';
    triggerType = 'trigger.email';
    credentials.push('gmail');
  } else if (lower.includes('webhook') || lower.includes('http') || lower.includes('api')) {
    triggerId = 'webhook_trigger_1';
    triggerName = 'Webhook Trigger';
    triggerType = 'trigger.webhook';
  } else if (lower.includes('schedule') || lower.includes('cron') || lower.includes('every') || lower.includes('daily')) {
    triggerId = 'schedule_trigger_1';
    triggerName = 'Schedule Trigger';
    triggerType = 'trigger.schedule';
  }

  nodes.push({
    id: triggerId,
    type: 'custom',
    position: { x: currentX, y },
    data: {
      id: triggerId,
      type: triggerType,
      name: triggerName,
      category: 'trigger',
      parameters: {},
    },
  });

  let prevNodeId = triggerId;

  // 2. AI Analyzer / Extractor
  if (lower.includes('ai') || lower.includes('analyze') || lower.includes('summarize') || lower.includes('extract') || lower.includes('sentiment')) {
    currentX += 280;
    const aiNodeId = 'ai_analyzer_2';
    nodes.push({
      id: aiNodeId,
      type: 'custom',
      position: { x: currentX, y },
      data: {
        id: aiNodeId,
        type: 'ai.agent',
        name: 'AI Email & Content Analyzer',
        category: 'ai',
        parameters: {
          prompt: 'Extract customer name, inquiry requirements, and sentiment.',
          model: 'gpt-4o / llama3',
        },
      },
    });
    connections.push({
      id: `conn_${prevNodeId}_${aiNodeId}`,
      source: prevNodeId,
      target: aiNodeId,
    });
    prevNodeId = aiNodeId;
  }

  // 3. Database Node
  if (lower.includes('db') || lower.includes('database') || lower.includes('postgres') || lower.includes('save') || lower.includes('store')) {
    currentX += 280;
    const dbNodeId = 'postgres_save_3';
    nodes.push({
      id: dbNodeId,
      type: 'custom',
      position: { x: currentX, y },
      data: {
        id: dbNodeId,
        type: 'data.postgres',
        name: 'PostgreSQL Database',
        category: 'data',
        parameters: {
          action: 'insert',
          table: 'customer_inquiries',
        },
      },
    });
    connections.push({
      id: `conn_${prevNodeId}_${dbNodeId}`,
      source: prevNodeId,
      target: dbNodeId,
    });
    prevNodeId = dbNodeId;
  }

  // 4. Draft Reply / Communication
  if (lower.includes('reply') || lower.includes('draft') || lower.includes('send email')) {
    currentX += 280;
    const emailNodeId = 'gmail_reply_4';
    nodes.push({
      id: emailNodeId,
      type: 'custom',
      position: { x: currentX, y },
      data: {
        id: emailNodeId,
        type: 'comm.gmail',
        name: 'Create Reply Draft',
        category: 'communication',
        parameters: {
          action: 'createDraft',
        },
      },
    });
    connections.push({
      id: `conn_${prevNodeId}_${emailNodeId}`,
      source: prevNodeId,
      target: emailNodeId,
    });
    prevNodeId = emailNodeId;
  }

  // 5. Slack Notification
  if (lower.includes('slack') || lower.includes('notify') || lower.includes('alert') || lower.includes('message')) {
    currentX += 280;
    const slackNodeId = 'slack_notify_5';
    nodes.push({
      id: slackNodeId,
      type: 'custom',
      position: { x: currentX, y },
      data: {
        id: slackNodeId,
        type: 'comm.slack',
        name: 'Slack Notification',
        category: 'communication',
        parameters: {
          channel: '#alerts-inbox',
        },
      },
    });
    connections.push({
      id: `conn_${prevNodeId}_${slackNodeId}`,
      source: prevNodeId,
      target: slackNodeId,
    });
    prevNodeId = slackNodeId;
  }

  return {
    workflow: {
      name: 'AI Generated Automation',
      description: prompt,
      version: 1,
      active: false,
      nodes,
      connections,
    },
    explanation: `Synthesized ${nodes.length} nodes locally using rule-based mode: Trigger (${triggerName}) → Processing & Analysis → Destination Action. All nodes are connected in a sequential DAG graph.`,
    suggestedCredentials: credentials,
  };
}
