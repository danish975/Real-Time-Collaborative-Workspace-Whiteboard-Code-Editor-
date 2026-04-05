import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Zap, LogOut, Search, Users, Clock, Folder,
  ArrowRight, Copy, X, Hash, Moon, Sun
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import toast from 'react-hot-toast';

interface Workspace {
  _id: string;
  name: string;
  description?: string;
  members: any[];
  inviteCode: string;
  settings: { language: string };
  updatedAt: string;
  createdAt: string;
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      const { data } = await api.get('/workspaces');
      setWorkspaces(data);
    } catch (error) {
      toast.error('Failed to load workspaces');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!createName.trim()) return;
    try {
      const { data } = await api.post('/workspaces', { name: createName, description: createDesc });
      setWorkspaces((prev) => [data, ...prev]);
      setShowCreateModal(false);
      setCreateName('');
      setCreateDesc('');
      toast.success('Workspace created!');
      navigate(`/workspace/${data._id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to create workspace');
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    try {
      const { data } = await api.post('/workspaces/join', { inviteCode: joinCode });
      setWorkspaces((prev) => {
        if (prev.find((w) => w._id === data._id)) return prev;
        return [data, ...prev];
      });
      setShowJoinModal(false);
      setJoinCode('');
      toast.success('Joined workspace!');
      navigate(`/workspace/${data._id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Invalid invite code');
    }
  };

  const filteredWorkspaces = workspaces.filter((w) =>
    w.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (d: string) => {
    const date = new Date(d);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen gradient-bg">
      {/* Header */}
      <header className="sticky top-0 z-40 glass border-b border-surface-700/50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-glow-sm">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-xl font-bold gradient-text">CollabSpace</h1>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={toggleTheme} className="btn-ghost p-2">
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-800/60">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-xs font-bold text-white">
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-sm font-medium text-surface-200 hidden sm:inline">{user?.name}</span>
            </div>
            <button onClick={logout} className="btn-ghost p-2 text-surface-400 hover:text-red-400">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-surface-100">Your Workspaces</h2>
            <p className="text-surface-400 text-sm mt-1">Create, join, and collaborate in real-time</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowJoinModal(true)} className="btn-secondary flex items-center gap-2 text-sm">
              <Hash className="w-4 h-4" /> Join
            </button>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus className="w-4 h-4" /> New Workspace
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workspaces..."
            className="input-field pl-11 max-w-md"
          />
        </div>

        {/* Workspace Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card p-6 animate-pulse">
                <div className="h-5 bg-surface-700 rounded w-3/4 mb-3" />
                <div className="h-4 bg-surface-800 rounded w-1/2 mb-4" />
                <div className="h-8 bg-surface-800 rounded w-full" />
              </div>
            ))}
          </div>
        ) : filteredWorkspaces.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <Folder className="w-16 h-16 text-surface-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-surface-300 mb-2">
              {searchQuery ? 'No matching workspaces' : 'No workspaces yet'}
            </h3>
            <p className="text-surface-500 mb-6">
              {searchQuery ? 'Try adjusting your search' : 'Create your first workspace to get started'}
            </p>
            {!searchQuery && (
              <button onClick={() => setShowCreateModal(true)} className="btn-primary">
                <Plus className="w-4 h-4 inline mr-2" /> Create Workspace
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredWorkspaces.map((ws, index) => (
              <motion.div
                key={ws._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => navigate(`/workspace/${ws._id}`)}
                className="glass-card-hover p-6 cursor-pointer group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-600/30 to-brand-400/10 border border-brand-500/20 flex items-center justify-center">
                    <Folder className="w-5 h-5 text-brand-400" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-surface-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300" />
                </div>

                <h3 className="text-lg font-semibold text-surface-100 mb-1 truncate">{ws.name}</h3>
                {ws.description && (
                  <p className="text-sm text-surface-400 mb-4 line-clamp-2">{ws.description}</p>
                )}

                <div className="flex items-center gap-4 text-xs text-surface-500">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> {ws.members?.length || 1}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {formatDate(ws.updatedAt)}
                  </span>
                  <span className="badge-role ml-auto">{ws.settings?.language || 'javascript'}</span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </main>

      {/* Create Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card p-8 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-surface-100">Create Workspace</h3>
                <button onClick={() => setShowCreateModal(false)} className="btn-ghost p-1.5">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">Name</label>
                  <input
                    type="text"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    className="input-field"
                    placeholder="My Awesome Project"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">Description (optional)</label>
                  <textarea
                    value={createDesc}
                    onChange={(e) => setCreateDesc(e.target.value)}
                    className="input-field resize-none"
                    rows={3}
                    placeholder="What's this workspace about?"
                  />
                </div>
                <button onClick={handleCreate} disabled={!createName.trim()} className="btn-primary w-full">
                  Create Workspace
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Join Modal */}
      <AnimatePresence>
        {showJoinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowJoinModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card p-8 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-surface-100">Join Workspace</h3>
                <button onClick={() => setShowJoinModal(false)} className="btn-ghost p-1.5">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-surface-300 mb-2">Invite Code</label>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="input-field font-mono"
                    placeholder="Enter invite code..."
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
                  />
                </div>
                <button onClick={handleJoin} disabled={!joinCode.trim()} className="btn-primary w-full">
                  Join Workspace
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
