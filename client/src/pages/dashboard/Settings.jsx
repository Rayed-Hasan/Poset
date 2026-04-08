import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api';
import { cn } from '../../lib/utils';
import { 
  Settings2, 
  Users, 
  ShieldAlert, 
  KeyRound, 
  AlertCircle,
  Globe,
  Bell,
  Fingerprint,
  Mail,
  Zap,
  CheckCircle2
} from 'lucide-react';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');

  const workspaceId = localStorage.getItem('workspaceId');
  const { data: workspace, isLoading, isError } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return null;
      try {
        const res = await api.get(`/api/workspaces/${workspaceId}`);
        return res.data?.data || null;
      } catch (err) {
        console.error("Failed to fetch workspace", err);
        throw err;
      }
    },
    enabled: !!workspaceId,
    retry: 1,
  });

  const menuItems = [
    { id: 'general', label: 'General Configuration', icon: Settings2 },
    { id: 'team', label: 'Authorized Personnel', icon: Users },
    { id: 'security', label: 'Security & Auth', icon: Fingerprint },
    { id: 'api', label: 'Developer API Keys', icon: KeyRound },
    { id: 'danger', label: 'Administrative / Danger', icon: ShieldAlert, danger: true },
  ];

  return (
    <div className="animate-fade-in-up pb-16">
      <div className="mb-10">
        <h1 className="text-[24px] font-bold text-text-primary tracking-[-0.6px] mb-1 font-inter">Workspace Engine</h1>
        <p className="text-[13.5px] text-text-muted font-medium">
          Manage your organizational infrastructure, security protocols, and engineering access.
        </p>
      </div>

      <div className="flex gap-10 items-start">
        {/* Left Sidebar Layout */}
        <div className="w-[240px] shrink-0 sticky top-8 space-y-6">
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
                 {activeTab === item.id && !item.danger && (
                   <motion.div layoutId="active-pill" className="absolute left-0 w-1 h-4 bg-text-primary rounded-r-full" />
                 )}
               </button>
             ))}
          </div>
          
          <div className="p-4 bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 rounded-[14px]">
             <div className="flex items-center gap-2 mb-2">
                <Zap size={14} className="text-accent-purp-text" />
                <span className="text-[10px] font-bold text-accent-purp-text uppercase tracking-wider">Enterprise Status</span>
             </div>
             <p className="text-[11px] text-text-secondary leading-relaxed font-bold">
               Professional instance active. All security protocols operational.
             </p>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 max-w-[640px]">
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
                    {/* Workspace Details */}
                    <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm overflow-hidden">
                      <div className="p-6 border-b-[0.5px] border-sb bg-main/10">
                        <h2 className="text-[15px] font-bold text-text-primary mb-1">Corporate Identity</h2>
                        <p className="text-[12.5px] text-text-muted font-medium">Update your workspace's baseline environmental variables.</p>
                      </div>
                      
                      <div className="p-6 space-y-5">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Universal Name</label>
                            <input 
                               type="text" 
                               defaultValue={workspace?.name || 'Velora Labs'} 
                               className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-xs"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Support Endpoint</label>
                            <div className="relative">
                              <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light" />
                              <input 
                                 type="email" 
                                 defaultValue="ops@velora.app" 
                                 className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] pl-10 pr-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-xs"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Localization / Region</label>
                          <select className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-xs appearance-none cursor-pointer">
                            <option>North America (East) — us-east-1</option>
                            <option>European Union (West) — eu-west-1</option>
                            <option>Asia Pacific (South) — ap-south-1</option>
                          </select>
                        </div>
                      </div>

                      <div className="px-6 py-4 bg-main/5 border-t-[0.5px] border-sb flex justify-between items-center">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-accent-green-text">
                          <CheckCircle2 size={14} />
                          All changes synced locally
                        </div>
                        <button className="px-5 py-2 bg-text-primary text-shell text-[12.5px] font-bold rounded-[10px] hover:bg-[#2a2a2a] transition-all active:scale-[0.98] shadow-md">
                          Deploy Changes
                        </button>
                      </div>
                    </div>

                    {/* Preferences */}
                    <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm p-6 space-y-4">
                       <h3 className="text-[13px] font-bold text-text-primary uppercase tracking-wider flex items-center gap-2">
                         <Bell size={15} />
                         Telemetry & Notifications
                       </h3>
                       <div className="space-y-3">
                         {[
                           { label: 'Slack Integration alerts', desc: 'Sync critical lead captures to private channels' },
                           { label: 'Agent Handover notifications', desc: 'Alert humans when high-value leads need help' }
                         ].map((pref, i) => (
                           <div key={i} className="flex items-center justify-between p-3 bg-main/10 rounded-[10px] border-[0.5px] border-transparent hover:border-border transition-all">
                              <div>
                                <p className="text-[12.5px] font-bold text-text-primary">{pref.label}</p>
                                <p className="text-[11px] text-text-muted font-medium">{pref.desc}</p>
                              </div>
                              <div className="w-10 h-5 bg-text-primary rounded-full relative cursor-pointer">
                                <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full" />
                              </div>
                           </div>
                         ))}
                       </div>
                    </div>
                 </div>
               )}

               {activeTab === 'danger' && (
                 <div className="space-y-6">
                    <div className="bg-white border-[0.5px] border-accent-red-text/20 rounded-[14px] overflow-hidden shadow-sm">
                      <div className="p-6 border-b-[0.5px] border-accent-red-bg bg-accent-red-bg/10">
                        <h2 className="text-[15px] font-bold text-accent-red-text mb-1">Administrative Override</h2>
                        <p className="text-[12.5px] text-text-muted font-medium">Critical workspace operations. Actions taken here are irreversible.</p>
                      </div>
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between p-4 bg-accent-red-bg/20 rounded-[12px] border-[0.5px] border-accent-red-text/10">
                          <div>
                            <p className="text-[13px] font-bold text-text-primary mb-0.5">Purge Workspace Intelligence</p>
                            <p className="text-[11.5px] text-text-muted font-medium">Permanently erase all vector embeddings and conversation history.</p>
                          </div>
                          <button className="px-4 py-2 bg-white border-[0.5px] border-accent-red-text/30 text-accent-red-text text-[12px] font-bold rounded-[8px] hover:bg-accent-red-text hover:text-white transition-all">
                            Purge Data
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-4 bg-accent-red-bg/20 rounded-[12px] border-[0.5px] border-accent-red-text/10">
                          <div>
                            <p className="text-[13px] font-bold text-text-primary mb-0.5">Decommission Instance</p>
                            <p className="text-[11.5px] text-text-muted font-medium">Delete this entire workspace and all associated user access.</p>
                          </div>
                          <button className="px-4 py-2 bg-accent-red-text text-white text-[12px] font-bold rounded-[8px] hover:opacity-90 transition-all shadow-md">
                            Delete Workspace
                          </button>
                        </div>
                      </div>
                    </div>
                 </div>
               )}

               {(activeTab === 'team' || activeTab === 'api' || activeTab === 'security') && (
                 <div className="h-[400px] bg-white border-[0.5px] border-border rounded-[14px] flex flex-col items-center justify-center text-center p-12 shadow-sm">
                    <div className="w-16 h-16 bg-main rounded-full flex items-center justify-center mb-6 border-[0.5px] border-border">
                       <Globe size={28} className="text-text-light opacity-30" />
                    </div>
                    <h3 className="text-[16px] font-bold text-text-primary mb-2">Module Offline</h3>
                    <p className="text-[13px] text-text-muted max-w-[280px] font-medium leading-relaxed">
                      Developer & Team management modules are currently undergoing structural refinement. Check back in Phase 6.
                    </p>
                 </div>
               )}
             </motion.div>
           </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
