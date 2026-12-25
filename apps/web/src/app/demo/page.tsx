'use client';

import React, { useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  Terminal,
  Bot,
  Mail,
  Globe,
  Database,
  ShieldCheck,
  Zap,
  RotateCcw,
  Layers,
  Cpu,
  Lock,
  Workflow,
  FastForward,
} from 'lucide-react';

interface DemoPhase {
  id: number;
  name: string;
  category: string;
  description: string;
  duration: string;
  nodes: string[];
  samplePayload: Record<string, any>;
  expectedOutput: Record<string, any>;
  liveLogs: string[];
}

const DEMO_PHASES: DemoPhase[] = [
  {
    id: 1,
    name: 'Gmail AI Customer Ingestion & Analysis',
    category: 'AI Pipeline',
    description: 'Trigger on simulated customer inquiry email, run AI sentiment & feature extraction, and save to PostgreSQL database.',
    duration: '3.0s',
    nodes: ['Gmail Trigger', 'AI Email Analyzer (GPT-4o)', 'PostgreSQL Save', 'Create Reply Draft', 'Slack Notification'],
    samplePayload: {
      from: 'alex.rivera@enterprise.io',
      subject: 'Urgent: Dedicated IP & SOC2 Type II compliance inquiry',
      body: 'Hi AutoPilot Team, We want to deploy 50 workflows with custom webhooks. Do you provide dedicated IPs and SOC2 certification?',
    },
    expectedOutput: {
      sentiment: 'positive_high_intent',
      extractedCustomer: 'Alex Rivera',
      company: 'Enterprise IO',
      requirements: ['Dedicated IP', 'SOC2 Type II Report'],
      replyDraftCreated: true,
      draftId: 'draft_7x92qa',
      slackNotified: '#customer-leads',
    },
    liveLogs: [
      '[Trigger] Gmail Trigger received message from alex.rivera@enterprise.io',
      '[AI Analyzer] Invoking GPT-4o parser: sentiment detected as POSITIVE (score: 0.94)',
      '[AI Analyzer] Structured extraction: 2 requirements isolated',
      '[PostgreSQL] INSERT INTO customer_inquiries (name, email, analysis) completed (4ms)',
      '[Gmail API] Created reply draft with personalized answer addressing SOC2 & IP info',
      '[Slack] Sent formatted block kit message to channel #customer-leads',
    ],
  },
  {
    id: 2,
    name: 'Playwright Headless Browser Price Scrape',
    category: 'Browser Agent',
    description: 'Launch headless Chromium browser via Playwright, navigate target DOM, scrape live values, and test conditional branching.',
    duration: '2.4s',
    nodes: ['Schedule Cron (6h)', 'Playwright Navigator', 'Playwright Extractor', 'IF Price Changed', 'Alert Notification'],
    samplePayload: {
      url: 'https://cloud-pricing.example.com/compute',
      targetSelector: '.instance-price-val',
      comparisonThreshold: 99.0,
    },
    expectedOutput: {
      pageTitle: 'Cloud Compute Pricing - Live Index',
      selectorFound: true,
      extractedPrice: '$84.50 / month',
      numericValue: 84.5,
      conditionMet: true,
      actionTaken: 'Price dropped below $99 threshold -> Deal notification sent',
    },
    liveLogs: [
      '[Playwright] Launching headless Chromium context with sandboxed flags',
      '[Playwright] Navigated to https://cloud-pricing.example.com/compute (DOM content loaded)',
      '[Playwright] Captured screenshot thumbnail (720p base64 encoded)',
      '[Extractor] Found selector ".instance-price-val" -> extracted "$84.50 / month"',
      '[Logic IF] Condition (84.5 < 99.0) evaluated to TRUE',
      '[Notification] Dispatched priority discount alert to webhook subscribers',
      '[Playwright] Browser context closed cleanly with 0 memory leaks',
    ],
  },
  {
    id: 3,
    name: 'Human-in-the-Loop (HITL) Approval Checkpoint',
    category: 'Safety & Guardrails',
    description: 'Verify execution pausing mechanism on sensitive actions. The engine holds execution in WAITING state until human authorization.',
    duration: 'Live Interactive',
    nodes: ['Inbound Webhook', 'Sanitize Payload', 'Human Approval Checkpoint', 'Execute Production Action'],
    samplePayload: {
      action: 'BULK_REFUND_OR_DATA_EXPORT',
      requestedBy: 'support_agent_04',
      targetRecords: 450,
      totalAmount: '$12,450.00 USD',
    },
    expectedOutput: {
      initialStatus: 'WAITING_APPROVAL',
      checkpointNode: 'Human Approval Checkpoint',
      resumedOnDecision: 'APPROVED',
      executedSafely: true,
    },
    liveLogs: [
      '[Trigger] Inbound Webhook received high-impact batch request',
      '[Sanitizer] Parameter schema validated successfully',
      '[Guardrail] High-impact rule matched: "BULK_REFUND_OR_DATA_EXPORT"',
      '[Engine] PAUSING EXECUTION -> Status set to WAITING',
      '[Engine] ApprovalRequest record #app_9812 created in PostgreSQL',
      '[UI Alert] Real-time approval banner published to active dashboard operators',
      '[HITL Resumed] Operator decision received: APPROVED -> Resuming remaining DAG nodes',
      '[Execution Complete] Job finished safely with full audit trail',
    ],
  },
  {
    id: 4,
    name: 'Local Offline AI & Sandboxed Filesystem',
    category: 'Offline Laptop',
    description: 'Operate completely offline with zero cloud API keys using local Ollama LLMs and restricted ./automation-workspace/ file jail.',
    duration: '1.8s',
    nodes: ['Local Schedule', 'Sandboxed FS Read', 'Ollama Local LLM (Llama3)', 'Sandboxed FS Write'],
    samplePayload: {
      localModel: 'llama3:latest',
      ollamaEndpoint: 'http://localhost:11434',
      inputFilePath: 'logs/production-errors.log',
      outputFilePath: 'reports/ai_root_cause_analysis.md',
    },
    expectedOutput: {
      offlineExecution: true,
      tokensGenerated: 215,
      bytesWritten: 1420,
      sandboxConfined: true,
      pathViolationBlocked: 'Access outside ./automation-workspace/ prohibited',
    },
    liveLogs: [
      '[Schedule] Daily offline maintenance schedule fired',
      '[Sandboxed FS] Read verified path ./automation-workspace/logs/production-errors.log',
      '[Path Jail] Checked for directory traversal (../) -> Sanitized & Confined',
      '[Local LLM] Calling local Ollama daemon at http://localhost:11434 with model llama3:latest',
      '[Local LLM] Streamed 215 tokens locally on laptop hardware',
      '[Sandboxed FS] Written 1,420 bytes to ./automation-workspace/reports/ai_root_cause_analysis.md',
      '[Finished] Pipeline executed with 0 bytes transmitted over external internet',
    ],
  },
  {
    id: 5,
    name: 'AES-256-GCM Secure Credential Vault',
    category: 'Security & Vault',
    description: 'Simulate saving OAuth and secret API keys with authenticated envelope encryption (IV:AuthTag:Ciphertext) and zero plaintext leakage.',
    duration: '0.8s',
    nodes: ['Vault API Request', 'AES-256 Key Derivation', 'AuthTag Generation', 'PostgreSQL Encrypted Store'],
    samplePayload: {
      credentialName: 'Production Slack Bot Token',
      secretType: 'slack_token',
      rawSecret: 'xoxb-9821873918-19827391823-918273918273',
    },
    expectedOutput: {
      vaultStatus: 'ENCRYPTED_AND_SAVED',
      cipherEnvelope: '12_byte_iv:16_byte_tag:64_byte_encrypted_ciphertext',
      plaintextStored: false,
      authenticatedDecryptionVerified: true,
    },
    liveLogs: [
      '[Vault Ingestion] Received secret payload for "Production Slack Bot Token"',
      '[Crypto Engine] Initialized Web Crypto AES-256-GCM cipher with random 96-bit IV',
      '[Crypto Engine] Generated 128-bit authentication tag to prevent tampering',
      '[Vault Storage] Persisted encrypted string to database without saving raw tokens',
      '[Crypto Verification] Test decrypted payload in sandbox: matches original byte-for-byte',
      '[Status] Credential locked inside hardware-grade software vault',
    ],
  },
  {
    id: 6,
    name: 'Autonomous ReAct Agent Workflow Generator',
    category: 'Agent Planner',
    description: 'Provide natural language description: "When Stripe invoice fails, alert on Discord and create Jira issue". AI plans DAG automatically.',
    duration: '2.1s',
    nodes: ['User Natural Prompt', 'ReAct Planning Loop', 'Schema Validation', 'Auto-Generate Canvas DAG'],
    samplePayload: {
      prompt: 'When a Stripe charge fails, check if customer is VIP, send Discord alert, and create a high-priority ticket in Jira.',
      preferredModel: 'claude-3-5-sonnet',
    },
    expectedOutput: {
      nodesSynthesized: 5,
      connectionsCreated: 4,
      triggersIdentified: ['trigger.webhook (Stripe)'],
      branchesIdentified: ['logic.if (is_vip)'],
      actionsIdentified: ['comm.discord', 'data.http (Jira API)'],
      canvasReady: true,
    },
    liveLogs: [
      '[Agent Planner] Received prompt: "When a Stripe charge fails, check if VIP..."',
      '[ReAct Loop] Step 1: Thinking -> Need Webhook trigger for Stripe events',
      '[ReAct Loop] Step 2: Thinking -> Need condition check for customer VIP tier',
      '[ReAct Loop] Step 3: Action -> Plan Discord notification webhook and Jira API HTTP node',
      '[Schema Resolver] Calculating canvas coordinate positions (X/Y) with curved bezier connections',
      '[DAG Validation] Verified graph acyclicity: 0 cycles detected',
      '[Complete] Automation workflow synthesized and ready to mount directly onto canvas',
    ],
  },
];

