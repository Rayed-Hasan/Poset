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
  Activity,
  Zap,
  Target,
  Hash,
  Building,
  Bot,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { useLeads, useUpdateLead, useExportLeads, useConversationMessages } from '../../hooks/useApi';
import { cn } from '../../lib/utils';
import toast from 'react-hot-toast';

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
  
  const { mutate: updateLead, isPending: updating } = useUpdateLead();
  const { mutate: exportLeads, isPending: isExporting } = useExportLeads();

  const pipeline = defaultPipeline.map(stage => ({
    ...stage,
    count: leads.filter(l => (l.status || '').toLowerCase() === stage.label.toLowerCase()).length
  }));

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="animate-fade-in-up flex flex-col h-[calc(100vh-140px)]">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1 font-inter">Sales CRM</h1>
          <p className="text-[13px] text-text-muted font-medium">
            Manage and monitor your AI-qualified prospects.
          </p>
        </div>
        <div className="flex gap-2.5">
           <button 
             onClick={() => exportLeads()}
             disabled={isExporting || leads.length === 0}
             className="px-3.5 py-1.5 bg-white border-[0.5px] border-border rounded-[8px] text-[12px] font-bold text-text-primary flex items-center gap-2 hover:bg-main hover:border-text-muted transition-all active:scale-95 shadow-sm disabled:opacity-50"
           >
             {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} className="text-text-muted" />}
             Export CSV
           </button>
        </div>
      </div>

      {/* Pipeline View */}
      <div className="grid grid-cols-6 gap-2.5 mb-5 shrink-0">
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

      <div className="flex-1 min-h-0 bg-white border-[0.5px] border-border rounded-[14px] shadow-sm flex overflow-hidden">
        
        {/* Left Side: Lead List */}
        <div className={cn(
          "flex flex-col border-r-[0.5px] border-border transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] h-full",
          selectedLead ? "w-[400px]" : "w-full"
        )}>
           {/* Table Toolbar */}
           <div className="p-3.5 border-b-[0.5px] border-sb flex gap-3 items-center justify-between bg-main/20 shrink-0">
             <div className="relative flex-1 group">
               <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
               <input 
                 type="text" 
                 placeholder="Search leads by name, email or status..." 
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 className="pl-9 pr-3 py-1.5 w-full bg-main border-[0.5px] border-border rounded-[8px] text-[12.5px] font-medium focus:outline-none focus:border-text-primary focus:bg-white transition-all text-text-primary placeholder:text-text-light"
               />
             </div>
             
             <div className="flex gap-2">
               <div className="relative">
                 <select
                   value={channel}
                   onChange={(e) => setChannel(e.target.value)}
                   className="bg-white border-[0.5px] border-border rounded-[8px] px-3 py-1.5 text-[12px] font-bold text-text-primary outline-none hover:bg-main hover:border-text-muted transition-all cursor-pointer appearance-none pr-8 relative active:scale-95 shadow-sm"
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

           {/* Table Header */}
           <div className="flex items-center px-5 py-3 border-b-[0.5px] border-sb bg-main/30 text-[9px] font-bold text-text-muted uppercase tracking-[.08em] shrink-0">
              <div className="flex-1 min-w-0">Lead Name</div>
              {!selectedLead && (
                 <>
                  <div className="w-[180px]">Contact Info</div>
                  <div className="w-[100px] text-center">Channel</div>
                  <div className="w-[120px]">Status</div>
                 </>
              )}
              <div className="w-[80px] text-center">Score</div>
              {!selectedLead && <div className="w-[100px] text-right">Created</div>}
           </div>

           {/* List */}
           <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin">
              {isLoading && (
                 [...Array(6)].map((_, i) => (
                    <div key={i} className="flex items-center px-5 py-4 border-b-[0.5px] border-shell">
                      <div className="h-5 bg-main rounded-md animate-pulse w-36"></div>
                    </div>
                 ))
              )}

              {!isLoading && (isError || leads.length === 0) && (
                <div className="px-5 py-20 text-center">
                  <div className="flex flex-col items-center justify-center text-text-muted max-w-xs mx-auto">
                      <div className="w-12 h-12 rounded-full bg-sb flex items-center justify-center mb-4">
                        <AlertCircle size={20} className="text-text-light" />
                      </div>
                      <p className="text-[14px] font-bold text-text-primary mb-1">
                        {isError ? 'Lead sync failed' : 'Zero leads found'}
                      </p>
                      <p className="text-[12px] font-medium leading-relaxed">
                        {isError ? "We couldn't connect to the backend API." : 'Start capturing leads via your WhatsApp or Web bot to see them here.'}
                      </p>
                  </div>
                </div>
              )}

              {!isLoading && !isError && leads.map((lead) => (
                 <div 
                   key={lead.id}
                   onClick={() => setSelectedLead(lead)}
                   className={cn(
                     "flex items-center px-5 py-4 border-b-[0.5px] border-shell cursor-pointer transition-colors group",
                     selectedLead?.id === lead.id ? "bg-main/80 shadow-inner" : "hover:bg-main/60"
                   )}
                 >
                    <div className="flex-1 flex gap-3 items-center min-w-0">
                       <div className={cn(
                         "w-8 h-8 rounded-[8px] border-[0.5px] border-border flex items-center justify-center text-[10px] font-bold uppercase transition-all duration-300 shrink-0",
                         selectedLead?.id === lead.id ? "bg-text-primary text-shell" : "bg-sb text-text-secondary group-hover:bg-text-primary group-hover:text-shell"
                       )}>
                          {getInitials(lead.name)}
                       </div>
                       <div className="min-w-0 pr-4">
                          <p className="text-[12.5px] font-bold text-text-primary truncate transition-transform group-hover:translate-x-0.5">{lead.name || 'Anonymous'}</p>
                          {selectedLead && lead.company && <p className="text-[11px] text-text-muted truncate mt-0.5">{lead.company}</p>}
                       </div>
                    </div>

                    {!selectedLead && (
                       <>
                        <div className="w-[180px] pr-4">
                           <p className="text-[12px] font-medium text-text-secondary truncate">{lead.email || lead.phone || '—'}</p>
                        </div>
                        <div className="w-[100px] flex justify-center">
                           <span className={cn(
                             "text-[9px] font-bold px-2 py-0.5 rounded-[5px] tracking-[.06em] shadow-sm uppercase",
                             lead.channel === 'whatsapp' ? 'bg-accent-green-bg text-accent-green-text border-[0.5px] border-accent-green-text/20' : 'bg-accent-purp-bg text-accent-purp-text border-[0.5px] border-accent-purp-text/20'
                           )}>
                             {lead.channel === 'whatsapp' ? 'WA' : 'Web'}
                           </span>
                        </div>
                        <div className="w-[120px]">
                           <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full tracking-[.04em] bg-sb text-text-secondary border-[0.5px] border-border group-hover:border-text-muted transition-colors">
                             {lead.status || 'New'}
                           </span>
                        </div>
                       </>
                    )}

                    <div className="w-[80px] flex justify-center">
                       <div className="flex flex-col items-center gap-1.5 focus:scale-110 transition-transform">
                          <span className={cn(
                            "text-[12px] font-fira font-bold leading-none tabular-nums",
                            lead.score >= 80 ? 'text-text-primary' : 'text-text-secondary'
                          )}>
                            {lead.score || 0}
                          </span>
                          <div className="w-12 h-1 bg-shell rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${lead.score || 0}%` }}
                              className={cn(
                                "h-full rounded-full transition-all duration-1000",
                                lead.score >= 80 ? 'bg-text-primary' : 'bg-text-muted'
                              )}
                            />
                          </div>
                       </div>
                    </div>
                    
                    {!selectedLead && (
                      <div className="w-[100px] text-right">
                        <span className="text-[11px] text-text-light font-mono italic pr-2">{lead.created_at ? new Date(lead.created_at).toLocaleDateString() : 'N/A'}</span>
                      </div>
                    )}
                 </div>
              ))}
           </div>
        </div>

        {/* Right Side: Lead Details Drawer */}
        <AnimatePresence>
          {selectedLead && (
             <motion.div 
               initial={{ width: 0, opacity: 0 }}
               animate={{ width: "calc(100% - 400px)", opacity: 1 }}
               exit={{ width: 0, opacity: 0 }}
               className="h-full overflow-y-auto bg-shell/30 flex flex-col min-w-[320px] border-l border-border"
             >
                <div className="w-full flex-1 flex flex-col min-h-0">
                   {/* Header */}
                   <div className="p-6 bg-white border-b-[0.5px] border-sb shrink-0 sticky top-0 z-10 shadow-sm">
                      <div className="flex justify-between items-start mb-6">
                         <div className="flex gap-4">
                           <div className="w-[50px] h-[50px] rounded-[14px] bg-text-primary text-shell flex items-center justify-center text-[18px] font-bold shadow-md">
                             {getInitials(selectedLead.name)}
                           </div>
                           <div>
                             <h2 className="text-[20px] font-bold text-text-primary tracking-tight leading-tight flex items-center gap-2 mb-1">
                               {selectedLead.name || 'Anonymous User'}
                             </h2>
                             <div className="flex items-center gap-3 text-[12px] text-text-muted font-medium">
                               {selectedLead.company && <span className="flex items-center gap-1.5"><Building size={14} /> {selectedLead.company}</span>}
                               <span className="flex items-center gap-1.5 truncate max-w-[150px]"><Target size={14} /> ID: {selectedLead.id.split('-')[0]}</span>
                             </div>
                           </div>
                         </div>
                         <button onClick={() => setSelectedLead(null)} className="p-2 text-text-light hover:text-text-primary hover:bg-main rounded-[8px] transition-all">
                            <ChevronRight size={18} />
                         </button>
                      </div>

                      {/* Action Bar */}
                      <div className="flex items-center justify-between">
                        <select 
                             value={selectedLead.status || 'new'}
                             disabled={updating}
                              onChange={(e) => {
                                const newStatus = e.target.value.toLowerCase();
                                setSelectedLead({ ...selectedLead, status: newStatus });
                                updateLead({ id: selectedLead.id, status: newStatus });
                              }}
                             className="bg-text-primary border-none rounded-[8px] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-shell outline-none shadow-sm cursor-pointer appearance-none text-center"
                          >
                             {defaultPipeline.map(stage => (
                                <option key={stage.label} value={stage.label.toLowerCase()}>{stage.label}</option>
                             ))}
                        </select>
                      </div>
                   </div>

                   <div className="flex-1 overflow-y-auto scrollbar-thin p-6 space-y-6">
                     
                     {/* Intelligence Card */}
                     <div className="bg-white border-[0.5px] border-border rounded-[14px] p-5 shadow-sm relative overflow-hidden group">
                       <div className="absolute top-0 right-0 w-32 h-32 bg-accent-amb-bg/40 rounded-full blur-[40px] -mr-16 -mt-16 pointer-events-none group-hover:bg-accent-amb-bg/60 transition-colors" />
                       
                       <div className="flex items-center gap-2 mb-4 relative z-10">
                         <Zap size={16} className="text-accent-amb-text" fill="currentColor" />
                         <h3 className="text-[13px] font-bold text-text-primary">AI Evaluation</h3>
                       </div>
                       
                       <div className="flex items-end justify-between relative z-10">
                         <div>
                           <div className="text-[40px] font-black text-text-primary tracking-tighter leading-none mb-1 font-mono">
                             {selectedLead.score || 0}
                           </div>
                           <p className="text-[11px] font-bold text-text-muted uppercase tracking-widest">Intent Score</p>
                         </div>
                         
                         <div className="w-[180px] space-y-3">
                            <div className="flex items-center gap-3">
                              <div className="text-[10px] font-bold text-text-secondary uppercase w-16">Conversion</div>
                              <div className="flex-1 h-1.5 bg-shell rounded-full overflow-hidden">
                                 <div className={cn("h-full rounded-full", (selectedLead.score||0) > 70 ? "bg-accent-amb-text" : "bg-text-primary")} style={{ width: `${selectedLead.score || 0}%` }} />
                              </div>
                            </div>
                         </div>
                       </div>
                     </div>

                     {/* Contact Info */}
                     <div className="bg-white border-[0.5px] border-border rounded-[14px] shadow-sm divide-y-[0.5px] divide-sb">
                        {[
                          { icon: Mail, label: 'Email', value: selectedLead.email, link: `mailto:${selectedLead.email}` },
                          { icon: Phone, label: 'Phone', value: selectedLead.phone, link: `tel:${selectedLead.phone}` },
                          { icon: Hash, label: 'Source Channel', value: selectedLead.channel, link: null },
                        ].map((item, i) => (
                          <div key={i} className="flex items-center p-4">
                            <div className="w-8 h-8 rounded-[8px] bg-main flex items-center justify-center mr-3 text-text-secondary">
                              <item.icon size={14} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-bold text-text-muted uppercase tracking-[0.1em] mb-0.5">{item.label}</p>
                              {item.link && item.value ? (
                                <a href={item.link} className="text-[13px] font-medium text-text-primary font-mono select-all hover:text-accent-purp-text transition-colors flex items-center gap-1.5 w-fit group truncate">
                                  {item.value}
                                  <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </a>
                              ) : (
                                <p className="text-[13px] font-medium text-text-primary font-mono truncate uppercase">{item.value || 'Not provided'}</p>
                              )}
                            </div>
                          </div>
                        ))}
                     </div>

                     {/* Timeline */}
                     <div>
                       <h3 className="text-[13px] font-bold text-text-primary flex items-center gap-2 mb-5">
                         <Activity size={16} className="text-text-muted" />
                         Recent Activity
                       </h3>
                       <div className="space-y-5 ml-2 border-l-[1.5px] border-shell pl-5 relative">
                          <div className="relative">
                            <div className="absolute -left-[25.5px] top-1.5 w-2.5 h-2.5 rounded-full bg-accent-green-text ring-4 ring-shell/30" />
                            <h4 className="text-[13px] font-bold text-text-primary">Lead Captured from {selectedLead.channel === 'whatsapp' ? 'WhatsApp' : 'Web Chat'}</h4>
                            <p className="text-[11px] text-text-muted mt-1 font-medium flex items-center gap-1.5">
                              <Clock size={11} />
                              {selectedLead.created_at ? new Date(selectedLead.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Unknown'}
                            </p>
                          </div>
                       </div>
                     </div>

                   </div>
                </div>
             </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
