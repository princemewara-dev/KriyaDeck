import { WorkflowNode, WorkflowConnection } from '@autopilot/shared';

export interface DAGNode {
  id: string;
  node: WorkflowNode;
  dependencies: string[]; // incoming node ids
  dependents: string[];   // outgoing node ids
}

export class DAGResolver {
  private graph = new Map<string, DAGNode>();

  constructor(nodes: WorkflowNode[], connections: WorkflowConnection[]) {
    // Initialize graph entries
    for (const node of nodes) {
      this.graph.set(node.id, {
        id: node.id,
        node,
        dependencies: [],
        dependents: [],
      });
    }

    // Populate dependencies and dependents
    for (const conn of connections) {
      const source = this.graph.get(conn.source);
      const target = this.graph.get(conn.target);

      if (source && target) {
        source.dependents.push(conn.target);
        target.dependencies.push(conn.source);
      }
    }
  }

  /**
   * Topological sort (Kahn's Algorithm) to determine valid execution sequence
   */
  getExecutionOrder(): { order: string[]; hasCycle: boolean } {
    const inDegree = new Map<string, number>();
    for (const [id, node] of this.graph.entries()) {
      inDegree.set(id, node.dependencies.length);
    }

    // Queue nodes with 0 incoming dependencies (e.g. Triggers)
    const queue: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) {
        queue.push(id);
      }
    }

    const order: string[] = [];
    let head = 0;

    while (head < queue.length) {
      const currentId = queue[head++];
      order.push(currentId);

      const node = this.graph.get(currentId);
      if (node) {
        for (const depId of node.dependents) {
          const newDeg = (inDegree.get(depId) || 1) - 1;
          inDegree.set(depId, newDeg);
          if (newDeg === 0) {
            queue.push(depId);
          }
        }
      }
    }

    const hasCycle = order.length !== this.graph.size;
    return { order, hasCycle };
  }

  getNode(id: string): DAGNode | undefined {
    return this.graph.get(id);
  }

  getTriggerNodes(): DAGNode[] {
    return Array.from(this.graph.values()).filter(
      (n) => n.node.data.category === 'trigger' || n.dependencies.length === 0
    );
  }
}
