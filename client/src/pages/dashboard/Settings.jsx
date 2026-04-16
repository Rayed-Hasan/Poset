import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Settings2, Users, ShieldAlert, KeyRound, 
  Mail, Zap, CheckCircle2, UserPlus, 
  Trash2, Copy, Loader2, AlertTriangle, Building2, Lock
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { 
  useWorkspace, useUpdateWorkspace, useDeleteWorkspace,
  useWorkspaceMembers, useInviteMember, useRemoveMember
} from '../../hooks/useApi';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const { data: workspace, isLoading: wsLoading } = useWorkspace();
  const { mutate: updateWorkspace, isPending: isUpdatingWs } = useUpdateWorkspace();
  const { mutate: deleteWorkspace, isPending: isDeletingWs } = useDeleteWorkspace();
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
    { id: 'team', label: 'Team Members', icon: Users },
    { id: 'api', label: 'Developer API Keys', icon: KeyRound, lockedToScale: true },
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

               {activeTab === 'team' && <TeamMembersTab />}

               {activeTab === 'api' && <ApiKeysTab workspacePlan={workspace?.plan} />}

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

// =============================================================================
// Team Members Sub-Tab
// =============================================================================
function TeamMembersTab() {
  const { data: members = [], isLoading } = useWorkspaceMembers();
  const { mutate: inviteMember, isPending: isInviting } = useInviteMember();
  const { mutate: removeMember } = useRemoveMember();
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('agent');

  const handleInvite = () => {
    if (!inviteEmail) return;
    inviteMember(
      { email: inviteEmail, role: inviteRole },
      { onSuccess: () => { setShowInvite(false); setInviteEmail(''); } }
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
        <div className="p-6 border-b-[0.5px] border-sb bg-main/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <Users size={20} className="text-text-muted" />
             <div>
               <h2 className="text-[15px] font-bold text-text-primary mb-1">Personnel Roster</h2>
               <p className="text-[12.5px] text-text-muted font-medium">Manage access and roles for your agents.</p>
             </div>
          </div>
          <button 
            onClick={() => setShowInvite(!showInvite)}
            className="px-4 py-2 bg-text-primary text-shell text-[12px] font-bold rounded-xl flex items-center gap-2"
          >
            <UserPlus size={14} /> Add User
          </button>
        </div>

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
                    <option value="agent">Agent</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <button 
                  onClick={handleInvite} disabled={isInviting || !inviteEmail}
                  className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] h-10 disabled:opacity-50"
                >
                  {isInviting ? <Loader2 size={16} className="animate-spin" /> : 'Send Invite'}
                </button>
              </div>
              <p className="text-[11px] text-text-muted mt-3">User must already have a Velora account to be added to the workspace.</p>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="p-0">
          {isLoading ? (
             <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-text-light" /></div>
          ) : (
            <div className="divide-y-[0.5px] divide-border">
              {members.map(m => (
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
                     <span className={cn(
                       "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                       m.role === 'admin' ? "bg-accent-purp-bg text-accent-purp-text" : "bg-main text-text-secondary"
                     )}>
                       {m.role}
                     </span>
                      <button
                        onClick={() => {
                          if (window.confirm(`Remove ${m.users?.full_name || m.users?.email} from this workspace?`)) {
                            removeMember(m.id);
                          }
                        }}
                        className="text-text-light hover:text-accent-red-text transition-colors p-2"
                        title="Remove User"
                      >
                       <Trash2 size={16} />
                     </button>
                   </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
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
  const API_KEY_REAL = workspace?.api_key || '';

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
