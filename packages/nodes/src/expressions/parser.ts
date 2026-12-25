/**
 * Safe Expression Parser for AutoPilot AI
 * Resolves expressions such as:
 *   {{$json.email}}
 *   {{$json.customer.name}}
 *   {{$node["NodeName"].json.field}}
 *
 * Strictly NO unsafe eval() or Function() constructor calls.
 */

export interface ExpressionContext {
  json: Record<string, any>;
  nodeOutputs?: Record<string, any>;
  variables?: Record<string, any>;
}

const pathPartsCache = new Map<string, string[]>();
const SINGLE_EXPR_REGEX = /^\{\{\s*(.*?)\s*\}\}$/;
const INTERPOLATION_REGEX = /\{\{\s*(.*?)\s*\}\}/g;
const NODE_REGEX = /^\$node(?:\["([^"]+)"\]|\['([^']+)'\]|\.([a-zA-Z0-9_-]+))(.*)$/;

export function getNestedProperty(obj: any, path: string): any {
  if (!obj || typeof obj !== 'object') return undefined;

  let parts = pathPartsCache.get(path);
  if (!parts) {
    // Normalize path like node["Gmail"].json.subject or a.b[0].c
    parts = path
      .replace(/\["([^"]+)"\]/g, '.$1')
      .replace(/\['([^']+)'\]/g, '.$1')
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .filter(Boolean);
    if (pathPartsCache.size < 5000) {
      pathPartsCache.set(path, parts);
    }
  }

  let current = obj;
  for (let i = 0; i < parts.length; i++) {
    if (current === null || current === undefined) return undefined;
    current = current[parts[i]];
  }
  return current;
}

export function evaluateExpression(expr: string, context: ExpressionContext): any {
  const trimmed = expr.trim();

  // If the whole string is an exact expression like `{{$json.user.id}}`
  const singleMatch = trimmed.match(SINGLE_EXPR_REGEX);
  if (singleMatch) {
    return resolveSingleToken(singleMatch[1], context);
  }

  // String interpolation: "Hello {{$json.name}}, your id is {{$json.id}}"
  return expr.replace(INTERPOLATION_REGEX, (_, token) => {
    const val = resolveSingleToken(token, context);
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  });
}

function resolveSingleToken(token: string, context: ExpressionContext): any {
  const cleanToken = token.trim();

  // 1. {{$json.property.subproperty}}
  if (cleanToken.startsWith('$json')) {
    const subpath = cleanToken.slice(5).replace(/^\./, '');
    if (!subpath) return context.json;
    return getNestedProperty(context.json, subpath);
  }

  // 2. {{$node["NodeName"].json.field}} or {{$node.NodeName.json.field}}
  if (cleanToken.startsWith('$node')) {
    const match = cleanToken.match(NODE_REGEX);
    if (match) {
      const nodeName = match[1] || match[2] || match[3];
      const rest = match[4].replace(/^\./, '');

      const nodeOutput = context.nodeOutputs?.[nodeName];
      if (!rest) return nodeOutput;

      if (rest.startsWith('json')) {
        const jsonPath = rest.slice(4).replace(/^\./, '');
        if (!jsonPath) return nodeOutput;
        return getNestedProperty(nodeOutput, jsonPath);
      }
      return getNestedProperty(nodeOutput, rest);
    }
  }

  // 3. {{$var.myVar}} or {{$variables.myVar}}
  if (cleanToken.startsWith('$var.') || cleanToken.startsWith('$variables.')) {
    const varPath = cleanToken.replace(/^\$(?:var|variables)\./, '');
    return getNestedProperty(context.variables || {}, varPath);
  }

  return undefined;
}

/**
 * Deeply resolves any string expressions within an object or array
 */
export function resolveExpressionsInObject<T>(target: T, context: ExpressionContext): T {
  if (typeof target === 'string') {
    // Fast path: if string contains no expression brackets, return immediately in O(1)
    if (!target.includes('{{')) return target;
    return evaluateExpression(target, context) as any;
  }

  if (Array.isArray(target)) {
    return target.map((item) => resolveExpressionsInObject(item, context)) as any;
  }

  if (target !== null && typeof target === 'object') {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(target)) {
      result[key] = resolveExpressionsInObject(value, context);
    }
    return result as any;
  }

  return target;
}
