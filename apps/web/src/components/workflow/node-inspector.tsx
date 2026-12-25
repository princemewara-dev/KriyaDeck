'use client';

import React from 'react';
import { X, Settings, Clock, AlertTriangle, KeyRound, Play } from 'lucide-react';
import { useWorkflowStore } from '@/stores/workflow-store';

export function NodeInspector() {
  const { selectedNodeId, nodes, updateNodeData, selectNode } = useWorkflowStore();
  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  if (!selectedNode) {
    return (
      <div className="w-80 bg-[#0d1322] border-l border-[#262a31] p-6 flex flex-col items-center justify-center text-center text-slate-400 select-none shrink-0">
        <Settings className="w-8 h-8 text-slate-600 mb-2" />
        <p className="text-xs font-medium text-slate-300">No Node Selected</p>
        <p className="text-[11px] text-slate-400 mt-1">
          Click any node on the canvas to configure its parameters, triggers, and error rules.
        </p>
      </div>
    );
  }

  const data = selectedNode.data;

  return (
    <div className="w-84 bg-[#0d1322] border-l border-[#262a31] flex flex-col h-full select-none shrink-0">
      {/* Header */}
      <div className="h-14 border-b border-[#262a31] px-4 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-teal-400 shrink-0" />
          <span className="text-xs font-semibold text-white truncate">
            {data.name}
          </span>
        </div>
        <button
          onClick={() => selectNode(null)}
          className="p-1 rounded hover:bg-zinc-800 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Settings Form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Node Name */}
        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Display Name
          </label>
          <input
            type="text"
            value={data.name}
            onChange={(e) => updateNodeData(selectedNode.id, { name: e.target.value })}
            className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-teal-600"
          />
        </div>

        {/* Node Description */}
        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Notes / Description
          </label>
          <textarea
            rows={2}
            value={data.description || ''}
            onChange={(e) => updateNodeData(selectedNode.id, { description: e.target.value })}
            placeholder="What does this step do?"
            className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-teal-600 resize-none"
          />
        </div>

        {/* Node Parameters Form */}
        <div className="border-t border-[#262a31] pt-3 space-y-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
            Parameters
          </span>

          {/* Webhook Trigger */}
          {data.type === 'trigger.webhook' && (
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-slate-300">
                Webhook URL Endpoint
              </label>
              <div className="p-2.5 rounded bg-[#0b0d0f] border border-[#262a31] font-mono text-[10px] text-teal-300 select-all break-all">
                {typeof window !== 'undefined'
                  ? `${window.location.origin.replace(':3000', ':4000')}/api/v1/webhooks/${data.id}/prod`
                  : `/api/v1/webhooks/${data.id}/prod`}
              </div>
              <p className="text-[10px] text-slate-400">
                Accepts GET, POST, PUT with JSON body. Supports expressions: <code>{'{{$json.field}}'}</code>
              </p>
            </div>
          )}

          {/* IF Condition Node */}
          {data.type === 'logic.if' && (
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Value 1 (e.g. {`{{$json.status}}`})
                </label>
                <input
                  type="text"
                  value={data.parameters?.value1 || ''}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, value1: e.target.value },
                    })
                  }
                  placeholder="{{$json.status}}"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Operator
                </label>
                <select
                  value={data.parameters?.operator || 'equals'}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, operator: e.target.value },
                    })
                  }
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="equals">Equals (==)</option>
                  <option value="not_equals">Not Equals (!=)</option>
                  <option value="contains">Contains</option>
                  <option value="greater_than">Greater Than (&gt;)</option>
                  <option value="less_than">Less Than (&lt;)</option>
                  <option value="is_not_empty">Is Not Empty</option>
                  <option value="is_empty">Is Empty</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Value 2
                </label>
                <input
                  type="text"
                  value={data.parameters?.value2 || ''}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, value2: e.target.value },
                    })
                  }
                  placeholder="e.g. success"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                />
              </div>
            </div>
          )}

          {/* Code Sandbox Node */}
          {data.type === 'logic.code' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                JavaScript Sandbox
              </label>
              <textarea
                rows={5}
                value={data.parameters?.code || 'return {\n  ...$input,\n  processedAt: new Date().toISOString()\n};'}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    parameters: { ...data.parameters, code: e.target.value },
                  })
                }
                className="w-full bg-[#0b0d0f] border border-[#262a31] rounded p-2 text-[11px] text-emerald-400 font-mono resize-y"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Access <code>$input</code>, <code>$params</code>, <code>$vars</code>. Runs safely in an isolated VM sandbox.
              </p>
            </div>
          )}

          {/* HTTP Request Node */}
          {data.type === 'data.http' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Method</label>
                  <select
                    value={data.parameters?.method || 'GET'}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, method: e.target.value },
                      })
                    }
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2 py-1.5 text-xs text-slate-200"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="DELETE">DELETE</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">URL Endpoint</label>
                  <input
                    type="text"
                    value={data.parameters?.url || ''}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, url: e.target.value },
                      })
                    }
                    placeholder="https://api.example.com/data"
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Browser Automation Node */}
          {(data.type === 'browser.navigate' || data.type === 'browser.extract' || data.type === 'browser.action') && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Browser Action
                </label>
                <select
                  value={data.parameters?.action || (data.type === 'browser.extract' ? 'extract' : 'navigate')}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, action: e.target.value },
                    })
                  }
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="navigate">Navigate & Screenshot</option>
                  <option value="extract">Extract Text / Attribute</option>
                  <option value="click">Click Element</option>
                  <option value="type">Type Text into Form</option>
                  <option value="screenshot">Full Page Screenshot</option>
                  <option value="evaluate">Evaluate JavaScript</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Target URL</label>
                <input
                  type="text"
                  value={data.parameters?.url || ''}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, url: e.target.value },
                    })
                  }
                  placeholder="https://example.com"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                />
              </div>

              {(data.parameters?.action === 'click' ||
                data.parameters?.action === 'type' ||
                data.parameters?.action === 'extract' ||
                data.type === 'browser.extract') && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    CSS Selector
                  </label>
                  <input
                    type="text"
                    value={data.parameters?.selector || ''}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, selector: e.target.value },
                      })
                    }
                    placeholder="h1, .price, #submit-btn"
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                  />
                </div>
              )}

              {data.parameters?.action === 'type' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Text to Type
                  </label>
                  <input
                    type="text"
                    value={data.parameters?.text || ''}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, text: e.target.value },
                      })
                    }
                    placeholder="Search keywords or input data..."
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200"
                  />
                </div>
              )}

              {data.parameters?.action === 'extract' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    Extraction Mode
                  </label>
                  <select
                    value={data.parameters?.extractType || 'text'}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, extractType: e.target.value },
                      })
                    }
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="text">Single Element Text</option>
                    <option value="allText">Array of All Matching Elements</option>
                    <option value="attribute">Attribute (e.g. href, src)</option>
                    <option value="html">Inner HTML</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Sandboxed Filesystem Node */}
          {data.type === 'data.fs' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  File Operation
                </label>
                <select
                  value={data.parameters?.action || 'read'}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, action: e.target.value },
                    })
                  }
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="read">Read File</option>
                  <option value="write">Write / Create File</option>
                  <option value="list">List Directory Contents</option>
                  <option value="exists">Check File Existence</option>
                  <option value="delete">Delete File</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Relative Sandbox Path
                </label>
                <input
                  type="text"
                  value={data.parameters?.filePath || ''}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      parameters: { ...data.parameters, filePath: e.target.value },
                    })
                  }
                  placeholder="reports/summary.json"
                  className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Enclosed safely inside <code>./automation-workspace/</code>
                </p>
              </div>

              {data.parameters?.action === 'write' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">
                    File Content (Text or Expression)
                  </label>
                  <textarea
                    rows={4}
                    value={data.parameters?.content || ''}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        parameters: { ...data.parameters, content: e.target.value },
                      })
                    }
                    placeholder="Content to write or {{$json.data}}..."
                    className="w-full bg-[#0b0d0f] border border-[#262a31] rounded px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-[#262a31] pt-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-2">
            Execution Rules & Safety Guardrails
          </span>

          {/* Require Human Approval */}
          <div className="flex items-center justify-between py-1.5 bg-amber-500/5 border border-amber-500/20 px-2.5 rounded-lg mb-2">
            <div>
              <p className="text-xs text-amber-200 font-medium">Require Human Approval</p>
              <p className="text-[10px] text-amber-400/80">Pause workflow until reviewed</p>
            </div>
            <input
              type="checkbox"
              checked={data.parameters?.requiresApproval || false}
              onChange={(e) =>
                updateNodeData(selectedNode.id, {
                  parameters: { ...data.parameters, requiresApproval: e.target.checked },
                })
              }
              className="accent-amber-500 w-4 h-4 cursor-pointer"
            />
          </div>

          {/* Continue on Error */}
          <div className="flex items-center justify-between py-1.5">
            <div>
              <p className="text-xs text-slate-200 font-medium">Continue on Error</p>
              <p className="text-[10px] text-slate-400">Don't fail the whole workflow</p>
            </div>
            <input
              type="checkbox"
              checked={data.continueOnError || false}
              onChange={(e) =>
                updateNodeData(selectedNode.id, { continueOnError: e.target.checked })
              }
              className="accent-teal-600 w-4 h-4 cursor-pointer"
            />
          </div>

          {/* Retry on Failure */}
          <div className="flex items-center justify-between py-1.5">
            <div>
              <p className="text-xs text-slate-200 font-medium">Auto-Retry on Failure</p>
              <p className="text-[10px] text-slate-400">Retry transient errors</p>
            </div>
            <input
              type="checkbox"
              checked={data.retryOnFailure || false}
              onChange={(e) =>
                updateNodeData(selectedNode.id, { retryOnFailure: e.target.checked })
              }
              className="accent-teal-600 w-4 h-4 cursor-pointer"
            />
          </div>

          {data.retryOnFailure && (
            <div className="mt-2 grid grid-cols-2 gap-2 bg-[#0b0d0f] p-2.5 rounded-lg border border-[#262a31]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Max Retries</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={data.maxRetries || 3}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, { maxRetries: parseInt(e.target.value, 10) })
                  }
                  className="w-full bg-[#13161a] border border-[#262a31] rounded px-2 py-1 text-xs text-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Delay (ms)</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={data.retryDelayMs || 1000}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, { retryDelayMs: parseInt(e.target.value, 10) })
                  }
                  className="w-full bg-[#13161a] border border-[#262a31] rounded px-2 py-1 text-xs text-slate-200"
                />
              </div>
            </div>
          )}

          {/* Timeout */}
          <div className="mt-3">
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Timeout (milliseconds)
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              value={data.timeoutMs || 30000}
              onChange={(e) =>
                updateNodeData(selectedNode.id, { timeoutMs: parseInt(e.target.value, 10) })
              }
              className="w-full bg-[#0b0d0f] border border-[#262a31] rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        {/* Test Node Button */}
        <div className="border-t border-[#262a31] pt-4">
          <button className="w-full py-2 rounded-lg bg-teal-700/20 hover:bg-teal-700/30 border border-teal-600/30 text-teal-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all">
            <Play className="w-3.5 h-3.5 fill-teal-400" />
            <span>Test This Node</span>
          </button>
        </div>
      </div>
    </div>
  );
}
