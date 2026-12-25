import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeExecutionContext, NodeExecutionResult } from './handlers.js';
import { resolveExpressionsInObject } from './expressions/parser.js';

// Enforce sandboxed storage directory relative to repository root
const WORKSPACE_SANDBOX_BASE = path.resolve(process.cwd(), 'automation-workspace');

/**
 * Validates that a user-specified path stays strictly inside the WORKSPACE_SANDBOX_BASE.
 * Throws an error on path traversal attempts (e.g. `../../windows/system32`).
 */
function resolveSafePath(userRelativePath: string): string {
  const normalized = path.normalize(userRelativePath || '').replace(/^(\.\.[\/\\])+/, '');
  const absolutePath = path.resolve(WORKSPACE_SANDBOX_BASE, normalized);

  if (!absolutePath.startsWith(WORKSPACE_SANDBOX_BASE)) {
    throw new Error(`Path traversal violation: Access to path "${userRelativePath}" outside sandbox is prohibited.`);
  }

  return absolutePath;
}

export interface FilesystemNodeParams {
  action?: 'read' | 'write' | 'list' | 'delete' | 'exists';
  filePath?: string;
  content?: string;
  encoding?: BufferEncoding;
  createDirectories?: boolean;
}

/**
 * Safe local filesystem node handler with directory jail and guardrails.
 */
export async function executeFilesystemNode(context: NodeExecutionContext): Promise<NodeExecutionResult> {
  const resolvedParams: FilesystemNodeParams = resolveExpressionsInObject(context.parameters, {
    json: context.inputData,
    variables: context.variables,
    nodeOutputs: context.nodeOutputs,
  });

  const action = resolvedParams.action || 'read';
  const rawPath = resolvedParams.filePath || 'output.txt';
  const encoding = resolvedParams.encoding || 'utf-8';

  try {
    // Ensure base sandbox exists
    await fs.mkdir(WORKSPACE_SANDBOX_BASE, { recursive: true });
    const targetPath = resolveSafePath(rawPath);

    switch (action) {
      case 'write': {
        const content = typeof resolvedParams.content === 'object'
          ? JSON.stringify(resolvedParams.content, null, 2)
          : String(resolvedParams.content ?? '');

        // Auto-create parent directories if requested or needed
        await fs.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.writeFile(targetPath, content, { encoding });

        const stat = await fs.stat(targetPath);
        return {
          status: 'SUCCESS',
          outputData: {
            action: 'write',
            path: path.relative(WORKSPACE_SANDBOX_BASE, targetPath),
            bytesWritten: stat.size,
            savedAt: new Date().toISOString(),
          },
        };
      }

      case 'read': {
        const fileContent = await fs.readFile(targetPath, { encoding });
        let parsedJson: any = null;
        try {
          parsedJson = JSON.parse(fileContent);
        } catch {
          // not JSON
        }

        return {
          status: 'SUCCESS',
          outputData: {
            action: 'read',
            path: path.relative(WORKSPACE_SANDBOX_BASE, targetPath),
            content: parsedJson || fileContent,
            raw: fileContent,
          },
        };
      }

      case 'list': {
        const entries = await fs.readdir(targetPath, { withFileTypes: true });
        const items = entries.map((entry) => ({
          name: entry.name,
          isDirectory: entry.isDirectory(),
          isFile: entry.isFile(),
        }));

        return {
          status: 'SUCCESS',
          outputData: {
            action: 'list',
            path: path.relative(WORKSPACE_SANDBOX_BASE, targetPath),
            total: items.length,
            items,
          },
        };
      }

      case 'delete': {
        await fs.rm(targetPath, { recursive: true, force: true });
        return {
          status: 'SUCCESS',
          outputData: {
            action: 'delete',
            path: path.relative(WORKSPACE_SANDBOX_BASE, targetPath),
            deleted: true,
          },
        };
      }

      case 'exists': {
        let exists = false;
        try {
          await fs.access(targetPath);
          exists = true;
        } catch {
          exists = false;
        }

        return {
          status: 'SUCCESS',
          outputData: {
            action: 'exists',
            path: path.relative(WORKSPACE_SANDBOX_BASE, targetPath),
            exists,
          },
        };
      }

      default:
        throw new Error(`Unsupported filesystem action: ${action}`);
    }
  } catch (err: any) {
    return {
      status: 'FAILED',
      error: `Filesystem operation failed (${action}): ${err.message}`,
    };
  }
}
