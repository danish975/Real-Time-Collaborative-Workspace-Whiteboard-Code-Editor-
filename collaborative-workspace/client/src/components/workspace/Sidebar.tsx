import { useState, useEffect, useRef } from 'react';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { Users, MessageSquare, History, Send, Clock } from 'lucide-react';

interface PresenceUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  isTyping: boolean;
}

interface ChatMsg {
  _id: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

interface Props {
  workspaceId: string;
  onlineUsers: PresenceUser[];
  activeTab: 'members' | 'chat' | 'history';
  onTabChange: (tab: 'members' | 'chat' | 'history') => void;
}

export default function Sidebar({ workspaceId, onlineUsers, activeTab, onTabChange }: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [versions, setVersions] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load chat history
  useEffect(() => {
    const socket = getSocket();
    socket.emit('chat:history', { limit: 50 });
    socket.on('chat:history', (msgs: ChatMsg[]) => {
      setMessages(msgs);
    });
    socket.on('chat:message', (msg: ChatMsg) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => {
      socket.off('chat:history');
      socket.off('chat:message');
    };
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load versions
  useEffect(() => {
    if (activeTab === 'history') {
      api.get(`/workspaces/${workspaceId}/versions?limit=20`).then(({ data }) => {
        setVersions(data.versions || []);
      }).catch(() => {});
    }
  }, [activeTab, workspaceId]);

  const sendMessage = () => {
    if (!chatInput.trim()) return;
    const socket = getSocket();
    socket.emit('chat:send', { content: chatInput }, () => {});
    setChatInput('');
  };

  const formatTime = (d: string) => {
    return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const tabs = [
    { id: 'members' as const, icon: Users, label: 'Members' },
    { id: 'chat' as const, icon: MessageSquare, label: 'Chat' },
    { id: 'history' as const, icon: History, label: 'History' },
  ];

  return (
    <div className="w-80 h-full flex flex-col bg-surface-900/60">
      {/* Tabs */}
      <div className="flex border-b border-surface-700/50 shrink-0">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition ${
              activeTab === id
                ? 'text-brand-400 border-b-2 border-brand-500'
                : 'text-surface-500 hover:text-surface-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'members' && (
          <div className="p-4 space-y-2">
            <p className="text-xs text-surface-500 uppercase tracking-wider mb-3">
              Online — {onlineUsers.length}
            </p>
            {onlineUsers.map((u) => (
              <div key={u.userId} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-surface-800/60 transition">
                <div className="relative">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.userName[0]?.toUpperCase()}
                  </div>
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-surface-900" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate">{u.userName}</p>
                  {u.isTyping && (
                    <p className="text-xs text-brand-400 animate-pulse-soft">typing...</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-8 h-8 text-surface-600 mx-auto mb-2" />
                  <p className="text-sm text-surface-500">No messages yet</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg._id} className="group">
                    <div className="flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-brand-600/30 flex items-center justify-center text-[10px] font-bold text-brand-300 shrink-0 mt-0.5">
                        {msg.userName[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-surface-200">{msg.userName}</span>
                          <span className="text-[10px] text-surface-600">{formatTime(msg.createdAt)}</span>
                        </div>
                        <p className="text-sm text-surface-300 break-words mt-0.5">{msg.content}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="p-4 space-y-2">
            <p className="text-xs text-surface-500 uppercase tracking-wider mb-3">
              Version History
            </p>
            {versions.length === 0 ? (
              <div className="text-center py-8">
                <History className="w-8 h-8 text-surface-600 mx-auto mb-2" />
                <p className="text-sm text-surface-500">No snapshots yet</p>
              </div>
            ) : (
              versions.map((v) => (
                <div key={v._id} className="p-3 rounded-lg bg-surface-800/40 border border-surface-700/30 hover:border-surface-600/50 transition">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-3.5 h-3.5 text-surface-500" />
                    <span className="text-xs font-medium text-surface-300">
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-surface-500">
                    by {v.createdBy?.name || 'Unknown'} · {v.type}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Chat Input */}
      {activeTab === 'chat' && (
        <div className="p-3 border-t border-surface-700/50 shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Type a message..."
              className="flex-1 text-sm bg-surface-800/80 border border-surface-600/50 rounded-lg px-3 py-2 text-surface-200 placeholder-surface-500 focus:outline-none focus:border-brand-500/50"
            />
            <button
              onClick={sendMessage}
              disabled={!chatInput.trim()}
              className="p-2 rounded-lg bg-brand-600 text-white hover:bg-brand-500 transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
