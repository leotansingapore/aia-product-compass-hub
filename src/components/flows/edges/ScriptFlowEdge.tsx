import { useState, useCallback, useRef, useEffect } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  getBezierPath,
  getStraightPath,
  useReactFlow,
  useStore,
  type EdgeProps,
} from 'reactflow';
import { CONDITION_COLORS } from '@/utils/flowColorUtils';

const DEFAULT_EDGE_COLOR = 'hsl(var(--muted-foreground))';

const LINE_STYLE_DASHARRAY: Record<string, string | undefined> = {
  solid: undefined,
  dashed: '8 4',
  dotted: '2 4',
};

export default function ScriptFlowEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: EdgeProps) {
  const { setEdges } = useReactFlow();
  // The public share view turns selection off; there the chip is a plain label, never an edit button
  const editable = useStore((s) => s.elementsSelectable);
  const [isEditing, setIsEditing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [editValue, setEditValue] = useState(data?.label ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  const condition = data?.condition as string | undefined;
  const label = data?.label as string | undefined;
  const edgeType = (data?.edgeType as string) || 'smoothstep';
  const lineStyle = (data?.lineStyle as string) || 'solid';
  const animated = !!data?.animated;
  const customColor = data?.color as string | undefined;

  // Color priority: custom color > condition color > default
  const edgeColor = customColor || (condition ? CONDITION_COLORS[condition] ?? DEFAULT_EDGE_COLOR : DEFAULT_EDGE_COLOR);

  // Compute dash array from lineStyle (condition-based dashing is fallback)
  const dashArray = lineStyle !== 'solid'
    ? LINE_STYLE_DASHARRAY[lineStyle]
    : (condition === 'no-reply' ? '8 4' : undefined);

  // Select path function based on edgeType
  const pathArgs = { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (edgeType === 'bezier') {
    [edgePath, labelX, labelY] = getBezierPath(pathArgs);
  } else if (edgeType === 'straight') {
    [edgePath, labelX, labelY] = getStraightPath(pathArgs);
  } else {
    [edgePath, labelX, labelY] = getSmoothStepPath({ ...pathArgs, borderRadius: 16 });
  }

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commitLabel = useCallback(() => {
    const trimmed = editValue.trim();
    setEdges((edges) =>
      edges.map((e) =>
        e.id === id ? { ...e, data: { ...e.data, label: trimmed || undefined } } : e
      )
    );
    setIsEditing(false);
  }, [id, editValue, setEdges]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitLabel();
      } else if (e.key === 'Escape') {
        setEditValue(label ?? '');
        setIsEditing(false);
      }
    },
    [commitLabel, label]
  );

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setEdges((edges) => edges.filter((edge) => edge.id !== id));
    },
    [id, setEdges]
  );

  const handleLabelClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setEditValue(label ?? '');
      setIsEditing(true);
    },
    [label]
  );

  const strokeColor = selected ? 'hsl(var(--primary))' : edgeColor;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.5 : 2,
          strokeDasharray: dashArray,
          transition: 'stroke 0.15s ease, stroke-width 0.15s ease',
          animation: animated ? 'flow-dash 0.5s linear infinite' : undefined,
        }}
        markerEnd={markerEnd}
      />

      {/* Wider invisible hit area, drawn after the edge so it gets the hover, not React Flow's own hit path */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ cursor: editable ? 'pointer' : 'default' }}
      />

      {/* Animated dash keyframes (injected once) */}
      {animated && (
        <style>{`
          @keyframes flow-dash {
            to { stroke-dashoffset: -12; }
          }
        `}</style>
      )}

      <EdgeLabelRenderer>
        <div
          className="nodrag nopan"
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
            // above unselected nodes (z 0), which otherwise cover a label whose midpoint lands on them
            zIndex: 1,
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {isEditing ? (
            <input
              ref={inputRef}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={commitLabel}
              onKeyDown={handleKeyDown}
              className="px-1.5 py-0.5 text-[11px] rounded border border-primary bg-background text-foreground outline-none min-w-[48px] max-w-[120px] text-center shadow-sm"
              style={{ width: `${Math.max(48, editValue.length * 7 + 16)}px` }}
            />
          ) : !editable ? (
            label ? (
              <span
                className="px-2 py-0.5 text-[10px] font-medium rounded border shadow-sm select-none whitespace-nowrap"
                style={{
                  backgroundColor: 'hsl(var(--background))',
                  borderColor: condition ? edgeColor : 'hsl(var(--border))',
                  color: condition ? edgeColor : 'hsl(var(--foreground))',
                }}
              >
                {label}
              </span>
            ) : null
          ) : label || isHovered || selected ? (
            <div className="relative flex items-center gap-0.5">
              <button
                onClick={handleLabelClick}
                // flow-export-skip: the empty add-label chip is left out of PNG/PDF exports
                className={`px-2 py-0.5 text-[10px] font-medium rounded border shadow-sm cursor-text select-none whitespace-nowrap${label ? '' : ' flow-export-skip'}`}
                style={{
                  backgroundColor: 'hsl(var(--background))',
                  borderColor: condition ? edgeColor : 'hsl(var(--border))',
                  color: condition ? edgeColor : 'hsl(var(--foreground))',
                }}
                title="Click to edit label"
              >
                {label || (
                  <span
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                    className="italic"
                  >
                    ...
                  </span>
                )}
              </button>

              {isHovered && (
                <button
                  onClick={handleDelete}
                  className="absolute -top-2 -right-2 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold leading-none shadow-sm transition-opacity"
                  style={{
                    backgroundColor: 'hsl(var(--destructive))',
                    color: 'hsl(var(--destructive-foreground))',
                  }}
                  title="Delete connection"
                >
                  x
                </button>
              )}
            </div>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