export default function DemoTestingPage() {
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isTourRunning, setIsTourRunning] = useState(false);
  const [simulatedLogs, setSimulatedLogs] = useState<string[]>([]);
  const [completedPhases, setCompletedPhases] = useState<number[]>([]);
  const [activeStep, setActiveStep] = useState<number>(-1);
  const runIdRef = useRef(0);

  const currentPhase = DEMO_PHASES[activePhaseIndex];

  const runPhaseSimulation = async (phaseIndex: number, runId: number) => {
    const phase = DEMO_PHASES[phaseIndex];
    setActivePhaseIndex(phaseIndex);
    setSimulatedLogs([]);
    setActiveStep(0);

    for (let i = 0; i < phase.liveLogs.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (runIdRef.current !== runId) return false;
      setSimulatedLogs((prev) => [...prev, phase.liveLogs[i]]);
      setActiveStep(i);
    }

    if (runIdRef.current !== runId) return false;
    setCompletedPhases((prev) => (prev.includes(phase.id) ? prev : [...prev, phase.id]));
    return true;
  };

  const handleStartDemoRun = async () => {
    const myRun = ++runIdRef.current;
    setIsRunning(true);
    await runPhaseSimulation(activePhaseIndex, myRun);
    if (runIdRef.current === myRun) {
      setIsRunning(false);
    }
  };

  const handleRunAllPhasesTour = async () => {
    const myRun = ++runIdRef.current;
    setIsTourRunning(true);
    setIsRunning(true);
    for (let i = 0; i < DEMO_PHASES.length; i++) {
      const ok = await runPhaseSimulation(i, myRun);
      if (!ok) return;
      await new Promise((resolve) => setTimeout(resolve, 600));
      if (runIdRef.current !== myRun) return;
    }
    if (runIdRef.current === myRun) {
      setIsTourRunning(false);
      setIsRunning(false);
    }
  };

  const handleResetDemo = () => {
    runIdRef.current++;
    setSimulatedLogs([]);
    setCompletedPhases([]);
    setActiveStep(-1);
    setIsRunning(false);
    setIsTourRunning(false);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-6">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950/70 via-teal-950/40 to-zinc-900 border border-emerald-600/20 p-5 sm:p-8 shadow-xl">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-600/10 border border-emerald-600/30 text-xs font-semibold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Simulation Lab</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            KriyaDeck Interactive Testing Lab
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Preview each core capability safely with deterministic simulations: Gmail AI ingestion, headless Playwright
            DOM extraction, human-in-the-loop checkpoints, AES-256 credential vaults, and offline Ollama execution.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={handleStartDemoRun}
              disabled={isRunning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-600 hover:to-emerald-600 text-white text-xs font-bold shadow-lg shadow-teal-700/30 transition-all disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{isRunning && !isTourRunning ? 'Running Phase...' : 'Start Testing Phase'}</span>
            </button>

            <button
              onClick={handleRunAllPhasesTour}
              disabled={isRunning}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700/20 hover:bg-emerald-700/30 border border-emerald-600/30 text-emerald-300 text-xs font-bold transition-all disabled:opacity-50"
            >
              <FastForward className="w-4 h-4" />
              <span>{isTourRunning ? 'Tour In Progress...' : 'Run All 6 Testing Phases'}</span>
            </button>

            <button
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-slate-300 text-xs font-semibold border border-zinc-700 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset State</span>
            </button>
          </div>
        </div>
      </div>

      {/* Phase Selection Tabs (6 Total Phases) - Horizontal Swipe on Mobile */}
      <div className="flex overflow-x-auto gap-3 pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 sm:pb-0 scrollbar-thin">
        {DEMO_PHASES.map((phase, idx) => {
          const isSelected = idx === activePhaseIndex;
          const isFinished = completedPhases.includes(phase.id);

          return (
            <div
              key={phase.id}
              onClick={() => {
                if (!isRunning) {
                  setActivePhaseIndex(idx);
                  setSimulatedLogs([]);
                  setActiveStep(-1);
                }
              }}
              className={`min-w-[220px] sm:min-w-0 p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between shrink-0 sm:shrink ${
                isSelected
                  ? 'bg-teal-950/50 border-teal-600/60 shadow-md shadow-teal-600/15 ring-1 ring-teal-600/40'
                  : 'bg-[#13161a] border-[#262a31] hover:border-zinc-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-800 text-slate-300">
                    Phase 0{phase.id}
                  </span>
                  {isFinished ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Pass</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-mono">{phase.duration}</span>
                  )}
                </div>
                <h3 className="text-xs font-bold text-white line-clamp-1">{phase.name}</h3>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{phase.description}</p>
              </div>

              <div className="mt-2 pt-2 border-t border-[#262a31] flex items-center justify-between text-[10px] text-slate-400">
                <span className="font-mono">{phase.nodes.length} nodes</span>
                <span className="text-teal-400">{phase.category}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: DAG Pipeline Architecture */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#262a31]">
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-teal-400">
                  {currentPhase.category}
                </span>
                <h2 className="text-base font-bold text-white">{currentPhase.name}</h2>
              </div>
              <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-teal-600/10 text-teal-300 border border-teal-600/20 shrink-0">
                Simulation
              </span>
            </div>

            {/* Pipeline Step Visualizer */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                DAG Execution Pipeline ({currentPhase.nodes.length} Nodes)
              </span>
              <div className="space-y-1.5">
                {currentPhase.nodes.map((nodeName, nodeIdx) => {
                  const isNodeActive = isRunning && activeStep >= nodeIdx;
                  const isNodeDone = !isRunning && completedPhases.includes(currentPhase.id);

                  return (
                    <div
                      key={nodeIdx}
                      className={`flex items-center justify-between p-2.5 rounded-lg border text-xs transition-all ${
                        isNodeActive
                          ? 'bg-teal-700/20 border-teal-600/50 text-white animate-pulse'
                          : isNodeDone
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-[#0b0d0f] border-[#262a31] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                            isNodeDone
                              ? 'bg-emerald-500 text-black'
                              : isNodeActive
                              ? 'bg-teal-600 text-white'
                              : 'bg-zinc-800 text-slate-400'
                          }`}
                        >
                          {nodeIdx + 1}
                        </div>
                        <span className="font-medium">{nodeName}</span>
                      </div>

                      {isNodeDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      {isNodeActive && <Zap className="w-3.5 h-3.5 text-teal-400 animate-spin" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Simulated Input Payload */}
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                Input Trigger Payload
              </span>
              <div className="p-3 rounded-xl bg-[#0b0d0f] border border-[#262a31] font-mono text-[10px] text-slate-300 overflow-x-auto max-h-40">
                <pre>{JSON.stringify(currentPhase.samplePayload, null, 2)}</pre>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Terminal Execution Stream & Output */}
        <div className="lg:col-span-7 space-y-4">
          {/* Live Execution Logs */}
          <div className="bg-[#0b0d0f] border border-[#262a31] rounded-2xl overflow-hidden shadow-lg flex flex-col h-[320px]">
            <div className="px-4 py-3 bg-[#0d1322] border-b border-[#262a31] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                </div>
                <span className="font-mono text-xs font-semibold text-slate-300 ml-2 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-teal-400" />
                  <span>worker.pipeline.stream</span>
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {isRunning ? 'Streaming logs...' : simulatedLogs.length > 0 ? 'Execution complete' : 'Idle'}
              </span>
            </div>

            <div className="p-4 font-mono text-[11px] overflow-y-auto space-y-1.5 flex-1 select-text">
              {simulatedLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                  Click &quot;Start Testing Phase&quot; or &quot;Run All 6 Testing Phases&quot; to begin.
                </div>
              ) : (
                simulatedLogs.map((log, lIdx) => (
                  <div key={lIdx} className="flex items-start gap-2">
                    <span className="text-slate-600 select-none">&gt;</span>
                    <span
                      className={
                        log.includes('ERROR')
                          ? 'text-rose-400'
                          : log.includes('PAUSING') || log.includes('WAITING')
                          ? 'text-amber-300 font-bold'
                          : log.includes('SUCCESS') || log.includes('Complete') || log.includes('Finished') || log.includes('Persisted')
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }
                    >
                      {log}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Expected Output State Card */}
          <div className="bg-[#13161a] border border-[#262a31] rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-teal-400" />
                <span>Resulting State & Extracted Artifacts</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">Deterministic Output</span>
            </div>

            <div className="p-3 rounded-xl bg-[#0b0d0f] border border-[#262a31] font-mono text-[11px] text-emerald-400 overflow-x-auto max-h-48">
              <pre>{JSON.stringify(currentPhase.expectedOutput, null, 2)}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
