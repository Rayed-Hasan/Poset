import { useCallback } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Panel,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const initialNodes = [
  {
    id: 'trigger-1',
    type: 'input',
    data: {
      label: 'Trigger: Lead Score Increased',
      nodeRole: 'trigger',
      triggerType: 'onLeadScoreIncreased',
    },
    position: { x: 250, y: 25 },
    className: 'bg-main border-2 border-indigo-500 rounded-lg p-4 font-bold text-sm text-text-primary shadow-md',
  },
];

const initialEdges = [];

function buildNodeByType(type, sequence) {
  const id = `${type}-${Date.now()}-${sequence}`;
  const position = {
    x: 120 + (sequence % 3) * 220,
    y: 140 + Math.floor(sequence / 3) * 140,
  };

  if (type === 'condition') {
    return {
      id,
      data: {
        label: `Condition ${sequence}: Lead Score >= 70`,
        nodeRole: 'condition',
        condition: {
          field: 'lead_score',
          operator: 'gte',
          value: 70,
        },
      },
      position,
      className: 'bg-yellow-50 border-2 border-yellow-500 rounded-lg p-4 font-bold text-sm text-yellow-900 shadow-md',
    };
  }

  return {
    id,
    data: {
      label: `Action ${sequence}: Send Slack Alert`,
      nodeRole: 'action',
      actionType: 'slack',
      actionConfig: {},
    },
    position,
    className: 'bg-purple-50 border-2 border-purple-500 rounded-lg p-4 font-bold text-sm text-purple-900 shadow-md',
  };
}

export default function AutomationBuilder({ onSave, onCancel, isSaving = false }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const addNode = useCallback((type) => {
    const sequence = nodes.filter((node) => node.data?.nodeRole === type).length + 1;
    const newNode = buildNodeByType(type, sequence);
    setNodes((currentNodes) => currentNodes.concat(newNode));
  }, [nodes, setNodes]);

  return (
    <div className="fixed inset-0 z-50 bg-shell flex flex-col">
      <div className="h-14 bg-main border-b border-border flex items-center justify-between px-6 shadow-sm">
        <h2 className="font-bold text-text-primary">Workflow Builder</h2>
        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="text-text-secondary hover:text-text-primary font-medium text-sm">Cancel</button>
          <button
            onClick={() => onSave(nodes, edges)}
            disabled={isSaving}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white px-4 py-2 rounded-lg font-bold text-sm shadow-sm"
          >
            {isSaving ? 'Saving...' : 'Save Workflow'}
          </button>
        </div>
      </div>
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          fitView
        >
          <Panel position="top-left" className="bg-main p-4 rounded-xl shadow-lg border border-border flex gap-2">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-text-muted uppercase tracking-widest mb-1">Add Nodes</span>
              <button 
                onClick={() => addNode('condition')}
                className="bg-yellow-100 text-yellow-800 px-3 py-1.5 rounded-md text-xs font-bold border border-yellow-200 hover:bg-yellow-200"
              >
                + Condition
              </button>
              <button 
                onClick={() => addNode('action')}
                className="bg-purple-100 text-purple-800 px-3 py-1.5 rounded-md text-xs font-bold border border-purple-200 hover:bg-purple-200"
              >
                + Action (Slack)
              </button>
            </div>
          </Panel>
          <Controls />
          <MiniMap />
          <Background variant="dots" gap={12} size={1} />
        </ReactFlow>
      </div>
    </div>
  );
}
