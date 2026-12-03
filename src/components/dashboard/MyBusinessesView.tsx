import React, { useState } from 'react';
import { 
  Briefcase, 
  Plus, 
  Trash2, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  Target, 
  Globe, 
  ChevronRight,
  TrendingUp,
  Layers
} from 'lucide-react';
import { BusinessProject } from '../../types/coFounder';
import { cn } from '../../lib/utils';
import { toast } from 'react-toastify';

interface MyBusinessesViewProps {
  projects: BusinessProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateNewProject: (name: string, industry: string) => void;
  onDeleteProject: (id: string) => void;
  onNavigateToCoFounder: () => void;
  isDark?: boolean;
}

export const MyBusinessesView: React.FC<MyBusinessesViewProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateNewProject,
  onDeleteProject,
  onNavigateToCoFounder,
  isDark = false
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectIndustry, setNewProjectIndustry] = useState('Digital Business & SaaS');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) {
      toast.error('Please enter a business name');
      return;
    }
    onCreateNewProject(newProjectName.trim(), newProjectIndustry);
    setNewProjectName('');
    setShowCreateModal(false);
    toast.success(`Created project "${newProjectName.trim()}"!`);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 text-left">
      {/* Header Banner */}
      <div className={cn(
        "p-6 sm:p-8 rounded-3xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div>
          <div className="inline-flex items-center gap-2 font-bold text-xs uppercase tracking-wider mb-1.5 text-[#FF9B35]">
            <Briefcase size={14} />
            <span>Business Portfolio</span>
          </div>
          <h1 className={cn("text-2xl sm:text-3xl font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
            My Businesses
          </h1>
          <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Manage multiple brands and switch active workspaces across all creative studios. Every workspace syncs securely to your account.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className={cn(
            "px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto whitespace-nowrap",
            isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white shadow-[0_10px_24px_-10px_rgba(23,25,29,0.42)]"
          )}
        >
          <Plus size={16} />
          <span>New Business Workspace</span>
        </button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((proj) => {
          const isActive = proj.id === activeProjectId;
          const isDeleting = confirmDeleteId === proj.id;

          return (
            <div
              key={proj.id}
              className={cn(
                "p-5 rounded-3xl border transition-all text-left flex flex-col justify-between group relative",
                isActive
                  ? isDark
                    ? "bg-zinc-900 border-[#FF9B35] shadow-md ring-1 ring-[#FF9B35]/30"
                    : "bg-white border-[#17191D] shadow-sm ring-1 ring-[#17191D]/10"
                  : isDark
                    ? "bg-zinc-900/70 border-zinc-800 hover:border-zinc-700"
                    : "bg-white border-[#E8E4DC] hover:border-[#FF9B35]/50 hover:shadow-xs"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0",
                    isActive
                      ? "bg-nc-gradient text-white"
                      : isDark ? "bg-zinc-800 text-zinc-200" : "bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D]"
                  )}>
                    {proj.name.slice(0, 2).toUpperCase()}
                  </div>

                  <div className="flex items-center gap-2">
                    {isActive ? (
                      <span className="text-[11px] font-bold text-[#FF9B35] flex items-center gap-1">
                        <CheckCircle2 size={12} /> Active Workspace
                      </span>
                    ) : (
                      <span className={cn("text-[11px] font-medium", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                        Saved Project
                      </span>
                    )}

                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        className="p-1 text-zinc-400 hover:text-rose-500 rounded transition-colors cursor-pointer"
                        title="Delete business"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className={cn(
                  "text-base font-bold transition-colors",
                  isDark ? "text-white group-hover:text-[#FF9B35]" : "text-[#17191D] group-hover:text-[#FF9B35]"
                )}>
                  {proj.name}
                </h3>

                <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  {proj.industry}
                </p>

                {proj.tagline && (
                  <p className={cn("text-[11px] mt-2 italic line-clamp-2", isDark ? "text-zinc-300" : "text-[#52545A]")}>
                    &ldquo;{proj.tagline}&rdquo;
                  </p>
                )}

                <div className={cn(
                  "mt-4 pt-3 border-t flex items-center justify-between text-[11px]",
                  isDark ? "border-zinc-800 text-zinc-400" : "border-[#E8E4DC] text-[#777A80]"
                )}>
                  <span>Workspace Status</span>
                  <span className={cn("font-semibold", isActive ? "text-emerald-500" : isDark ? "text-zinc-300" : "text-[#17191D]")}>
                    {isActive ? 'Selected' : 'Ready to switch'}
                  </span>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className={cn("mt-4 pt-3 border-t flex items-center gap-2", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                {isActive ? (
                  <button
                    type="button"
                    onClick={onNavigateToCoFounder}
                    className={cn(
                      "w-full py-2.5 px-4 rounded-full text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer",
                      isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                    )}
                  >
                    <span>Open AI Co-Founder</span>
                    <ArrowRight size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      toast.info(`Switched active workspace to "${proj.name}"`);
                    }}
                    className={cn(
                      "w-full py-2.5 px-4 rounded-full border text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                      isDark
                        ? "border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
                        : "border-[#E8E4DC] bg-white hover:bg-[#17191D] hover:text-white hover:border-[#17191D] text-[#17191D]"
                    )}
                  >
                    <span>Switch Workspace</span>
                  </button>
                )}
              </div>

              {/* Confirm Delete Banner */}
              {isDeleting && (
                <div className={cn(
                  "absolute inset-0 backdrop-blur-xs rounded-3xl p-4 flex flex-col justify-center items-center text-center gap-2 z-10",
                  isDark ? "bg-zinc-950/95" : "bg-white/95"
                )}>
                  <p className={cn("text-xs font-bold", isDark ? "text-white" : "text-[#17191D]")}>
                    Delete &ldquo;{proj.name}&rdquo;?
                  </p>
                  <p className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    This removes the workspace from your saved project list.
                  </p>
                  <div className="flex gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(proj.id);
                        setConfirmDeleteId(null);
                        toast.success(`Deleted business project.`);
                      }}
                      className="px-3.5 py-1.5 bg-rose-600 text-white rounded-full text-xs font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className={cn(
                        "px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer",
                        isDark ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700" : "bg-[#F8F7F4] text-[#17191D] border border-[#E8E4DC] hover:bg-zinc-100"
                      )}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-md rounded-3xl border shadow-2xl p-6 text-left space-y-4 overflow-hidden relative",
            isDark ? "bg-zinc-900 border-zinc-800 text-zinc-100" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            <div className="absolute top-0 inset-x-0 h-1 bg-nc-gradient" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9B35]">
                New Business Workspace
              </span>
              <h3 className={cn("text-lg font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
                Create a Business Project
              </h3>
              <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Switch between brands cleanly across Brand Kit, Page Architect, and Campaign Studio.
              </p>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className={cn("block text-xs font-semibold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Business Name
                </label>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Lumina Studio, BrightDental, Northstar SaaS..."
                  autoFocus
                  required
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none transition-colors",
                    isDark
                      ? "border-zinc-700 bg-zinc-950 text-white placeholder-zinc-500 focus:border-[#FF9B35]"
                      : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] placeholder-[#777A80] focus:border-[#17191D] focus:bg-white"
                  )}
                />
              </div>

              <div>
                <label className={cn("block text-xs font-semibold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Industry / Archetype
                </label>
                <select
                  value={newProjectIndustry}
                  onChange={(e) => setNewProjectIndustry(e.target.value)}
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer",
                    isDark
                      ? "border-zinc-700 bg-zinc-950 text-white focus:border-[#FF9B35]"
                      : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                  )}
                >
                  <option value="B2B SaaS & Cloud Software">B2B SaaS & Cloud Software</option>
                  <option value="E-Commerce & DTC Brands">E-Commerce & DTC Store</option>
                  <option value="Real Estate & Property Development">Real Estate & Property</option>
                  <option value="Digital Marketing & Growth Agency">Digital Marketing Agency</option>
                  <option value="Coaching, Education & Consulting">Coaching & Consulting</option>
                  <option value="Local Service & Clinic">Local Business & Service</option>
                  <option value="Digital Business & Technology Services">Other Digital Business</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-semibold cursor-pointer",
                    isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4]"
                  )}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={cn(
                    "px-5 py-2 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer",
                    isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  Create Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
