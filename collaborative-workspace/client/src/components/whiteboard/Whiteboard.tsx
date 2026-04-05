import { useRef, useEffect, useState, useCallback } from 'react';
import * as Y from 'yjs';
import { Awareness } from 'y-protocols/awareness';
import WhiteboardToolbar from './Toolbar';

interface Props {
  doc: Y.Doc;
  awareness: Awareness;
  onCursorChange?: (pos: { x: number; y: number }) => void;
}

interface DrawElement {
  id: string;
  type: string;
  points: { x: number; y: number }[];
  color: string;
  strokeWidth: number;
  userId: string;
}

type Tool = 'pen' | 'eraser' | 'rectangle' | 'circle' | 'line';

export default function Whiteboard({ doc, awareness, onCursorChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#5c7cfa');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const currentPathRef = useRef<{ x: number; y: number }[]>([]);
  const elementsRef = useRef<DrawElement[]>([]);
  const yArrayRef = useRef<Y.Array<any> | null>(null);

  // Initialize Y.js shared array for whiteboard elements
  useEffect(() => {
    const yArray = doc.getArray('whiteboard');
    yArrayRef.current = yArray;

    // Load existing elements
    elementsRef.current = yArray.toArray();
    redraw();

    // Observe changes from remote users
    const observer = () => {
      elementsRef.current = yArray.toArray();
      redraw();
    };

    yArray.observe(observer);

    return () => {
      yArray.unobserve(observer);
    };
  }, [doc]);

  // Handle canvas resize
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      redraw();
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const resizeObserver = new ResizeObserver(handleResize);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
    };
  }, []);

  // Draw awareness cursors from other users
  useEffect(() => {
    const drawCursors = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Redraw elements first
      redrawElements(ctx);

      // Draw remote cursors
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return;
        const user = state.user;
        const cursor = state.cursor;
        if (!user || !cursor) return;

        // Draw cursor triangle
        ctx.save();
        ctx.fillStyle = user.color || '#888';
        ctx.beginPath();
        ctx.moveTo(cursor.x, cursor.y);
        ctx.lineTo(cursor.x + 4, cursor.y + 14);
        ctx.lineTo(cursor.x + 10, cursor.y + 10);
        ctx.closePath();
        ctx.fill();

        // Draw name label
        ctx.font = '11px Inter, sans-serif';
        ctx.fillStyle = user.color || '#888';
        const textWidth = ctx.measureText(user.name).width;
        const labelX = cursor.x + 12;
        const labelY = cursor.y + 12;

        ctx.fillStyle = user.color || '#333';
        ctx.globalAlpha = 0.9;
        roundRect(ctx, labelX - 2, labelY - 10, textWidth + 8, 16, 4);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#fff';
        ctx.fillText(user.name, labelX + 2, labelY + 2);
        ctx.restore();
      });
    };

    const interval = setInterval(drawCursors, 50);
    return () => clearInterval(interval);
  }, [awareness]);

  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const redrawElements = (ctx: CanvasRenderingContext2D) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw grid pattern
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.08)';
    ctx.lineWidth = 1;
    const gridSize = 30;
    for (let x = 0; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Draw elements
    for (const elem of elementsRef.current) {
      drawElement(ctx, elem);
    }

    // Draw current path
    if (currentPathRef.current.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = tool === 'eraser' ? '#0f172a' : color;
      ctx.lineWidth = tool === 'eraser' ? strokeWidth * 5 : strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const points = currentPathRef.current;
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
    }
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    redrawElements(ctx);
  };

  const drawElement = (ctx: CanvasRenderingContext2D, elem: DrawElement) => {
    if (!elem.points || elem.points.length < 1) return;

    ctx.save();
    ctx.strokeStyle = elem.type === 'eraser' ? '#0f172a' : elem.color;
    ctx.lineWidth = elem.type === 'eraser' ? elem.strokeWidth * 5 : elem.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (elem.type) {
      case 'pen':
      case 'eraser': {
        ctx.beginPath();
        ctx.moveTo(elem.points[0].x, elem.points[0].y);
        for (let i = 1; i < elem.points.length; i++) {
          ctx.lineTo(elem.points[i].x, elem.points[i].y);
        }
        ctx.stroke();
        break;
      }
      case 'line': {
        if (elem.points.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(elem.points[0].x, elem.points[0].y);
          ctx.lineTo(elem.points[1].x, elem.points[1].y);
          ctx.stroke();
        }
        break;
      }
      case 'rectangle': {
        if (elem.points.length >= 2) {
          const x = Math.min(elem.points[0].x, elem.points[1].x);
          const y = Math.min(elem.points[0].y, elem.points[1].y);
          const w = Math.abs(elem.points[1].x - elem.points[0].x);
          const h = Math.abs(elem.points[1].y - elem.points[0].y);
          ctx.strokeRect(x, y, w, h);
        }
        break;
      }
      case 'circle': {
        if (elem.points.length >= 2) {
          const cx = (elem.points[0].x + elem.points[1].x) / 2;
          const cy = (elem.points[0].y + elem.points[1].y) / 2;
          const rx = Math.abs(elem.points[1].x - elem.points[0].x) / 2;
          const ry = Math.abs(elem.points[1].y - elem.points[0].y) / 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  };

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    let clientX: number, clientY: number;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    const pos = getPos(e);
    setIsDrawing(true);
    currentPathRef.current = [pos];
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    const pos = getPos(e);

    // Send cursor position via awareness
    awareness.setLocalStateField('cursor', pos);
    onCursorChange?.(pos);

    if (!isDrawing) return;

    if (tool === 'pen' || tool === 'eraser') {
      currentPathRef.current.push(pos);
    } else {
      // For shapes, keep only start and current point
      currentPathRef.current = [currentPathRef.current[0], pos];
    }
    redraw();
  };

  const handlePointerUp = () => {
    if (!isDrawing || currentPathRef.current.length < 1) {
      setIsDrawing(false);
      return;
    }

    // Add element to Y.js shared array
    const element: DrawElement = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type: tool,
      points: [...currentPathRef.current],
      color,
      strokeWidth,
      userId: 'local',
    };

    yArrayRef.current?.push([element]);

    currentPathRef.current = [];
    setIsDrawing(false);
  };

  const handleClear = () => {
    doc.transact(() => {
      const yArray = yArrayRef.current;
      if (yArray) {
        yArray.delete(0, yArray.length);
      }
    });
  };

  const handleUndo = () => {
    const yArray = yArrayRef.current;
    if (yArray && yArray.length > 0) {
      yArray.delete(yArray.length - 1, 1);
    }
  };

  return (
    <div className="h-full flex flex-col bg-surface-950">
      <WhiteboardToolbar
        tool={tool}
        color={color}
        strokeWidth={strokeWidth}
        onToolChange={setTool}
        onColorChange={setColor}
        onStrokeWidthChange={setStrokeWidth}
        onClear={handleClear}
        onUndo={handleUndo}
      />
      <div ref={containerRef} className="flex-1 relative overflow-hidden cursor-crosshair">
        <canvas
          ref={canvasRef}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          className="absolute inset-0"
        />
      </div>
    </div>
  );
}
