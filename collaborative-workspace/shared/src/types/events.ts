// ============================================
// Socket.io Event Types
// ============================================

export interface PresenceUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  cursor?: { x: number; y: number; context: 'editor' | 'whiteboard' };
  isTyping: boolean;
  lastSeen: Date;
}

export interface TypingIndicator {
  userId: string;
  userName: string;
  isTyping: boolean;
}

// Server → Client events
export interface ServerToClientEvents {
  // Presence
  'presence:update': (users: PresenceUser[]) => void;
  'presence:join': (user: PresenceUser) => void;
  'presence:leave': (userId: string) => void;
  'presence:cursor': (data: { userId: string; cursor: PresenceUser['cursor'] }) => void;

  // Typing
  'typing:update': (data: TypingIndicator) => void;

  // Chat
  'chat:message': (message: ChatMessage) => void;
  'chat:history': (messages: ChatMessage[]) => void;

  // Workspace
  'workspace:memberUpdate': (data: { userId: string; role: string }) => void;
  'workspace:memberJoined': (data: { userId: string; userName: string }) => void;
  'workspace:memberLeft': (data: { userId: string }) => void;

  // Notifications
  'notification': (data: { type: string; message: string }) => void;

  // Version
  'version:saved': (data: { versionId: string; timestamp: Date }) => void;
}

// Client → Server events
export interface ClientToServerEvents {
  // Room management
  'room:join': (data: { workspaceId: string }, callback: (response: { success: boolean; users?: PresenceUser[] }) => void) => void;
  'room:leave': (data: { workspaceId: string }) => void;

  // Presence
  'presence:cursor': (data: { cursor: PresenceUser['cursor'] }) => void;

  // Typing
  'typing:start': () => void;
  'typing:stop': () => void;

  // Chat
  'chat:send': (data: { content: string }, callback: (response: { success: boolean }) => void) => void;
  'chat:history': (data: { limit?: number }) => void;
}

export interface ChatMessage {
  _id: string;
  workspaceId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  createdAt: Date;
}

export interface VersionInfo {
  _id: string;
  workspaceId: string;
  type: 'code' | 'whiteboard' | 'full';
  createdBy: {
    _id: string;
    name: string;
  };
  createdAt: Date;
}
