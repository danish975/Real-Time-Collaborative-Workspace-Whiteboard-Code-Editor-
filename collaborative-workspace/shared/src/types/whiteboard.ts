export enum DrawingTool {
  Pen = 'pen',
  Eraser = 'eraser',
  Rectangle = 'rectangle',
  Circle = 'circle',
  Line = 'line',
  Text = 'text',
  Select = 'select',
}

export interface Point {
  x: number;
  y: number;
}

export interface WhiteboardElement {
  id: string;
  type: DrawingTool;
  points: Point[];
  color: string;
  strokeWidth: number;
  fill?: string;
  text?: string;
  userId: string;
  userName: string;
  timestamp: number;
}

export interface CursorPosition {
  x: number;
  y: number;
  userId: string;
  userName: string;
  color: string;
}

export interface WhiteboardState {
  elements: WhiteboardElement[];
  cursors: Map<string, CursorPosition>;
}
