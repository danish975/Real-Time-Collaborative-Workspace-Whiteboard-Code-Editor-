import {
  Pencil, Eraser, Minus, Square, Circle, Undo2, Trash2
} from 'lucide-react';

type Tool = 'pen' | 'eraser' | 'rectangle' | 'circle' | 'line';

interface Props {
  tool: Tool;
  color: string;
  strokeWidth: number;
  onToolChange: (tool: Tool) => void;
  onColorChange: (color: string) => void;
  onStrokeWidthChange: (width: number) => void;
  onClear: () => void;
  onUndo: () => void;
}

const COLORS = [
  '#5c7cfa', '#ff6b6b', '#51cf66', '#fcc419', '#ff922b',
  '#cc5de8', '#22b8cf', '#ffffff', '#868e96',
];

const tools: { id: Tool; icon: any; label: string }[] = [
  { id: 'pen', icon: Pencil, label: 'Pen' },
  { id: 'eraser', icon: Eraser, label: 'Eraser' },
  { id: 'line', icon: Minus, label: 'Line' },
  { id: 'rectangle', icon: Square, label: 'Rectangle' },
  { id: 'circle', icon: Circle, label: 'Circle' },
];

export default function WhiteboardToolbar({
  tool, color, strokeWidth,
  onToolChange, onColorChange, onStrokeWidthChange,
  onClear, onUndo,
}: Props) {
  return (
    <div className="h-12 flex items-center gap-4 px-4 bg-surface-900/80 border-b border-surface-700/50 shrink-0">
      {/* Tool Buttons */}
      <div className="flex items-center gap-1 bg-surface-800/80 rounded-lg p-1">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => onToolChange(id)}
            title={label}
            className={`p-2 rounded-md transition-all ${
              tool === id
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-surface-400 hover:text-surface-200 hover:bg-surface-700'
            }`}
          >
            <Icon className="w-4 h-4" />
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="w-px h-6 bg-surface-700" />

      {/* Colors */}
      <div className="flex items-center gap-1.5">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => onColorChange(c)}
            className={`w-5 h-5 rounded-full transition-all ${
              color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-surface-900 scale-110' : 'hover:scale-110'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      {/* Divider */}
      <div className="w-px h-6 bg-surface-700" />

      {/* Stroke Width */}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min="1"
          max="20"
          value={strokeWidth}
          onChange={(e) => onStrokeWidthChange(Number(e.target.value))}
          className="w-20 accent-brand-500"
        />
        <span className="text-xs text-surface-500 w-4">{strokeWidth}</span>
      </div>

      {/* Divider */}
      <div className="w-px h-6 bg-surface-700" />

      {/* Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          title="Undo"
          className="p-2 rounded-md text-surface-400 hover:text-surface-200 hover:bg-surface-700 transition"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onClear}
          title="Clear all"
          className="p-2 rounded-md text-surface-400 hover:text-red-400 hover:bg-surface-700 transition"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
