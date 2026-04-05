import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { authenticateSocket } from '../middleware/auth';
import { User } from '../models/User';
import { Workspace } from '../models/Workspace';
import { ChatMessage } from '../models/ChatMessage';
import { getRedisPub, getRedisSub } from '../config/redis';
import { env } from '../config/env';

// User color palette for presence
const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  '#F1948A', '#82E0AA', '#F8C471', '#AED6F1', '#D7BDE2',
];

interface OnlineUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  socketId: string;
  workspaceId: string;
  cursor?: { x: number; y: number; context: 'editor' | 'whiteboard' };
  isTyping: boolean;
}

const onlineUsers = new Map<string, OnlineUser>();

export function initializeSocket(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Redis adapter for horizontal scaling
  try {
    const pubClient = getRedisPub();
    const subClient = getRedisSub();
    io.adapter(createAdapter(pubClient, subClient) as any);
    console.log('✅ Socket.io Redis adapter connected');
  } catch (error) {
    console.warn('⚠️ Socket.io running without Redis adapter (single-instance mode)');
  }

  // Authentication middleware
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }

    const decoded = await authenticateSocket(token as string);
    if (!decoded) {
      return next(new Error('Invalid token'));
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return next(new Error('User not found'));
    }

    (socket as any).userId = decoded.userId;
    (socket as any).userName = user.name;
    (socket as any).userAvatar = user.avatar;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const userId = (socket as any).userId as string;
    const userName = (socket as any).userName as string;
    const userAvatar = (socket as any).userAvatar as string | undefined;

    console.log(`👤 User connected: ${userName} (${userId})`);

    // ============================================
    // Room Management
    // ============================================
    socket.on('room:join', async (data: { workspaceId: string }, callback) => {
      try {
        const { workspaceId } = data;

        // Verify membership
        const workspace = await Workspace.findById(workspaceId);
        if (!workspace) {
          return callback({ success: false, error: 'Workspace not found' });
        }

        const isMember = workspace.members.some(
          (m) => m.userId.toString() === userId
        );
        if (!isMember) {
          return callback({ success: false, error: 'Not a member' });
        }

        // Leave any previous rooms
        const prevUser = onlineUsers.get(userId);
        if (prevUser && prevUser.workspaceId !== workspaceId) {
          socket.leave(`workspace:${prevUser.workspaceId}`);
          onlineUsers.delete(userId);
          io.to(`workspace:${prevUser.workspaceId}`).emit('presence:leave', userId);
        }

        // Join room
        socket.join(`workspace:${workspaceId}`);

        const colorIndex = Array.from(onlineUsers.values()).filter(
          (u) => u.workspaceId === workspaceId
        ).length % COLORS.length;

        const onlineUser: OnlineUser = {
          userId,
          userName,
          userAvatar,
          color: COLORS[colorIndex],
          socketId: socket.id,
          workspaceId,
          isTyping: false,
        };

        onlineUsers.set(userId, onlineUser);

        // Notify others
        socket.to(`workspace:${workspaceId}`).emit('presence:join', {
          userId,
          userName,
          userAvatar,
          color: onlineUser.color,
          isTyping: false,
          lastSeen: new Date(),
        });

        // Send current online users to the joining user
        const roomUsers = Array.from(onlineUsers.values())
          .filter((u) => u.workspaceId === workspaceId)
          .map((u) => ({
            userId: u.userId,
            userName: u.userName,
            userAvatar: u.userAvatar,
            color: u.color,
            cursor: u.cursor,
            isTyping: u.isTyping,
            lastSeen: new Date(),
          }));

        callback({ success: true, users: roomUsers });
      } catch (error) {
        console.error('Room join error:', error);
        callback({ success: false, error: 'Server error' });
      }
    });

    socket.on('room:leave', (data: { workspaceId: string }) => {
      socket.leave(`workspace:${data.workspaceId}`);
      onlineUsers.delete(userId);
      io.to(`workspace:${data.workspaceId}`).emit('presence:leave', userId);
    });

    // ============================================
    // Presence: Cursor
    // ============================================
    socket.on('presence:cursor', (data: { cursor: OnlineUser['cursor'] }) => {
      const user = onlineUsers.get(userId);
      if (!user) return;

      user.cursor = data.cursor;

      socket.to(`workspace:${user.workspaceId}`).emit('presence:cursor', {
        userId,
        cursor: data.cursor,
      });
    });

    // ============================================
    // Typing Indicators
    // ============================================
    socket.on('typing:start', () => {
      const user = onlineUsers.get(userId);
      if (!user) return;
      user.isTyping = true;
      socket.to(`workspace:${user.workspaceId}`).emit('typing:update', {
        userId,
        userName,
        isTyping: true,
      });
    });

    socket.on('typing:stop', () => {
      const user = onlineUsers.get(userId);
      if (!user) return;
      user.isTyping = false;
      socket.to(`workspace:${user.workspaceId}`).emit('typing:update', {
        userId,
        userName,
        isTyping: false,
      });
    });

    // ============================================
    // Chat
    // ============================================
    socket.on('chat:send', async (data: { content: string }, callback) => {
      try {
        const user = onlineUsers.get(userId);
        if (!user) {
          return callback({ success: false });
        }

        const message = new ChatMessage({
          workspaceId: user.workspaceId,
          userId,
          userName,
          userAvatar,
          content: data.content.slice(0, 5000), // Sanitize length
        });
        await message.save();

        io.to(`workspace:${user.workspaceId}`).emit('chat:message', {
          _id: message._id.toString(),
          workspaceId: user.workspaceId,
          userId,
          userName,
          userAvatar,
          content: message.content,
          createdAt: message.createdAt,
        });

        callback({ success: true });
      } catch (error) {
        console.error('Chat send error:', error);
        callback({ success: false });
      }
    });

    socket.on('chat:history', async (data: { limit?: number }) => {
      try {
        const user = onlineUsers.get(userId);
        if (!user) return;

        const messages = await ChatMessage.find({ workspaceId: user.workspaceId })
          .sort({ createdAt: -1 })
          .limit(data.limit || 50)
          .lean();

        socket.emit('chat:history', messages.reverse());
      } catch (error) {
        console.error('Chat history error:', error);
      }
    });

    // ============================================
    // Disconnect
    // ============================================
    socket.on('disconnect', () => {
      const user = onlineUsers.get(userId);
      if (user) {
        io.to(`workspace:${user.workspaceId}`).emit('presence:leave', userId);
        onlineUsers.delete(userId);
      }
      console.log(`👤 User disconnected: ${userName}`);
    });
  });

  return io;
}
