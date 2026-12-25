import vm from 'node:vm';
import { resolveExpressionsInObject } from './expressions/parser.js';

export interface NodeExecutionContext {
  nodeId: string;
  executionId: string;
  inputData: any;
  parameters: Record<string, any>;
  credentials?: Record<string, any>;
  variables?: Record<string, any>;
  nodeOutputs?: Record<string, any>;
}

export interface NodeExecutionResult {
  status: 'SUCCESS' | 'FAILED';
  outputData?: any;
  error?: string;
}

// 1. Webhook Trigger Node
export async function executeWebhookNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const triggerPayload = context.inputData?.trigger || context.inputData || {};
  return {
    status: 'SUCCESS',
    outputData: {
      receivedAt: new Date().toISOString(),
      headers: triggerPayload.headers || {},
      query: triggerPayload.query || {},
      body: triggerPayload.body || {},
      method: triggerPayload.method || 'POST',
    },
  };
}

// 2. Schedule Trigger Node
export async function executeScheduleNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  return {
    status: 'SUCCESS',
    outputData: {
      scheduledAt: new Date().toISOString(),
      cron: context.parameters.cron || '* * * * *',
    },
  };
}

// 3. IF / Else Condition Node
export async function executeIfNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const resolvedParams = resolveExpressionsInObject(context.parameters, {
    json: context.inputData,
    variables: context.variables,
    nodeOutputs: context.nodeOutputs,
  });

  let conditionMet = false;

  // Case A: Boolean condition evaluated directly from expression (e.g. condition: "{{ $json.score > 80 }}")
  if (resolvedParams.condition !== undefined) {
    if (typeof resolvedParams.condition === 'boolean') {
      conditionMet = resolvedParams.condition;
    } else if (typeof resolvedParams.condition === 'string') {
      const condStr = resolvedParams.condition.trim().toLowerCase();
      conditionMet = condStr === 'true' || condStr === '1';
    } else {
      conditionMet = Boolean(resolvedParams.condition);
    }
  } else {
    // Case B: Explicit comparison operators (value1, operator, value2)
    const value1 = resolvedParams.value1 ?? '';
    const operator = resolvedParams.operator || 'equals';
    const value2 = resolvedParams.value2 ?? '';

    switch (operator) {
      case 'equals':
      case '==':
        conditionMet = String(value1) === String(value2);
        break;
      case 'not_equals':
      case '!=':
        conditionMet = String(value1) !== String(value2);
        break;
      case 'contains':
        conditionMet = String(value1).includes(String(value2));
        break;
      case 'greater_than':
      case '>':
        conditionMet = Number(value1) > Number(value2);
        break;
      case 'less_than':
      case '<':
        conditionMet = Number(value1) < Number(value2);
        break;
      case 'is_empty':
        conditionMet = !value1 || (Array.isArray(value1) && value1.length === 0);
        break;
      case 'is_not_empty':
        conditionMet = !!value1 && (!Array.isArray(value1) || value1.length > 0);
        break;
      default:
        conditionMet = Boolean(value1);
    }
  }

  return {
    status: 'SUCCESS',
    outputData: {
      conditionMet,
      branch: conditionMet ? 'true' : 'false',
      evaluated: resolvedParams,
    },
  };
}

// 4. Set Variable Node
export async function executeSetNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const resolvedParams = resolveExpressionsInObject(context.parameters, {
    json: context.inputData,
    variables: context.variables,
    nodeOutputs: context.nodeOutputs,
  });

  const output: Record<string, any> = {};
  if (resolvedParams.data && typeof resolvedParams.data === 'object') {
    Object.assign(output, resolvedParams.data);
  }
  if (resolvedParams.variables && typeof resolvedParams.variables === 'object') {
    Object.assign(output, resolvedParams.variables);
  }
  Object.assign(output, resolvedParams);
  output.updatedAt = new Date().toISOString();

  return {
    status: 'SUCCESS',
    outputData: output,
  };
}

// 5. Code Sandbox Node (Sandboxed JavaScript execution with node:vm)
export async function executeCodeNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const code = context.parameters.code || 'return $input;';

  try {
    const sandbox = {
      $input: context.inputData,
      $params: context.parameters,
      $vars: context.variables || {},
      $json: context.inputData,
      console: {
        log: (...args: any[]) => {},
        warn: (...args: any[]) => {},
        error: (...args: any[]) => {},
      },
    };

    const vmContext = vm.createContext(sandbox);
    const wrappedCode = `(function() { ${code} })()`;
    const script = new vm.Script(wrappedCode);

    // Strict 3-second timeout protection
    const result = script.runInContext(vmContext, { timeout: 3000 });

    return {
      status: 'SUCCESS',
      outputData: result ?? {},
    };
  } catch (err: any) {
    return {
      status: 'FAILED',
      error: `Sandbox execution error: ${err.message}`,
    };
  }
}

// 6. HTTP Request Node
export async function executeHttpNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const resolvedParams = resolveExpressionsInObject(context.parameters, {
    json: context.inputData,
    variables: context.variables,
    nodeOutputs: context.nodeOutputs,
  });

  const url = resolvedParams.url;
  if (!url) {
    return { status: 'FAILED', error: 'Missing target URL in HTTP Request node' };
  }

  const method = (resolvedParams.method || 'GET').toUpperCase();
  const headers = resolvedParams.headers || {};
  let body = resolvedParams.body;

  if (body && typeof body === 'object') {
    body = JSON.stringify(body);
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), resolvedParams.timeoutMs || 15000);

    const res = await fetch(url, {
      method,
      headers,
      body: ['GET', 'HEAD'].includes(method) ? undefined : body,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    let responseData: any;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      responseData = await res.json();
    } else {
      responseData = await res.text();
    }

    return {
      status: res.ok ? 'SUCCESS' : 'FAILED',
      outputData: {
        status: res.status,
        statusText: res.statusText,
        data: responseData,
      },
      error: res.ok ? undefined : `HTTP request returned status ${res.status}`,
    };
  } catch (err: any) {
    return {
      status: 'FAILED',
      error: `HTTP request failed: ${err.message}`,
    };
  }
}
