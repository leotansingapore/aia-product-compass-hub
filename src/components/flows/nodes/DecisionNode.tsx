import { memo, useState } from 'react';
import { Handle, Position, NodeResizer } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { GitBranch } from 'lucide-react';
import { getNodeColors } from '@/utils/flowColorUtils';
import { cn } from '@/lib/utils';
import { InlineNodeEditor } from './InlineNodeEditor';

function DecisionNodeInner({ data, selected, isConnectable }: NodeProps) {
  const { bg, text, handleBorder } = getNodeColors('decisionNode', data.color);
  const opacity = data.opacity ?? 1;
  const shadow = data.shadow !== false;
  const label = data.label || 'Decision';
  // shortcut: long questions drop to 12px so they wrap inside the 110px diamond; past ~30 chars they still need a bigger diamond
  const fontSize = data.fontSize || (label.length > 16 ? 12 : 14);
  const [editing, setEditing] = useState(false);

  const handleClass = '!w-3 !h-3 !bg-white !border-2';
  const size = 110;
  const half = size / 2;
  const points = `${half},0 ${size},${half} ${half},${size} 0,${half}`;

  return (
    <div className="relative" style={{ width: '100%', height: '100%', minWidth: size, minHeight: size, opacity }}>
      <NodeResizer
        isVisible={selected}
        minWidth={size}
        minHeight={size}
        lineStyle={{ borderColor: 'hsl(var(--primary))' }}
        handleStyle={{ borderColor: 'hsl(var(--primary))', backgroundColor: 'white', width: 10, height: 10 }}
      />
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${size} ${size}`}
        preserveAspectRatio="none"
        className="absolute inset-0"
        style={{ filter: shadow ? 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' : undefined }}
      >
        <polygon
          points={points}
          fill={bg}
          stroke={selected ? 'hsl(var(--primary))' : bg}
          strokeWidth={selected ? 3 : 2}
        />
      </svg>

      <div className="absolute inset-0 flex items-center justify-center px-2">
        {/* label sits on the diamond's widest line; the icon floats above it instead of pushing it down */}
        <div className="relative w-full">
        <GitBranch className="absolute bottom-full left-1/2 -translate-x-1/2 mb-0.5 w-3.5 h-3.5 pointer-events-none" style={{ color: text }} />
        {editing ? (
          <InlineNodeEditor
            value={data.label || ''}
            onChange={(val) => data.onLabelChange?.(val)}
            onBlur={() => setEditing(false)}
          />
        ) : (
          <span
            className={cn('font-semibold text-center leading-tight w-full break-words line-clamp-3 cursor-text hover:opacity-80')}
            style={{ color: text, fontSize: `${fontSize}px` }}
            onClick={(e) => { e.stopPropagation(); setEditing(true); }}
            title="Click to edit label"
          >
            {label}
          </span>
        )}
        </div>
      </div>

      {selected && (
        <div
          className="absolute -inset-1.5 rounded-sm ring-2 ring-primary ring-offset-2 ring-offset-background pointer-events-none"
          style={{ transform: 'rotate(45deg)', width: size * 0.72, height: size * 0.72, top: '50%', left: '50%', marginTop: -(size * 0.72) / 2, marginLeft: -(size * 0.72) / 2 }}
        />
      )}

      <Handle type="target" position={Position.Top} isConnectable={isConnectable}
        className={handleClass}
        style={{ top: 0, left: '50%', transform: 'translate(-50%, -50%)', borderColor: handleBorder }} />
      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable}
        className={handleClass}
        style={{ bottom: 0, left: '50%', transform: 'translate(-50%, 50%)', borderColor: handleBorder }} />
      <Handle type="target" position={Position.Left} id="left-target" isConnectable={isConnectable}
        className={handleClass}
        style={{ left: 0, top: '50%', transform: 'translate(-50%, -50%)', borderColor: handleBorder }} />
      <Handle type="source" position={Position.Left} id="left-source" isConnectable={isConnectable}
        className={handleClass}
        style={{ left: 0, top: '50%', transform: 'translate(-50%, -50%)', borderColor: handleBorder }} />
      <Handle type="target" position={Position.Right} id="right-target" isConnectable={isConnectable}
        className={handleClass}
        style={{ right: 0, top: '50%', transform: 'translate(50%, -50%)', borderColor: handleBorder }} />
      <Handle type="source" position={Position.Right} id="right-source" isConnectable={isConnectable}
        className={handleClass}
        style={{ right: 0, top: '50%', transform: 'translate(50%, -50%)', borderColor: handleBorder }} />
    </div>
  );
}

export const DecisionNode = memo(DecisionNodeInner);
