'use client';

import React, { useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  useReactFlow,
  ReactFlowProvider,
  ConnectionMode,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useWorkflowStore } from '@/stores/workflow-store';
import { CustomWorkflowNode } from './custom-node';

const nodeTypes: any = {
  custom: CustomWorkflowNode,
};

function FlowCanvasInternal() {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addNode,
    selectNode,
  } = useWorkflowStore();

  React.useEffect(() => {
    if (nodes.length > 1) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.25, duration: 400 });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [nodes.length, fitView]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const rawData = event.dataTransfer.getData('application/autopilot-node');
      if (!rawData) return;

      const template = JSON.parse(rawData);
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newId = `${template.type.replace('.', '_')}_${Math.random().toString(36).substring(2, 7)}`;
      addNode({
        id: newId,
        type: 'custom',
        position,
        data: {
          id: newId,
          type: template.type,
          name: template.name,
          description: template.description,
          category: template.category,
          parameters: template.defaultParams || {},
        },
      });
    },
    [screenToFlowPosition, addNode]
  );

  return (
    <div
      ref={reactFlowWrapper}
      className="flex-1 h-full w-full bg-[#0b0d0f] relative overflow-hidden"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <ReactFlow
        nodes={nodes as any}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        onPaneClick={() => selectNode(null)}
        colorMode="dark"
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.2}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={32}
        snapToGrid
        snapGrid={[16, 16]}
        defaultEdgeOptions={{
          animated: true,
          style: { stroke: '#0d9488', strokeWidth: 2 },
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.5}
          color="#262a31"
        />
        <Controls
          position="top-left"
          className="!bg-[#13161a] !border !border-[#262a31] !rounded-lg shadow-xl overflow-hidden"
        />
        <MiniMap
          nodeStrokeWidth={3}
          zoomable
          pannable
          className="!hidden md:!block !bg-[#13161a] !border !border-[#262a31] !rounded-lg shadow-xl"
          nodeColor={(node) => {
            if (node.data?.category === 'trigger') return '#f59e0b';
            if (node.data?.category === 'ai') return '#059669';
            if (node.data?.category === 'logic') return '#3b82f6';
            if (node.data?.category === 'data') return '#10b981';
            return '#0d9488';
          }}
        />
      </ReactFlow>
    </div>
  );
}

export function FlowCanvas() {
  return (
    <ReactFlowProvider>
      <FlowCanvasInternal />
    </ReactFlowProvider>
  );
}
