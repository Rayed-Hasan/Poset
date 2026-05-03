import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Settings2, Users, ShieldAlert, KeyRound, 
  Mail, Zap, CheckCircle2, UserPlus, 
  Trash2, Copy, Loader2, AlertTriangle, Building2, Lock, Brain, Plus, X,
  Activity, RefreshCw
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { 
  useWorkspace, useUpdateWorkspace, useDeleteWorkspace,
  useWorkspaceMembers, useInviteMember, useRemoveMember,
  useUpdateMemberRole, useWorkspaceInvites, useCreateWorkspaceInvite, useRevokeWorkspaceInvite,
  useBots, useUpdateBot,
  useWorkspaceFeatureFlags, useUpdateWorkspaceFeatureFlags,
  useRetryHealth
} from '../../hooks/useApi';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const { data: workspace, isLoading: wsLoading } = useWorkspace();
  const { mutate: updateWorkspace, isPending: isUpdatingWs } = useUpdateWorkspace();
  const { mutate: deleteWorkspace, isPending: isDeletingWs } = useDeleteWorkspace();
  const { data: featureFlags, isLoading: featureFlagsLoading } = useWorkspaceFeatureFlags();
  const { mutate: updateFeatureFlags, isPending: isUpdatingFeatureFlags } = useUpdateWorkspaceFeatureFlags();
  const { logout } = useAuthStore();
  
  const [wsName, setWsName] = useState('');
  const normalizedPlan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');
  const hasScaleApiAccess = normalizedPlan === 'scale';
  
  // Update local state when workspace data loads
  useEffect(() => {
    if (workspace?.name && !wsName) setWsName(workspace.name);
  }, [workspace, wsName]);

  const handleUpdateWs = () => {
    if (!wsName.trim() || wsName === workspace?.name) return;
    updateWorkspace({ name: wsName.trim() });
  };

  const handleDeleteWs = () => {
    const confirmName = prompt(`To delete this workspace, please type its name: "${workspace?.name}"`);
    if (confirmName !== workspace?.name) {
      if (confirmName !== null) toast.error("Workspace name did not match.");
      return;
    }
    
    deleteWorkspace(workspace.id, {
      onSuccess: () => {
        toast.success("Workspace deleted.");
        logout(); // Force logout/redirect to onboarding since they have no workspace now
      }
    });
  };

  const menuItems = [
    { id: 'general', label: 'General Configuration', icon: Settings2 },
    { id: 'experience', label: 'Experience Mode', icon: Zap },
    { id: 'guardrails', label: 'AI Guardrails', icon: Brain },
    { id: 'team', label: 'Team Members', icon: Users },
    { id: 'api', label: 'Developer API Keys', icon: KeyRound, lockedToScale: true },
    { id: 'developer_logs', label: 'Developer / Logs', icon: Activity },
    { id: 'danger', label: 'Danger Zone', icon: ShieldAlert, danger: true },
  ];

  if (wsLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-main" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr]">
          <div className="h-64 animate-pulse rounded-xl border border-border bg-white" />
          <div className="h-72 animate-pulse rounded-xl border border-border bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up pb-16">
      <div className="mb-10">
        <h1 className="text-[24px] font-bold text-text-primary tracking-[-0.6px] mb-1 font-inter">Workspace Engine</h1>
        <p className="text-[13.5px] text-text-muted font-medium">
          Manage your organizational infrastructure, security protocols, and engineering access.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-10 items-start">
        {/* Left Sidebar */}
        <div className="w-full md:w-[240px] shrink-0 sticky top-8 space-y-6">
          <div className="space-y-1">
             {menuItems.map((item) => (
               <button 
                 key={item.id}
                 onClick={() => setActiveTab(item.id)}
                 className={cn(
                   "w-full text-left px-3.5 py-2.5 rounded-[10px] text-[13px] font-bold flex items-center gap-3 transition-all relative group",
                   activeTab === item.id 
                     ? (item.danger ? "text-accent-red-text bg-accent-red-bg/50" : "text-text-primary bg-white shadow-sm border-[0.5px] border-border")
                     : (item.danger ? "text-accent-red-text/60 hover:text-accent-red-text hover:bg-accent-red-bg/30" : "text-text-muted hover:text-text-primary hover:bg-white/60")
                 )}
               >
                 <item.icon size={16} strokeWidth={activeTab === item.id ? 2.5 : 2} />
                 {item.label}
                 {item.lockedToScale && !hasScaleApiAccess && (
                   <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-main px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-text-muted">
                     <Lock size={10} /> Scale
                   </span>
                 )}
                 {activeTab === item.id && !item.danger && (
                   <motion.div layoutId="active-pill" className="absolute left-0 w-1 h-4 bg-text-primary rounded-r-full" />
                 )}
               </button>
             ))}
          </div>
          
          <div className="p-4 bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 rounded-[14px] hidden md:block">
             <div className="flex items-center gap-2 mb-2">
                <Zap size={14} className="text-accent-purp-text" />
                <span className="text-[10px] font-bold text-accent-purp-text uppercase tracking-wider">Plan: {workspace?.plan || 'Starter'}</span>
             </div>
             <p className="text-[11px] text-text-secondary leading-relaxed font-bold">
               Professional instance active. All security protocols operational.
             </p>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 w-full max-w-[640px]">
           <AnimatePresence mode="wait">
             <motion.div
               key={activeTab}
               initial={{ opacity: 0, x: 10 }}
               animate={{ opacity: 1, x: 0 }}
               exit={{ opacity: 0, x: -10 }}
               transition={{ duration: 0.2 }}
             >
               {activeTab === 'general' && (
                 <div className="space-y-6">
                    <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
                      <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
                        <Building2 size={20} className="text-text-muted" />
                        <div>
                          <h2 className="text-[15px] font-bold text-text-primary mb-1">Corporate Identity</h2>
                          <p className="text-[12.5px] text-text-muted font-medium">Update your workspace's baseline variables.</p>
                        </div>
                      </div>
                      
                      <div className="p-6 space-y-5">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Workspace Name</label>
                          <input 
                             type="text" 
                             value={wsName || workspace?.name || ''} 
                             onChange={(e) => setWsName(e.target.value)}
                             className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-xs"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Workspace Slug (Read Only)</label>
                          <input 
                             type="text" 
                             readOnly
                             value={workspace?.slug || ''} 
                             className="w-full bg-main/10 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-mono text-text-muted cursor-not-allowed"
                          />
                        </div>
                      </div>

                      <div className="px-6 py-4 bg-main/5 border-t-[0.5px] border-sb flex justify-between items-center">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-accent-green-text">
                        </div>
                        <button 
                          onClick={handleUpdateWs}
                          disabled={isUpdatingWs || !wsName || wsName === workspace?.name}
                          className="px-5 py-2 bg-text-primary text-shell text-[12.5px] font-bold rounded-[10px] hover:bg-[#2a2a2a] transition-all active:scale-[0.98] shadow-md disabled:opacity-50"
                        >
                          {isUpdatingWs ? <Loader2 size={16} className="animate-spin" /> : 'Deploy Changes'}
                        </button>
                      </div>
                    </div>
                 </div>
               )}

               {activeTab === 'guardrails' && <GuardrailsTab />}

               {activeTab === 'experience' && (
                 <ExperienceModeTab
                   workspace={workspace}
                   featureFlags={featureFlags}
                   isLoading={featureFlagsLoading}
                   isSaving={isUpdatingFeatureFlags}
                   onSave={(payload) => updateFeatureFlags(payload)}
                 />
               )}

               {activeTab === 'team' && <TeamMembersTab workspace={workspace} />}

               {activeTab === 'api' && <ApiKeysTab workspacePlan={workspace?.plan} />}

               {activeTab === 'developer_logs' && <DeveloperLogsTab />}

               {activeTab === 'danger' && (
                 <div className="space-y-6">
                    <div className="bg-white border-[0.5px] border-accent-red-text/20 rounded-[14px] overflow-hidden shadow-sm">
                      <div className="p-6 border-b-[0.5px] border-accent-red-bg bg-accent-red-bg/10 flex items-center gap-3">
                        <AlertTriangle size={20} className="text-accent-red-text" />
                        <div>
                          <h2 className="text-[15px] font-bold text-accent-red-text mb-1">Administrative Override</h2>
                          <p className="text-[12.5px] text-text-muted font-medium">Critical workspace operations. Actions taken here are irreversible.</p>
                        </div>
                      </div>
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between p-4 bg-accent-red-bg/20 rounded-[12px] border-[0.5px] border-accent-red-text/10">
                          <div>
                            <p className="text-[13px] font-bold text-text-primary mb-0.5">Decommission Instance</p>
                            <p className="text-[11.5px] text-text-muted font-medium">Delete this entire workspace and all associated data.</p>
                          </div>
                          <button 
                            onClick={handleDeleteWs}
                            disabled={isDeletingWs || workspace?.user_role !== 'admin'}
                            className="px-4 py-2 bg-accent-red-text text-white text-[12px] font-bold rounded-[8px] hover:opacity-90 transition-all shadow-md disabled:opacity-50"
                          >
                            Delete Workspace
                          </button>
                        </div>
                        {workspace?.user_role !== 'admin' && (
                           <p className="text-[11px] text-accent-red-text font-bold">Only administrators can delete the workspace.</p>
                        )}
                      </div>
                    </div>
                 </div>
               )}
             </motion.div>
           </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function ExperienceModeTab({ workspace, featureFlags, isLoading, isSaving, onSave }) {
  const isAdmin = workspace?.user_role === 'admin';
  const currentMode = featureFlags?.concierge_enabled ? 'concierge' : 'self_serve';
  const [selectedMode, setSelectedMode] = useState(currentMode);

  useEffect(() => {
    setSelectedMode(currentMode);
  }, [currentMode]);

  const hasChanges = selectedMode !== currentMode;

  const handleSave = () => {
    onSave({
      concierge_enabled: selectedMode === 'concierge',
      self_serve_enabled: selectedMode === 'self_serve',
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
        <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
          <Zap size={20} className="text-text-muted" />
          <div>
            <h2 className="text-[15px] font-bold text-text-primary mb-1">Workspace Experience Mode</h2>
            <p className="text-[12.5px] text-text-muted font-medium">
              Control whether this workspace runs self-serve setup or concierge-assisted onboarding.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {isLoading ? (
            <div className="inline-flex items-center gap-2 text-[12px] font-bold text-text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading workspace feature flags...
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSelectedMode('self_serve')}
                className={cn(
                  'w-full rounded-[12px] border p-4 text-left transition-all',
                  selectedMode === 'self_serve'
                    ? 'border-text-primary bg-main/20 shadow-sm'
                    : 'border-border bg-white hover:bg-main/10'
                )}
              >
                <p className="text-[13px] font-bold text-text-primary">Self-Serve Mode</p>
                <p className="mt-1 text-[12px] font-medium text-text-muted">
                  Workspace members can connect channels, upload knowledge, and complete onboarding directly.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('concierge')}
                className={cn(
                  'w-full rounded-[12px] border p-4 text-left transition-all',
                  selectedMode === 'concierge'
                    ? 'border-text-primary bg-main/20 shadow-sm'
                    : 'border-border bg-white hover:bg-main/10'
                )}
              >
                <p className="text-[13px] font-bold text-text-primary">Concierge Mode</p>
                <p className="mt-1 text-[12px] font-medium text-text-muted">
                  Self-serve setup is disabled and onboarding is expected to run with Velora team assistance.
                </p>
              </button>

              <div className="rounded-[12px] border border-border bg-main/20 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Current Live Mode</p>
                <p className="mt-1 text-[13px] font-bold text-text-primary">
                  {currentMode === 'concierge' ? 'Concierge' : 'Self-Serve'}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 bg-main/5 border-t-[0.5px] border-sb flex items-center justify-between">
          <p className="text-[11px] font-medium text-text-muted">
            {isAdmin
              ? 'Only admins can change onboarding mode for this workspace.'
              : 'Admin permission required to change onboarding mode.'}
          </p>
          <button
            onClick={handleSave}
            disabled={isLoading || isSaving || !hasChanges || !isAdmin}
            className="px-5 py-2 bg-text-primary text-shell text-[12.5px] font-bold rounded-[10px] hover:bg-[#2a2a2a] transition-all active:scale-[0.98] shadow-md disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : 'Save Mode'}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatRetryAge(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return 'fresh';
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function DeveloperLogsTab() {
  const [limit, setLimit] = useState(50);
  const { data, isLoading, isFetching, refetch } = useRetryHealth(limit);

  const summary = data?.summary || {};
  const providerBreakdown = data?.provider_breakdown || {};
  const failedJobs = data?.failed_jobs || [];
  const dlqJobs = data?.dlq_jobs || [];

  const providerRows = Object.entries(providerBreakdown).map(([provider, counts]) => ({
    provider,
    failed: counts?.failed || 0,
    dlq: counts?.dlq || 0,
  }));

  const isBusy = isLoading || isFetching;

  return (
    <div className="space-y-6">
      <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
        <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity size={20} className="text-text-muted" />
            <div>
              <h2 className="text-[15px] font-bold text-text-primary mb-1">Developer / Logs</h2>
              <p className="text-[12.5px] text-text-muted font-medium">
                Monitor inbound webhook retries and dead-letter queue health.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-[10px] border border-border bg-white px-3 py-2 text-[11px] font-bold text-text-primary shadow-sm transition disabled:opacity-60"
          >
            {isBusy ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            Refresh
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-text-muted">
            <span className="uppercase tracking-widest">Failed Job Limit</span>
            <select
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="rounded-[8px] border border-border bg-white px-3 py-1.5 text-[12px] font-bold text-text-primary"
            >
              {[25, 50, 100, 200].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] border border-border bg-main/20 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Failed Jobs</p>
              <p className="mt-1 text-[18px] font-bold text-text-primary">{summary.failed_jobs ?? 0}</p>
            </div>
            <div className="rounded-[12px] border border-border bg-main/20 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">DLQ Jobs</p>
              <p className="mt-1 text-[18px] font-bold text-text-primary">{summary.dlq_jobs ?? 0}</p>
            </div>
            <div className="rounded-[12px] border border-border bg-main/20 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Oldest Failed</p>
              <p className="mt-1 text-[18px] font-bold text-text-primary">
                {formatRetryAge(summary.oldest_failed_age_seconds)}
              </p>
            </div>
            <div className="rounded-[12px] border border-border bg-main/20 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Avg Attempts</p>
              <p className="mt-1 text-[18px] font-bold text-text-primary">{summary.average_failed_attempts ?? 0}</p>
            </div>
          </div>

          <div className="rounded-[12px] border border-border bg-white px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Provider Breakdown</p>
            {providerRows.length === 0 ? (
              <p className="mt-2 text-[12px] font-medium text-text-muted">No failed providers recorded.</p>
            ) : (
              <div className="mt-3 grid gap-2">
                {providerRows.map((row) => (
                  <div key={row.provider} className="flex items-center justify-between rounded-[10px] border border-border bg-main/20 px-3 py-2">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-text-muted">{row.provider}</span>
                    <span className="text-[12px] font-bold text-text-primary">
                      {row.failed} failed · {row.dlq} dlq
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <RetryJobList title="Ingress Failures" items={failedJobs} emptyText="No failed ingress jobs." />
        <RetryJobList title="Dead-Letter Queue" items={dlqJobs} emptyText="No DLQ entries." />
      </div>
    </div>
  );
}

function RetryJobList({ title, items, emptyText }) {
  return (
    <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
      <div className="p-5 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
        <AlertTriangle size={18} className="text-text-muted" />
        <div>
          <h3 className="text-[14px] font-bold text-text-primary">{title}</h3>
          <p className="text-[11.5px] text-text-muted font-medium">Last {items.length} entries</p>
        </div>
      </div>
      <div className="p-4 space-y-3">
        {items.length === 0 ? (
          <p className="text-[12px] font-medium text-text-muted">{emptyText}</p>
        ) : (
          items.map((item) => (
            <div key={`${item.source}-${item.queue_job_id}`} className="rounded-[12px] border border-border bg-main/10 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{item.provider}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{item.source}</span>
              </div>
              <p className="mt-1 text-[12px] font-bold text-text-primary">
                {item.error_message || 'No error payload'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold text-text-muted">
                <span>Job {item.queue_job_id}</span>
                <span>{item.attempts_made}/{item.max_attempts} attempts</span>
                <span>{formatRetryAge(item.age_seconds)} old</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// =============================================================================
// Team Members Sub-Tab
// =============================================================================
function TeamMembersTab({ workspace }) {
  const isAdmin = workspace?.user_role === 'admin';
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data: members = [], isLoading: membersLoading } = useWorkspaceMembers();
  const { data: invites = [], isLoading: invitesLoading } = useWorkspaceInvites(isAdmin);
  const { mutate: inviteMember, isPending: isInviting } = useInviteMember();
  const { mutate: createInvite, isPending: isCreatingInvite } = useCreateWorkspaceInvite();
  const { mutate: revokeInvite } = useRevokeWorkspaceInvite();
  const { mutate: removeMember } = useRemoveMember();
  const { mutate: updateRole } = useUpdateMemberRole();
  
  const [showInvite, setShowInvite] = useState(false);
  const [showInviteLink, setShowInviteLink] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  
  const [inviteLinkRole, setInviteLinkRole] = useState('member');
  const [generatedInvite, setGeneratedInvite] = useState(null);

  const handleInvite = () => {
    if (!inviteEmail) return;
    inviteMember(
      { email: inviteEmail, role: inviteRole },
      { onSuccess: () => { setShowInvite(false); setInviteEmail(''); } }
    );
  };

  const handleCreateInviteLink = () => {
    createInvite(
      { role: inviteLinkRole, expires_in_days: 7, max_uses: 5 },
      { onSuccess: (data) => { setGeneratedInvite(data); } }
    );
  };

  const copyInviteLink = () => {
    if (!generatedInvite?.invite_url) return;
    navigator.clipboard.writeText(generatedInvite.invite_url);
    toast.success('Invite link copied!');
  };

  return (
    <div className="space-y-8">
      {/* Current Members */}
      <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
        <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <Users size={20} className="text-text-muted" />
             <div>
               <h2 className="text-[15px] font-bold text-text-primary mb-1">Personnel Roster</h2>
               <p className="text-[12.5px] text-text-muted font-medium">Manage access and roles for your agents.</p>
             </div>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => { setShowInvite(!showInvite); setShowInviteLink(false); }}
              disabled={!isAdmin}
              className="px-4 py-2 bg-main border border-border text-text-primary text-[12px] font-bold rounded-xl flex items-center gap-2 hover:bg-white transition-all disabled:opacity-50"
            >
              <UserPlus size={14} /> Direct Add
            </button>
            <button 
              onClick={() => { setShowInviteLink(!showInviteLink); setShowInvite(false); setGeneratedInvite(null); }}
              disabled={!isAdmin}
              className="px-4 py-2 bg-text-primary text-shell text-[12px] font-bold rounded-xl flex items-center gap-2 disabled:opacity-50"
            >
              <Plus size={14} /> Invite Link
            </button>
          </div>
        </div>

        {!isAdmin && (
          <div className="px-6 py-4 bg-main/10 border-b-[0.5px] border-border">
            <p className="text-[11.5px] text-text-muted font-medium">
              Only workspace admins can invite, remove, or change member roles.
            </p>
          </div>
        )}

        {/* Direct Add Form */}
        <AnimatePresence>
          {showInvite && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="px-6 py-5 bg-main/20 border-b-[0.5px] border-border overflow-hidden"
            >
              <div className="flex gap-4 items-end">
                <div className="flex-1 space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Email Address</label>
                  <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="agent@velora.app" className="w-full bg-white border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold focus:border-text-primary" />
                </div>
                <div className="w-[140px] space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Role</label>
                  <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="w-full bg-white border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold focus:border-text-primary">
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <button 
                  onClick={handleInvite} disabled={!isAdmin || isInviting || !inviteEmail}
                  className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] h-10 disabled:opacity-50"
                >
                  {isInviting ? <Loader2 size={16} className="animate-spin" /> : 'Add Now'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Invite Link Form */}
        <AnimatePresence>
          {showInviteLink && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="px-6 py-5 bg-main/20 border-b-[0.5px] border-border overflow-hidden"
            >
              {!generatedInvite ? (
                <div className="flex gap-4 items-end">
                  <div className="flex-1 space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Invite Role</label>
                    <p className="text-[12px] text-text-muted font-medium mb-1">Anyone with this link can join as:</p>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setInviteLinkRole('member')}
                        className={cn("px-4 py-2 rounded-lg text-[12px] font-bold border transition-all", inviteLinkRole === 'member' ? "bg-white border-text-primary text-text-primary shadow-sm" : "bg-white/50 border-border text-text-muted")}
                      >Member</button>
                      <button 
                        onClick={() => setInviteLinkRole('admin')}
                        className={cn("px-4 py-2 rounded-lg text-[12px] font-bold border transition-all", inviteLinkRole === 'admin' ? "bg-white border-text-primary text-text-primary shadow-sm" : "bg-white/50 border-border text-text-muted")}
                      >Admin</button>
                    </div>
                  </div>
                  <button 
                    onClick={handleCreateInviteLink} disabled={!isAdmin || isCreatingInvite}
                    className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] h-10 disabled:opacity-50"
                  >
                    {isCreatingInvite ? <Loader2 size={16} className="animate-spin" /> : 'Generate Link'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-white border border-border rounded-xl flex items-center justify-between gap-4">
                    <div className="flex-1 truncate">
                      <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-1">Your Invite Link</p>
                      <p className="text-[13px] font-mono font-medium text-text-primary truncate">{generatedInvite.invite_url}</p>
                    </div>
                    <button 
                      onClick={copyInviteLink}
                      className="p-2 bg-main hover:bg-white border border-border rounded-lg text-text-primary transition-all"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                  <p className="text-[11px] text-text-muted font-medium">This link expires in 7 days and can be used up to 5 times.</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="p-0">
          {membersLoading ? (
             <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-text-light" /></div>
          ) : (
            <div className="divide-y-[0.5px] divide-border">
              {members.map(m => {
                const isSelf = m.user_id && currentUserId && m.user_id === currentUserId;
                return (
                <div key={m.id} className="p-5 flex items-center justify-between hover:bg-main/10 transition-colors">
                   <div className="flex items-center gap-4">
                     <div className="w-10 h-10 rounded-[10px] bg-main text-text-secondary flex items-center justify-center font-bold text-[14px]">
                       {m.users?.full_name ? m.users.full_name[0].toUpperCase() : m.users?.email[0].toUpperCase()}
                     </div>
                     <div>
                       <p className="text-[13.5px] font-bold text-text-primary">{m.users?.full_name || 'No Name'}</p>
                       <p className="text-[11.5px] text-text-muted font-medium">{m.users?.email}</p>
                     </div>
                   </div>
                   <div className="flex items-center gap-4">
                     {isAdmin ? (
                       <select 
                          value={m.role}
                          onChange={(e) => updateRole({ memberId: m.id, role: e.target.value })}
                          disabled={isSelf}
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border-none focus:ring-0 cursor-pointer bg-transparent disabled:opacity-50",
                            m.role === 'admin' ? "text-accent-purp-text" : "text-text-secondary"
                          )}
                       >
                         <option value="member">Member</option>
                         <option value="admin">Admin</option>
                       </select>
                     ) : (
                       <span className={cn(
                         "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                         m.role === 'admin' ? "text-accent-purp-text" : "text-text-secondary"
                       )}
                       >
                         {m.role}
                       </span>
                     )}
                      {isAdmin && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Remove ${m.users?.full_name || m.users?.email} from this workspace?`)) {
                              removeMember(m.id);
                            }
                          }}
                          disabled={isSelf}
                          className="text-text-light hover:text-accent-red-text transition-colors p-2 disabled:opacity-50"
                          title={isSelf ? "You can't remove yourself" : "Remove User"}
                        >
                         <Trash2 size={16} />
                       </button>
                      )}
                   </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Active Invites */}
      {isAdmin && invitesLoading && (
        <div className="p-6 bg-white border-[0.5px] border-border rounded-[14px] shadow-sm">
          <div className="flex items-center gap-2 text-[12px] font-bold text-text-muted">
            <Loader2 size={14} className="animate-spin" /> Loading invite links...
          </div>
        </div>
      )}

      {isAdmin && invites.length > 0 && (
        <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
          <div className="p-5 border-b-[0.5px] border-sb bg-main/5 flex items-center gap-3">
            <Mail size={18} className="text-text-muted" />
            <div>
              <h3 className="text-[14px] font-bold text-text-primary">Active Invite Links</h3>
              <p className="text-[11.5px] text-text-muted font-medium">Unused or multi-use links currently active.</p>
            </div>
          </div>
          <div className="divide-y-[0.5px] divide-border">
            {invites.map(invite => (
              <div key={invite.id} className="p-4 flex items-center justify-between hover:bg-main/5 transition-colors">
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[12px] font-bold text-text-primary">Link for {invite.role}</span>
                    <span className="text-[10px] font-bold text-text-muted bg-main px-1.5 py-0.5 rounded uppercase">{invite.used_count}/{invite.max_uses} used</span>
                  </div>
                  <p className="text-[11px] text-text-muted font-medium">Expires {new Date(invite.expires_at).toLocaleDateString()}</p>
                </div>
                <button 
                  onClick={() => revokeInvite(invite.id)}
                  className="p-2 text-text-light hover:text-accent-red-text transition-all"
                  title="Revoke Link"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// API Keys Sub-Tab (UI only for now, would need backend endpoints for generating)
// =============================================================================
function ApiKeysTab({ workspacePlan }) {
  const normalizedPlan = workspacePlan === 'pro' ? 'scale' : (workspacePlan || 'starter');
  const hasApiAccess = normalizedPlan === 'scale';

  const API_KEY_DISPLAY = 'vk_prod_*********************';
  const API_KEY_REAL = ''; // API keys are managed via dashboard, not exposed in workspace object

  const handleCopy = () => {
    const keyToCopy = API_KEY_REAL || API_KEY_DISPLAY;
    navigator.clipboard.writeText(keyToCopy).then(() => {
      toast.success('API Key copied to clipboard');
    }).catch(() => {
      toast.error('Could not access clipboard.');
    });
  };

  const handleRollKey = () => {
    if (window.confirm('Rolling the API key will immediately invalidate the old key. Continue?')) {
      toast.loading('Contact support to rotate your production key.');
    }
  };

  if (!hasApiAccess) {
    return (
      <div className="space-y-6">
        <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
          <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
            <KeyRound size={20} className="text-text-muted" />
            <div>
              <h2 className="text-[15px] font-bold text-text-primary mb-1">Developer Credentials</h2>
              <p className="text-[12.5px] text-text-muted font-medium">Server-to-server API access is reserved for Scale workspaces.</p>
            </div>
          </div>

          <div className="p-6">
            <div className="p-5 bg-main/20 border-[0.5px] border-border rounded-[12px] flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-main text-text-muted flex items-center justify-center shrink-0">
                  <Lock size={15} />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-text-primary mb-1">Scale plan required</p>
                  <p className="text-[11.5px] text-text-muted font-medium">Upgrade to unlock API keys, custom integrations, and external API workflows.</p>
                </div>
              </div>
              <a
                href="/dashboard/billing?upgrade=scale&feature=api_keys"
                className="px-4 py-2 border-[0.5px] border-border rounded-[8px] bg-white text-[12px] font-bold text-text-primary hover:bg-main shadow-sm"
              >
                Upgrade
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
        <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
          <KeyRound size={20} className="text-text-muted" />
          <div>
            <h2 className="text-[15px] font-bold text-text-primary mb-1">Developer Credentials</h2>
            <p className="text-[12.5px] text-text-muted font-medium">Use these keys to authenticate server-to-server API requests.</p>
          </div>
        </div>
        
        <div className="p-6">
           <div className="p-5 bg-main/20 border-[0.5px] border-border rounded-[12px] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-text-muted uppercase tracking-widest mb-1.5">Production Key</p>
                <p className="text-[14px] font-mono font-bold text-text-primary tracking-tight">vk_prod_*********************</p>
              </div>
              <div className="flex gap-2">
                <button onClick={handleCopy} className="p-2 border-[0.5px] border-border rounded-[8px] bg-white text-text-secondary hover:text-text-primary shadow-sm"><Copy size={14} /></button>
                <button onClick={handleRollKey} className="px-4 py-2 border-[0.5px] border-border rounded-[8px] bg-white text-[12px] font-bold text-text-primary hover:bg-main shadow-sm">Roll Key</button>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// AI Guardrails Sub-Tab
// =============================================================================
function GuardrailsTab() {
  const { data: bots = [], isLoading } = useBots();
  const { mutate: updateBot, isPending } = useUpdateBot();
  const [selectedBotIdx, setSelectedBotIdx] = useState(0);
  const [guardrails, setGuardrails] = useState({ never: [], always: [], escalate_topics: [] });
  const [newItem, setNewItem] = useState({ never: '', always: '', escalate_topics: '' });

  const selectedBot = bots[selectedBotIdx];

  useEffect(() => {
    if (selectedBot?.guardrails) {
      setGuardrails({
        never: selectedBot.guardrails.never || [],
        always: selectedBot.guardrails.always || [],
        escalate_topics: selectedBot.guardrails.escalate_topics || [],
      });
    } else {
      setGuardrails({ never: [], always: [], escalate_topics: [] });
    }
  }, [selectedBot]);

  const addItem = (category) => {
    const val = newItem[category]?.trim();
    if (!val) return;
    setGuardrails(prev => ({ ...prev, [category]: [...prev[category], val] }));
    setNewItem(prev => ({ ...prev, [category]: '' }));
  };

  const removeItem = (category, idx) => {
    setGuardrails(prev => ({
      ...prev,
      [category]: prev[category].filter((_, i) => i !== idx),
    }));
  };

  const handleSave = () => {
    if (!selectedBot) return;
    updateBot(
      { id: selectedBot.id, guardrails },
      {
        onSuccess: () => {
          toast.success('Guardrails saved');
          api.post(`/api/bots/${selectedBot.id}/invalidate-cache`).catch(() => {});
        },
      }
    );
  };

  if (isLoading) {
    return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-text-light" /></div>;
  }

  const sections = [
    { key: 'never', label: 'Never Do', desc: 'The AI will never do these things.', placeholder: 'e.g. Never discuss competitor pricing' },
    { key: 'always', label: 'Always Do', desc: 'The AI will always follow these rules.', placeholder: 'e.g. Always greet the customer by name' },
    { key: 'escalate_topics', label: 'Escalate To Humans', desc: 'Immediately hand off when these topics come up.', placeholder: 'e.g. Refund requests over ₹5,000' },
  ];

  return (
    <div className="space-y-6">
      {bots.length > 1 && (
        <div className="flex gap-2">
          {bots.map((bot, i) => (
            <button
              key={bot.id}
              onClick={() => setSelectedBotIdx(i)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all",
                i === selectedBotIdx
                  ? "bg-text-primary text-shell"
                  : "bg-main text-text-muted hover:text-text-primary"
              )}
            >
              {bot.name}
            </button>
          ))}
        </div>
      )}

      {sections.map(({ key, label, desc, placeholder }) => (
        <div key={key} className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
          <div className="p-5 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-3">
            <Brain size={18} className="text-text-muted" />
            <div>
              <h3 className="text-[14px] font-bold text-text-primary">{label}</h3>
              <p className="text-[11.5px] text-text-muted font-medium">{desc}</p>
            </div>
          </div>
          <div className="p-5 space-y-3">
            {guardrails[key]?.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2 p-3 bg-main/20 rounded-lg border-[0.5px] border-border">
                <span className="flex-1 text-[13px] font-medium text-text-primary">{item}</span>
                <button onClick={() => removeItem(key, idx)} className="text-text-light hover:text-accent-red-text transition-colors">
                  <X size={14} />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                type="text"
                value={newItem[key]}
                onChange={e => setNewItem(prev => ({ ...prev, [key]: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && addItem(key)}
                placeholder={placeholder}
                className="flex-1 bg-main/10 border-[0.5px] border-border rounded-lg px-3 py-2 text-[12.5px] font-medium focus:border-text-primary focus:outline-none"
              />
              <button
                onClick={() => addItem(key)}
                className="p-2 bg-text-primary text-shell rounded-lg hover:bg-[#2a2a2a] transition-all"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>
      ))}

      <button
        onClick={handleSave}
        disabled={isPending}
        className="w-full py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-50"
      >
        {isPending ? <Loader2 size={16} className="animate-spin mx-auto" /> : 'Save Guardrails'}
      </button>
    </div>
  );
}
