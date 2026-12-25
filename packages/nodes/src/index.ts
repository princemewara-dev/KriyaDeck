export * from './expressions/parser.js';
export * from './handlers.js';
export * from './browser.node.js';
export * from './fs.node.js';
export * from './ai.node.js';
export * from './postgres.node.js';

import {
  executeWebhookNode,
  executeScheduleNode,
  executeIfNode,
  executeSetNode,
  executeCodeNode,
  executeHttpNode,
  NodeExecutionContext,
  NodeExecutionResult,
} from './handlers.js';
import { executeBrowserNode } from './browser.node.js';
import { executeFilesystemNode } from './fs.node.js';
import { executeAiAgentNode, executeLlmNode } from './ai.node.js';
import { executePostgresNode } from './postgres.node.js';

export class NodeRegistry {
  private static handlers = new Map<string, (ctx: NodeExecutionContext) => Promise<NodeExecutionResult>>([
    ['trigger.webhook', executeWebhookNode],
    ['trigger.schedule', executeScheduleNode],
    ['trigger.manual', async (ctx) => ({ status: 'SUCCESS', outputData: ctx.inputData || { manual: true } })],
    ['logic.if', executeIfNode],
    ['logic.set', executeSetNode],
    ['data.transform', executeSetNode],
    ['logic.code', executeCodeNode],
    ['data.http', executeHttpNode],
    ['http.request', executeHttpNode],
    ['data.fs', executeFilesystemNode],
    ['data.postgres', executePostgresNode],
    ['ai.agent', executeAiAgentNode],
    ['ai.llm', executeLlmNode],
    ['browser.navigate', executeBrowserNode],
    ['browser.extract', executeBrowserNode],
    ['browser.action', executeBrowserNode],
    ['browser.automate', executeBrowserNode],
  ]);

  static getHandler(type: string) {
    return this.handlers.get(type);
  }

  static get(type: string) {
    const handler = this.handlers.get(type);
    if (!handler) return undefined;
    return {
      execute: handler,
    };
  }

  static registerHandler(type: string, handler: (ctx: NodeExecutionContext) => Promise<NodeExecutionResult>) {
    this.handlers.set(type, handler);
  }
}
