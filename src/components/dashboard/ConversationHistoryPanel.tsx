import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  MessageSquare, 
  Edit2, 
  Trash2, 
  Check, 
  X, 
  Briefcase, 
  Clock, 
  ChevronRight,
  FolderOpen,
  Filter
} from 'lucide-react';
import { ConversationSession, BusinessProject } from '../../types/coFounder';
import { cn } from '../../lib/utils';

interface ConversationHistoryPanelProps {
  conversations: ConversationSession[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  activeProjectName?: string;
  projects?: BusinessProject[];
  selectedProjectFilter?: string;
  onSelectProjectFilter?: (projectId: string) => void;
  isDark?: boolean;
}

export const ConversationHistoryPanel: React.FC<ConversationHistoryPanelProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  activeProjectName,
  projects = [],
  selectedProjectFilter = 'all',
  onSelectProjectFilter,
  isDark = false
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Filter conversations safely
  const filteredConversations = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return (conversations || []).filter(conv => {
      if (!conv) return false;
      const title = (conv.title || '').toLowerCase();
      const projName = (conv.projectName || '').toLowerCase();
      const msgs = Array.isArray(conv.messages) ? conv.messages : [];
      const matchesSearch =
        title.includes(q) ||
        projName.includes(q) ||
        msgs.some(m => (m?.content || '').toLowerCase().includes(q));

      const matchesProject =
        selectedProjectFilter === 'all' ||
        conv.projectId === selectedProjectFilter ||
        projName === selectedProjectFilter.toLowerCase();

      return matchesSearch && matchesProject;
    });
  }, [conversations, searchQuery, selectedProjectFilter]);

  const handleStartRename = (conv: ConversationSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const handleSaveRename = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (editingTitle.trim()) {
      onRenameConversation(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(id);
  };

  const handleConfirmDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteConversation(id);
    setConfirmDeleteId(null);
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours < 1) return 'Just now';
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) return `${diffDays}d ago`;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className={cn(
      "w-72 sm:w-80 h-full border-r flex flex-col shrink-0 select-none text-left transition-colors",
      isDark ? "bg-zinc-950 border-zinc-800 text-zinc-100" : "bg-[#FFFFFF] border-[#E8E4DC] text-[#17191D]"
    )}>
      {/* Top Action Bar */}
      <div className={cn("p-3.5 border-b space-y-2.5", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
        <button
          onClick={onNewChat}
          className={cn(
            "w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer group whitespace-nowrap",
            isDark
              ? "bg-white text-[#17191D] hover:bg-zinc-200"
              : "bg-[#17191D] hover:bg-[#262930] text-white shadow-[0_8px_20px_-10px_rgba(23,25,29,0.45)]"
          )}
        >
          <Plus size={15} className="transition-transform group-hover:rotate-90" />
          <span>New Chat</span>
        </button>

        {/* Search Bar */}
        <div className="relative">
          <Search size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", isDark ? "text-zinc-500" : "text-[#777A80]")} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className={cn(
              "w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none transition-all",
              isDark
                ? "border-zinc-800 bg-zinc-900 text-zinc-100 placeholder-zinc-500 focus:border-[#FF9B35]"
                : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] placeholder-[#777A80] focus:border-[#17191D] focus:bg-white"
            )}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className={cn("absolute right-2.5 top-1/2 -translate-y-1/2", isDark ? "text-zinc-500 hover:text-white" : "text-[#777A80] hover:text-[#17191D]")}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Project Filter if multiple projects exist */}
        {projects.length > 1 && onSelectProjectFilter && (
          <div className={cn("flex items-center gap-1.5 text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            <Filter size={12} />
            <select
              value={selectedProjectFilter}
              onChange={(e) => onSelectProjectFilter(e.target.value)}
              className={cn(
                "bg-transparent border rounded-lg px-2 py-0.5 text-[11px] focus:outline-none cursor-pointer",
                isDark ? "border-zinc-800 text-zinc-200 bg-zinc-900" : "border-[#E8E4DC] text-[#17191D] bg-[#F8F7F4]"
              )}
            >
              <option value="all">All Projects ({conversations.length})</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 custom-scrollbar">
        {filteredConversations.length === 0 ? (
          <div className={cn("p-6 text-center", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            <MessageSquare size={24} className="mx-auto mb-2 opacity-50 text-[#FF9B35]" />
            <p className={cn("text-xs font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>No conversations found</p>
            <p className="text-[11px] mt-0.5">Start a new chat to build your business idea.</p>
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;
            const isDeleting = confirmDeleteId === conv.id;

            return (
              <div
                key={conv.id}
                onClick={() => onSelectConversation(conv.id)}
                className={cn(
                  "p-2.5 rounded-2xl text-xs transition-all cursor-pointer relative group flex flex-col gap-1 border",
                  isActive
                    ? isDark
                      ? "bg-zinc-900 border-[#FF9B35]/40 text-white shadow-2xs"
                      : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] shadow-2xs"
                    : isDark
                      ? "bg-transparent border-transparent hover:border-zinc-800 hover:bg-zinc-900/60 text-zinc-400"
                      : "bg-[#FFFFFF] border-transparent hover:border-[#E8E4DC] hover:bg-[#F8F7F4]/60 text-[#777A80]"
                )}
              >
                {/* Conversation Title & Edit row */}
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  {isEditing ? (
                    <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(conv.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className={cn(
                          "w-full px-2 py-0.5 rounded-lg border text-xs focus:outline-none",
                          isDark ? "border-[#FF9B35] bg-zinc-950 text-white" : "border-[#17191D] bg-white text-[#17191D]"
                        )}
                      />
                      <button
                        onClick={(e) => handleSaveRename(conv.id, e)}
                        className="p-1 rounded text-emerald-600 hover:bg-emerald-50"
                        title="Save"
                      >
                        <Check size={13} />
                      </button>
                      <button
                        onClick={handleCancelRename}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50"
                        title="Cancel"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <MessageSquare
                          size={14}
                          className={cn(
                            "shrink-0",
                            isActive ? "text-[#FF9B35]" : isDark ? "text-zinc-500" : "text-[#777A80]"
                          )}
                        />
                        <span className={cn(
                          "truncate font-medium",
                          isActive
                            ? isDark ? "text-white font-bold" : "text-[#17191D] font-bold"
                            : isDark ? "text-zinc-300" : "text-[#17191D]"
                        )}>
                          {conv.title}
                        </span>
                      </div>

                      {/* Action buttons (Rename / Delete) visible on hover or when active */}
                      <div className={cn(
                        "items-center gap-1 shrink-0",
                        isActive ? "flex" : "hidden group-hover:flex"
                      )}>
                        <button
                          onClick={(e) => handleStartRename(conv, e)}
                          className={cn(
                            "p-1 rounded transition-colors",
                            isDark ? "text-zinc-400 hover:text-[#FF9B35] hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-white"
                          )}
                          title="Rename"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteClick(conv.id, e)}
                          className={cn(
                            "p-1 rounded transition-colors",
                            isDark ? "text-zinc-400 hover:text-rose-400 hover:bg-zinc-800" : "text-[#777A80] hover:text-rose-600 hover:bg-white"
                          )}
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Subtitle with Project Name and Timestamp */}
                <div className={cn("flex items-center justify-between text-[10px] pl-5", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  <span className={cn("truncate max-w-[130px] font-semibold", isActive ? "text-[#FF9B35]" : isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    {conv.projectName || 'Business Project'}
                  </span>
                  <span className="tabular-nums">{formatTimestamp(conv.updatedAt)}</span>
                </div>

                {/* Confirmation banner if deleting */}
                {isDeleting && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1 p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] space-y-1.5"
                  >
                    <p className="font-semibold">Delete this conversation?</p>
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => handleConfirmDelete(conv.id, e)}
                        className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-bold hover:bg-rose-700"
                      >
                        Delete
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-white text-zinc-700 border border-zinc-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Panel Footer */}
      <div className={cn("p-3 border-t flex items-center justify-between text-[11px]", isDark ? "border-zinc-800 text-zinc-400" : "border-[#E8E4DC] text-[#777A80]")}>
        <div className="flex items-center gap-1.5 truncate">
          <Briefcase size={12} className="text-[#FF9B35]" />
          <span className={cn("truncate font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>
            {activeProjectName || 'NovaContentAI'}
          </span>
        </div>
        <span className="text-[10px] font-mono tabular-nums">
          {conversations.length} {conversations.length === 1 ? 'chat' : 'chats'}
        </span>
      </div>
    </div>
  );
};
