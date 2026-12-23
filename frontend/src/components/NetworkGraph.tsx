import { useEffect, useMemo } from 'react';
import ReactFlow, {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  Node,
  NodeProps,
  Position,
  useEdgesState,
  useNodesState,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { motion } from 'framer-motion';
import type { GraphEdgeData, GraphNodeData } from '../types';
import { ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';

/* Custom Drag-Lift Node with Source & Target Handles for Directional Edges */
function RudraNode({
  data,
  dragging,
}: NodeProps<{ label: string; state: string; role: string; inBlast: boolean }>) {
  const palette =
    data.state === 'QUARANTINED'
      ? 'border-red-600/80 bg-[#2A1414] text-red-50'
      : data.state === 'HELD'
      ? 'border-amber-600/80 bg-[#292011] text-amber-50'
      : data.state === 'WATCH'
      ? 'border-[#789575] bg-[#1F2920] text-[#E5E8CE]'
      : data.inBlast
      ? 'border-orange-500/80 bg-[#2A1B12] text-orange-50'
      : 'border-[#789575]/60 bg-[#1A221B] text-[#E5E8CE]';

  return (
    <motion.div
      animate={{
        scale: dragging ? 1.06 : 1,
        boxShadow: dragging
          ? '0 16px 30px -8px rgba(0, 0, 0, 0.45)'
          : '0 2px 8px rgba(0, 0, 0, 0.25)',
      }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      className={`px-3 py-2 rounded-xl border min-w-[140px] select-none cursor-grab active:cursor-grabbing relative ${palette}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#789575] !border-2 !border-[#131814]"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] uppercase tracking-wider font-mono opacity-75">{data.role}</span>
        {data.state === 'QUARANTINED' ? (
          <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
        ) : data.state === 'HELD' || data.state === 'WATCH' ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <ShieldCheck className="w-3.5 h-3.5 text-[#9BB898]" />
        )}
      </div>
      <div className="text-xs font-bold mt-0.5 truncate">{data.label}</div>
      <div className="text-[9px] font-mono mt-0.5 opacity-80">
        {data.state === 'QUARANTINED' ? 'QUARANTINED' : data.inBlast ? 'BLAST RADIUS' : data.state}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-[#E5E8CE] !border-2 !border-[#131814]"
      />
    </motion.div>
  );
}

const nodeTypes = { rudraNode: RudraNode };

export function NetworkGraph({
  rawNodes,
  rawEdges,
}: {
  rawNodes: GraphNodeData[];
  rawEdges: GraphEdgeData[];
}) {
  const blastSet = useMemo(() => {
    const s = new Set<string>();
    rawNodes.forEach((n) => n.blast_radius.forEach((b) => s.add(b)));
    return s;
  }, [rawNodes]);

  /* Compute left-to-right topological depth so payment arrows flow cleanly */
  const initialNodes: Node[] = useMemo(() => {
    const depth = new Map<string, number>();
    const inDegree = new Map<string, number>();
    rawNodes.forEach((n) => {
      depth.set(n.id, 0);
      inDegree.set(n.id, 0);
    });
    rawEdges.forEach((e) => {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    });

    // Relax depths along directed edges
    for (let i = 0; i < rawNodes.length; i++) {
      rawEdges.forEach((e) => {
        const dSrc = depth.get(e.source) ?? 0;
        const dTgt = depth.get(e.target) ?? 0;
        if (dTgt <= dSrc) {
          depth.set(e.target, dSrc + 1);
        }
      });
    }

    const colCounts = new Map<number, number>();
    return rawNodes.map((n) => {
      const col = depth.get(n.id) ?? 0;
      const row = colCounts.get(col) ?? 0;
      colCounts.set(col, row + 1);
      return {
        id: n.id,
        type: 'rudraNode',
        position: {
          x: col * 240 + 30,
          y: row * 105 + 30,
        },
        data: {
          label: n.id.replace(/_/g, ' '),
          state: n.state,
          role: n.role,
          inBlast: blastSet.has(n.id),
        },
      };
    });
  }, [rawNodes, rawEdges, blastSet]);

  const initialEdges: Edge[] = useMemo(
    () =>
      rawEdges.map((e, idx) => {
        const isBlocked = e.status === 'BLOCKED';
        const isWarn = e.status === 'WARN';
        const stroke = isBlocked ? '#EF4444' : isWarn ? '#F59E0B' : '#9BB898';
        return {
          id: `e-${e.source}-${e.target}-${idx}`,
          source: e.source,
          target: e.target,
          type: 'smoothstep',
          label: `₹${e.amount.toLocaleString('en-IN')}${isBlocked ? ' · BLOCKED' : ''}`,
          animated: true,
          style: {
            stroke,
            strokeWidth: isBlocked ? 2.6 : 2,
            strokeDasharray: isBlocked ? '6 4' : undefined,
          },
          labelStyle: {
            fill: stroke,
            fontSize: 10,
            fontWeight: 700,
            fontFamily: 'JetBrains Mono, monospace',
          },
          labelBgStyle: {
            fill: '#131814',
            fillOpacity: 0.92,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 18,
            height: 18,
            color: stroke,
          },
        };
      }),
    [rawEdges]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes((prev) => {
      const posMap = new Map(prev.map((p) => [p.id, p.position]));
      return initialNodes.map((n) => ({
        ...n,
        position: posMap.get(n.id) ?? n.position,
      }));
    });
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  return (
    <div className="h-[360px] w-full rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#171E18] overflow-hidden relative">
      {rawNodes.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-[#9BB898] text-xs gap-1.5">
          <span className="font-mono text-[#E5E8CE] font-semibold">GRAPH STANDBY</span>
          <span>Run any scenario above or fire a payment to watch live node topology.</span>
        </div>
      ) : (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.25 }}
        >
          <Background color="#2A352B" gap={22} />
          <Controls className="!bg-[#1D251E] !border-[#354436] !text-[#E5E8CE]" />
        </ReactFlow>
      )}
    </div>
  );
}
