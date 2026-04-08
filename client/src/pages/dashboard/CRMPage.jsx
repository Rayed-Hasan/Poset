import { 
  Users, 
  Search, 
  Filter, 
  Download, 
  MoreHorizontal,
  AlertCircle,
  Plus,
  ArrowUpDown,
  ExternalLink,
  X,
  Mail,
  MessageSquare,
  Phone,
  Clock,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { useLeads, useUpdateLead } from '../../hooks/useApi';
import { cn } from '../../lib/utils';

const defaultPipeline = [
  { label: 'New', count: 0, dot: 'bg-accent-purp-text' },
  { label: 'Contacted', count: 0, dot: 'bg-text-muted' },
  { label: 'Qualified', count: 0, dot: 'bg-accent-amb-text' },
  { label: 'Proposal', count: 0, dot: 'bg-text-primary' },
  { label: 'Converted', count: 0, dot: 'bg-accent-green-text' },
  { label: 'Lost', count: 0, dot: 'bg-accent-red-text' },
];

export default function CRMPage() {
  const [selectedLead, setSelectedLead] = useState(null);
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('');

  const { data: leadsResponse, isLoading, isError } = useLeads({
    search: search || undefined,
    channel: channel || undefined,
    limit: 50,
  });
  const leads = leadsResponse?.data || [];
  const { mutate: updateLead } = useUpdateLead();

  const pipeline = defaultPipeline.map(stage => ({
    ...stage,
    count: leads.filter(l => (l.status || '').toLowerCase() === stage.label.toLowerCase()).length
  }));

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="animate-fade-in-up">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1">CRM — Leads</h1>
          <p className="text-[13px] text-text-muted">
            Track and manage customers captured by your AI agent.
          </p>
        </div>
        <div className="flex gap-2.5">
           <button className="px-3.5 py-1.5 bg-white border-[0.5px] border-border rounded-[8px] text-[12px] font-semibold text-text-secondary flex items-center gap-2 hover:bg-main hover:border-text-muted transition-all active:scale-95 shadow-sm">
             <Download size={14} className="text-text-muted" />
             Export
           </button>
           <button className="px-3.5 py-1.5 bg-text-primary border-[0.5px] border-text-primary rounded-[8px] text-[12px] font-semibold text-shell flex items-center gap-2 hover:bg-[#2a2a2a] transition-all active:scale-95 shadow-sm">
             <Plus size={14} />
             Add Lead
           </button>
        </div>
      </div>

      {/* Pipeline View */}
      <div className="grid grid-cols-6 gap-2.5 mb-5">
        {pipeline.map((item) => (
          <motion.div 
            key={item.label} 
            whileTap={{ scale: 0.96 }}
            className="bg-white p-3.5 rounded-[12px] border-[0.5px] border-border flex flex-col justify-between cursor-pointer hover:border-text-muted transition-all hover:shadow-sm group"
          >
            <span className="text-[9px] font-bold uppercase text-text-muted tracking-[.06em] mb-4 group-hover:text-text-primary transition-colors">{item.label}</span>
            <div className="flex items-end justify-between">
              <span className="text-[24px] font-fira font-bold text-text-primary leading-none tracking-[-.5px] tabular-nums">
                {isLoading ? '-' : item.count}
              </span>
              <div className={cn("w-1.5 h-1.5 rounded-full mb-1 ring-4 ring-sb/30", item.dot)} />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Table Section */}
      <div className="bg-white rounded-[12px] border-[0.5px] border-border shadow-sm overflow-hidden flex flex-col">
        
        {/* Table Toolbar */}
        <div className="p-3.5 border-b-[0.5px] border-sb flex gap-3 items-center justify-between bg-main/20">
          <div className="relative flex-1 max-w-[360px] group">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
            <input 
              type="text" 
              placeholder="Search leads by name, email or status..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 w-full bg-main border-[0.5px] border-border rounded-[8px] text-[12.5px] focus:outline-none focus:border-text-primary focus:bg-white transition-all text-text-primary placeholder-text-light"
            />
          </div>
          
          <div className="flex gap-2">
            <button className="h-8 w-8 border-[0.5px] border-border rounded-[8px] text-text-secondary hover:bg-main hover:border-text-muted transition-all bg-white cursor-pointer flex items-center justify-center active:scale-95">
              <Filter size={14} />
            </button>
            <div className="relative">
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="bg-white border-[0.5px] border-border rounded-[8px] px-3 py-1.5 text-[12px] font-semibold text-text-secondary outline-none hover:bg-main hover:border-text-muted transition-all cursor-pointer appearance-none pr-8 relative active:scale-95"
              >
                <option value="">All Channels</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="web_widget">Web Widget</option>
              </select>
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-text-light">
                <ArrowUpDown size={10} />
              </div>
            </div>
          </div>
        </div>

        {/* Table Data */}
        <div className="overflow-x-auto min-h-[360px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-[0.5px] border-sb bg-main/40">
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] whitespace-nowrap">Lead Name</th>
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] whitespace-nowrap">Contact Info</th>
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] text-center whitespace-nowrap">Channel</th>
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] whitespace-nowrap">Current Status</th>
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] text-center whitespace-nowrap">Lead Score</th>
                <th className="px-5 py-3 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] whitespace-nowrap">Created</th>
                <th className="px-4 py-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y-[0.5px] divide-shell">
              {isLoading && (
                 [...Array(6)].map((_, i) => (
                    <tr key={i}>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-36"></div></td>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-28"></div></td>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-14 mx-auto"></div></td>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-20"></div></td>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-12 mx-auto"></div></td>
                      <td className="px-5 py-4"><div className="h-5 bg-main rounded-md animate-pulse w-16"></div></td>
                      <td className="px-4 py-4"></td>
                    </tr>
                 ))
              )}

              {!isLoading && (isError || leads.length === 0) && (
                <tr>
                  <td colSpan={7} className="px-5 py-20 text-center">
                    <div className="flex flex-col items-center justify-center text-text-muted max-w-xs mx-auto">
                        <div className="w-12 h-12 rounded-full bg-sb flex items-center justify-center mb-4">
                          <AlertCircle size={20} className="text-text-light" />
                        </div>
                        <p className="text-[14px] font-semibold text-text-primary mb-1">
                          {isError ? 'Lead sync failed' : 'Zero leads found'}
                        </p>
                        <p className="text-[12px] leading-relaxed">
                          {isError ? 'We couldn\'t connect to the backend API. Please check your server status.' : 'Start capturing leads via your WhatsApp or Web bot to see them here.'}
                        </p>
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && leads.map((lead) => (
                <tr 
                  key={lead.id} 
                  onClick={() => setSelectedLead(lead)}
                  className={cn(
                    "group transition-all cursor-pointer",
                    selectedLead?.id === lead.id ? "bg-main/80 shadow-inner" : "hover:bg-main/60"
                  )}
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-[8px] border-[0.5px] border-border flex items-center justify-center text-[10px] font-bold uppercase transition-all duration-300",
                        selectedLead?.id === lead.id ? "bg-text-primary text-shell" : "bg-sb text-text-secondary group-hover:bg-text-primary group-hover:text-shell"
                      )}>
                        {getInitials(lead.name)}
                      </div>
                      <span className="text-[12.5px] font-semibold text-text-primary group-hover:translate-x-0.5 transition-transform">{lead.name || 'Anonymous'}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-[12px] text-text-secondary font-medium">{lead.contact || lead.email || lead.phone || '—'}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-center">
                      <span className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-[5px] tracking-[.06em] shadow-sm",
                        lead.channel === 'whatsapp' ? 'bg-accent-green-bg text-accent-green-text border-[0.5px] border-accent-green-text/20' : 'bg-accent-purp-bg text-accent-purp-text border-[0.5px] border-accent-purp-text/20'
                      )}>
                        {lead.channel === 'whatsapp' ? 'WA' : 'Web'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full tracking-[.04em] bg-sb text-text-secondary border-[0.5px] border-border group-hover:border-text-muted transition-colors">
                      {lead.status || 'New'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-col items-center gap-1.5 focus:scale-110 transition-transform">
                      <span className={cn(
                        "text-[12px] font-fira font-bold leading-none tabular-nums",
                        lead.score >= 80 ? 'text-text-primary' : 'text-text-secondary'
                      )}>
                        {lead.score || 0}
                      </span>
                      <div className="w-12 h-1 bg-shell rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${lead.score || 0}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                          className={cn(
                            "h-full rounded-full",
                            lead.score >= 80 ? 'bg-text-primary' : 'bg-text-muted'
                          )}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-[11px] text-text-light font-mono italic">{lead.created_at ? new Date(lead.created_at).toLocaleDateString() : 'N/A'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button className="p-1.5 rounded-md hover:bg-white hover:shadow-sm border border-transparent hover:border-border text-text-light hover:text-text-primary transition-all" onClick={(e) => e.stopPropagation()}>
                        <ExternalLink size={13} />
                      </button>
                      <button className="p-1.5 rounded-md hover:bg-white hover:shadow-sm border border-transparent hover:border-border text-text-light hover:text-text-primary transition-all" onClick={(e) => e.stopPropagation()}>
                        <MoreHorizontal size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Table Footer */}
        <div className="p-3.5 border-t-[0.5px] border-sb bg-main/30 flex items-center justify-between">
            <span className="text-[11px] text-text-muted font-medium">Found <span className="text-text-primary font-bold">{leads.length}</span> leads in pipeline</span>
            <div className="flex gap-2">
              <button disabled className="px-3 py-1 border-[0.5px] border-border rounded-[6px] text-[11px] font-bold text-text-light bg-white cursor-not-allowed shadow-sm">Previous</button>
              <button disabled={leads.length === 0} className="px-3 py-1 border-[0.5px] border-border rounded-[6px] text-[11px] font-bold text-text-secondary bg-white hover:bg-sb hover:text-text-primary transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm">Next Page</button>
            </div>
        </div>
      </div>

      {/* Slide-in Lead Drawer */}
      <AnimatePresence>
        {selectedLead && (
          <motion.div
            key="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedLead(null)}
            className="fixed inset-0 bg-shell/50 backdrop-blur-[1px] z-40"
          />
        )}
        {selectedLead && (
          <motion.div
            key="drawer-panel"
              initial={{ x: '100%', opacity: 0.5 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0.5 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-[400px] bg-white border-l border-border shadow-[base] z-50 flex flex-col"
            >
              <div className="p-5 flex items-start justify-between border-b border-shell">
                 <div className="flex items-center gap-4">
                    <div className="w-[50px] h-[50px] rounded-[16px] bg-text-primary flex items-center justify-center text-[18px] font-bold text-shell shadow-md">
                      {getInitials(selectedLead.name)}
                    </div>
                    <div>
                      <h2 className="text-[18px] font-bold text-text-primary leading-tight flex items-center gap-2">
                         {selectedLead.name || 'Anonymous User'}
                      </h2>
                      <p className="text-[13px] text-text-muted font-medium mb-2">{selectedLead.contact || selectedLead.email || 'No contact info'}</p>
                       <select 
                         value={selectedLead.status || 'new'}
                          onChange={(e) => {
                            const newStatus = e.target.value.toLowerCase();
                            setSelectedLead({ ...selectedLead, status: newStatus });
                            updateLead({ id: selectedLead.id, status: newStatus });
                          }}
                         className="bg-main border border-border rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-text-secondary outline-none cursor-pointer"
                      >
                         {defaultPipeline.map(stage => (
                            <option key={stage.label} value={stage.label.toLowerCase()}>{stage.label}</option>
                         ))}
                       </select>
                    </div>
                 </div>
                 <button onClick={() => setSelectedLead(null)} className="p-1.5 rounded-lg text-text-light hover:bg-main hover:text-text-primary transition-colors">
                   <X size={18} />
                 </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-8">
                 {/* Lead Score Breakdown */}
                 <div className="bg-main/30 border border-border rounded-[14px] p-5">
                   <div className="flex items-center justify-between mb-4">
                     <span className="text-[12px] font-bold text-text-secondary uppercase tracking-wider">AI Lead Score</span>
                     <span className={cn(
                        "text-[24px] font-fira font-bold tabular-nums leading-none tracking-tight",
                        selectedLead.score >= 80 ? 'text-text-primary' : 'text-text-secondary'
                      )}>
                        {selectedLead.score || 0}<span className="text-[14px] text-text-light">/100</span>
                      </span>
                   </div>
                   <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="text-[12px] font-medium text-text-secondary w-20">Intent Map</div>
                        <div className="flex-1 h-1.5 bg-shell rounded-full overflow-hidden">
                           <div className="h-full bg-accent-purp-text w-[85%] rounded-full" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-[12px] font-medium text-text-secondary w-20">Engagement</div>
                        <div className="flex-1 h-1.5 bg-shell rounded-full overflow-hidden">
                           <div className="h-full bg-accent-amb-text w-[60%] rounded-full" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-[12px] font-medium text-text-secondary w-20">Qualification</div>
                        <div className="flex-1 h-1.5 bg-shell rounded-full overflow-hidden">
                           <div className="h-full bg-text-primary w-[90%] rounded-full" />
                        </div>
                      </div>
                   </div>
                 </div>

                 {/* Action Buttons */}
                 <div className="grid grid-cols-2 gap-3">
                    <button className="py-2.5 bg-text-primary text-shell rounded-[10px] text-[13px] font-bold flex justify-center items-center gap-2 hover:bg-[#2a2a2a] transition-colors shadow-sm">
                      <MessageSquare size={16} />
                      Message
                    </button>
                    <button className="py-2.5 bg-white border border-border text-text-primary rounded-[10px] text-[13px] font-bold flex justify-center items-center gap-2 hover:bg-main transition-colors shadow-sm">
                      <Mail size={16} />
                      Email
                    </button>
                 </div>

                 {/* Activity Timeline */}
                 <div>
                   <h3 className="text-[13px] font-bold text-text-primary flex items-center gap-2 mb-5">
                     <Activity size={16} className="text-text-muted" />
                     Recent Activity
                   </h3>
                   <div className="space-y-5 ml-2 border-l border-shell pl-5 relative">
                      <div className="relative">
                        <div className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-accent-green-text ring-4 ring-white" />
                        <h4 className="text-[13px] font-bold text-text-primary">Captured from {selectedLead.channel || 'Web'}</h4>
                        <p className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1.5">
                          <Clock size={10} />
                          {selectedLead.created_at ? new Date(selectedLead.created_at).toLocaleDateString() : 'Just now'}
                        </p>
                      </div>
                      <div className="relative">
                        <div className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-text-primary ring-4 ring-white" />
                        <h4 className="text-[13px] font-bold text-text-primary">AI Strategy Routing</h4>
                        <p className="text-[11px] text-text-muted mt-0.5">Categorized as "High Intent"</p>
                      </div>
                      <div className="relative">
                        <div className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-text-muted ring-4 ring-white" />
                        <h4 className="text-[13px] font-bold text-text-primary">First Contact Attempt</h4>
                        <p className="text-[11px] text-text-muted mt-0.5">Automated greeting sent</p>
                      </div>
                   </div>
                 </div>
              </div>
            </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
