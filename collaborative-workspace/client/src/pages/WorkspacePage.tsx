import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { getSocket, disconnectSocket } from '../lib/socket';
import { createYjsConnection } from '../lib/yjs';
import CollaborativeEditor from '../components/editor/CollaborativeEditor';
import RunCode from '../components/editor/RunCode';
import Whiteboard from '../components/whiteboard/Whiteboard';
import Sidebar from '../components/workspace/Sidebar';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Code, PenTool, Users, MessageSquare, ChevronLeft,
  ChevronRight, Copy, Settings, History, Play, Zap, Share2,
  Maximize2, Minimize2
} from 'lucide-react';
import toast from 'react-hot-toast';

interface PresenceUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  isTyping: boolean;
  cursor?: { x: number; y: number; context: string };
}

type ViewMode = 'editor' | 'whiteboard' | 'split';

export default function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, getAccessToken } = useAuth();

  const [workspace, setWorkspace] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'members' | 'chat' | 'history'>('members');
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [showRunCode, setShowRunCode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const yjsRef = useRef<ReturnType<typeof createYjsConnection> | null>(null);
  const socketRef = useRef<ReturnType<typeof getSocket> | null>(null);

  // Fetch workspace data
  useEffect(() => {
    const fetchWorkspace = async () => {
      try {
        const { data } = await api.get(`/workspaces/${id}`);
        setWorkspace(data);
      } catch (error) {
        toast.error('Failed to load workspace');
        navigate('/dashboard');
      } finally {
        setIsLoading(false);
      }
    };
    fetchWorkspace();
  }, [id, navigate]);

  // Connect Socket.io and Y.js
  useEffect(() => {
    if (!id || !user || !workspace) return;

    // Socket.io connection
    const socket = getSocket();
    socketRef.current = socket;

    socket.emit('room:join', { workspaceId: id }, (response: any) => {
      if (response.success) {
        setOnlineUsers(response.users || []);
      }
    });

    socket.on('presence:join', (u: PresenceUser) => {
      setOnlineUsers((prev) => {
        if (prev.find((p) => p.userId === u.userId)) return prev;
        return [...prev, u];
      });
    });

    socket.on('presence:leave', (userId: string) => {
      setOnlineUsers((prev) => prev.filter((p) => p.userId !== userId));
    });

    socket.on('presence:cursor', (data: { userId: string; cursor: any }) => {
      setOnlineUsers((prev) =>
        prev.map((u) => (u.userId === data.userId ? { ...u, cursor: data.cursor } : u))
      );
    });

    socket.on('typing:update', (data: { userId: string; isTyping: boolean }) => {
      setOnlineUsers((prev) =>
        prev.map((u) => (u.userId === data.userId ? { ...u, isTyping: data.isTyping } : u))
      );
    });

    // Y.js connection
    const myColor = '#5c7cfa';
    const yjs = createYjsConnection(id, user.name, myColor);
    yjsRef.current = yjs;

    return () => {
      socket.emit('room:leave', { workspaceId: id });
      socket.off('presence:join');
      socket.off('presence:leave');
      socket.off('presence:cursor');
      socket.off('typing:update');
      yjs.destroy();
    };
  }, [id, user, workspace]);

  const handleCopyInvite = async () => {
    try {
      const { data } = await api.get(`/workspaces/${id}/invite`);
      await navigator.clipboard.writeText(data.inviteCode);
      toast.success('Invite code copied!');
    } catch {
      toast.error('Failed to copy invite code');
    }
  };

  const handleSaveSnapshot = async () => {
    try {
      await api.post(`/workspaces/${id}/versions`);
      toast.success('Snapshot saved!');
    } catch {
      toast.error('Failed to save snapshot');
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center gradient-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
          <p className="text-surface-400 text-sm">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-surface-950 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 flex items-center justify-between px-4 glass border-b border-surface-700/50 shrink-0 z-30">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost p-2" title="Back to dashboard">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-white" />
            </div>
            <h1 className="text-sm font-semibold text-surface-100 truncate max-w-[200px]">
              {workspace?.name}
            </h1>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-1 bg-surface-800/80 rounded-lg p-1">
          <button
            onClick={() => setViewMode('editor')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-all ${
              viewMode === 'editor' ? 'bg-brand-600 text-white shadow-sm' : 'text-surface-400 hover:text-surface-200'
            }`}
          >
            <Code className="w-3.5 h-3.5" /> Editor
          </button>
          <button
            onClick={() => setViewMode('split')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-all ${
              viewMode === 'split' ? 'bg-brand-600 text-white shadow-sm' : 'text-surface-400 hover:text-surface-200'
            }`}
          >
            Split
          </button>
          <button
            onClick={() => setViewMode('whiteboard')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-all ${
              viewMode === 'whiteboard' ? 'bg-brand-600 text-white shadow-sm' : 'text-surface-400 hover:text-surface-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Board
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Online users */}
          <div className="flex items-center -space-x-2 mr-2">
            {onlineUsers.slice(0, 5).map((u) => (
              <div
                key={u.userId}
                className="w-7 h-7 rounded-full border-2 border-surface-950 flex items-center justify-center text-[10px] font-bold text-white"
                style={{ backgroundColor: u.color }}
                title={u.userName}
              >
                {u.userName[0]?.toUpperCase()}
              </div>
            ))}
            {onlineUsers.length > 5 && (
              <div className="w-7 h-7 rounded-full border-2 border-surface-950 bg-surface-700 flex items-center justify-center text-[10px] font-medium text-surface-300">
                +{onlineUsers.length - 5}
              </div>
            )}
          </div>

          <button onClick={handleCopyInvite} className="btn-ghost p-2" title="Copy invite code">
            <Share2 className="w-4 h-4" />
          </button>
          <button onClick={() => setShowRunCode(!showRunCode)} className="btn-ghost p-2" title="Run code">
            <Play className="w-4 h-4" />
          </button>
          <button onClick={handleSaveSnapshot} className="btn-ghost p-2" title="Save snapshot">
            <History className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="btn-ghost p-2"
            title="Toggle sidebar"
          >
            {sidebarOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Editor / Whiteboard Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex overflow-hidden">
            {/* Code Editor */}
            {(viewMode === 'editor' || viewMode === 'split') && (
              <div className={`${viewMode === 'split' ? 'w-1/2 border-r border-surface-700/50' : 'w-full'} overflow-hidden`}>
                {yjsRef.current && (
                  <CollaborativeEditor
                    doc={yjsRef.current.doc}
                    provider={yjsRef.current.provider}
                    language={workspace?.settings?.language || 'javascript'}
                    onCursorChange={(pos) => {
                      socketRef.current?.emit('presence:cursor', {
                        cursor: { ...pos, context: 'editor' },
                      });
                    }}
                  />
                )}
              </div>
            )}

            {/* Whiteboard */}
            {(viewMode === 'whiteboard' || viewMode === 'split') && (
              <div className={`${viewMode === 'split' ? 'w-1/2' : 'w-full'} overflow-hidden`}>
                {yjsRef.current && (
                  <Whiteboard
                    doc={yjsRef.current.doc}
                    awareness={yjsRef.current.provider.awareness}
                    onCursorChange={(pos) => {
                      socketRef.current?.emit('presence:cursor', {
                        cursor: { ...pos, context: 'whiteboard' },
                      });
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Run Code Panel */}
          <AnimatePresence>
            {showRunCode && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 250 }}
                exit={{ height: 0 }}
                className="border-t border-surface-700/50 overflow-hidden"
              >
                <RunCode language={workspace?.settings?.language || 'javascript'} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: 320 }}
              exit={{ width: 0 }}
              className="border-l border-surface-700/50 overflow-hidden shrink-0"
            >
              <Sidebar
                workspaceId={id!}
                onlineUsers={onlineUsers}
                activeTab={sidebarTab}
                onTabChange={setSidebarTab}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
