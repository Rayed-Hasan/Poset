import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useDashboardStats } from '../../hooks/useApi';
import { 
  MessageSquare, 
  UserPlus, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  TrendingDown,
  LayoutGrid,
  Zap,
  Target,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { KPICard, InboxRow, LeadRow } from '../../components/dashboard/DashboardWidgets';

export default function Overview() {
  const user = useAuthStore((s) => s.user);
  const { data: stats, isLoading, isError } = useDashboardStats();

  const kpiData = stats?.kpis || {};

  const kpis = [
    { label: 'Conversations', value: kpiData.conversations?.toLocaleString() ?? '—', trend: 'up', trendValue: 'This month', icon: MessageSquare },
    { label: 'Leads captured', value: kpiData.leads?.toLocaleString() ?? '—', trend: 'up', trendValue: kpiData.hot_leads ? `${kpiData.hot_leads} hot` : '', icon: UserPlus },
    { label: 'Resolution rate', value: kpiData.resolution_rate != null ? `${kpiData.resolution_rate}%` : '—', trend: kpiData.resolution_rate >= 70 ? 'up' : 'down', trendValue: '', icon: CheckCircle2 },
    { label: 'Avg response', value: kpiData.avg_response_time ?? '—', trend: 'up', trendValue: '', icon: Clock },
  ];

  const recentConversations = stats?.recent_conversations || [];
  const recentLeads = stats?.recent_leads || [];

  // Derive user's first name for greeting
  const firstName = user?.user_metadata?.full_name?.split(' ')[0] 
    || user?.email?.split('@')[0] 
    || 'there';

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="animate-fade-in-up">
      {/* Page Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-text-muted">
            {isLoading ? (
              <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> Loading metrics...</span>
            ) : (
              <>
                Your bots handled <strong className="text-text-secondary font-medium">{kpiData.conversations ?? 0} conversations</strong> this month
                {kpiData.hot_leads > 0 && <> — <strong className="text-text-secondary font-medium">{kpiData.hot_leads} hot leads</strong> need attention</>}.
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex -space-x-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="w-6 h-6 rounded-full border-2 border-main bg-sb flex items-center justify-center text-[10px] font-bold text-text-muted">
                {String.fromCharCode(64 + i)}
              </div>
            ))}
          </div>
          <span className="text-[11px] text-text-light font-medium ml-1">Live now</span>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-2.5 mb-5">
        {kpis.map((kpi, idx) => (
          <KPICard key={idx} {...kpi} />
        ))}
      </div>

      {/* Main Grid Row */}
      <div className="grid grid-cols-5 gap-3.5 mb-3.5">
        
        {/* Live Inbox / 3 columns */}
        <div className="col-span-3 bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center justify-between bg-main/30">
            <div>
              <div className="text-[13px] font-semibold text-text-primary leading-none mb-1 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-accent-green-text animate-pulse" />
                Live inbox
              </div>
              <div className="text-[11px] text-text-light leading-none">{recentConversations.length} active</div>
            </div>
            <Link to="/dashboard/inbox" className="text-[11px] font-medium text-text-secondary cursor-pointer border-[0.5px] border-border rounded-[6px] px-2.5 py-1 transition-all hover:bg-sb hover:text-text-primary hover:shadow-sm flex items-center gap-1 group">
              View all
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          <div className="flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={20} className="animate-spin text-text-light" />
              </div>
            ) : recentConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MessageSquare size={24} className="text-text-light mb-2" />
                <span className="text-[12px] text-text-light font-medium">No active conversations</span>
                <span className="text-[11px] text-text-light mt-1">Conversations will appear here in real-time</span>
              </div>
            ) : (
              recentConversations.map((convo, idx) => {
                const lead = convo.leads;
                const ch = convo.channel === 'whatsapp' ? 'WA' : 'Web';
                const chClass = convo.channel === 'whatsapp' 
                  ? 'bg-accent-green-bg text-accent-green-text' 
                  : 'bg-accent-purp-bg text-accent-purp-text';
                const name = lead?.name || convo.visitor_id?.slice(0, 12) || 'Unknown';
                const score = lead?.score ?? 0;
                const scoreClass = score >= 70 
                  ? 'bg-text-primary text-shell' 
                  : score >= 40 
                    ? 'bg-sb text-text-secondary' 
                    : 'bg-shell text-text-light';

                const timeAgo = convo.last_message_at 
                  ? getTimeAgo(convo.last_message_at) 
                  : '';

                return (
                  <InboxRow 
                    key={convo.id || idx} 
                    ch={ch} 
                    chClass={chClass} 
                    name={name} 
                    msg={convo.last_message || `${convo.sales_stage} stage`}
                    time={timeAgo} 
                    score={String(score)} 
                    scoreClass={scoreClass} 
                  />
                );
              })
            )}
          </div>
        </div>

        {/* 2 columns Right Sidebar */}
        <div className="col-span-2 flex flex-col gap-3.5">
          {/* Recent Leads */}
          <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
            <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center justify-between">
              <div className="text-[13px] font-semibold text-text-primary">Recent leads</div>
              <Link to="/dashboard/crm" className="text-[11px] font-medium text-text-secondary cursor-pointer border-[0.5px] border-border rounded-[6px] px-2.5 py-1 transition-all hover:bg-sb hover:text-text-primary">
                CRM
              </Link>
            </div>
            
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={18} className="animate-spin text-text-light" />
              </div>
            ) : recentLeads.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                <UserPlus size={20} className="text-text-light mb-2" />
                <span className="text-[12px] text-text-light font-medium">No leads yet</span>
              </div>
            ) : (
              recentLeads.map((lead, idx) => {
                const initials = (lead.name || lead.email || 'UN')
                  .split(' ')
                  .map(w => w[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2);

                const statusMap = {
                  new: { label: 'New', cls: 'bg-accent-purp-bg text-accent-purp-text' },
                  contacted: { label: 'Contacted', cls: 'bg-accent-amb-bg text-accent-amb-text' },
                  qualified: { label: 'Qualified', cls: 'bg-accent-green-bg text-accent-green-text' },
                  proposal: { label: 'Proposal', cls: 'bg-text-primary text-shell' },
                  converted: { label: 'Converted', cls: 'bg-accent-green-bg text-accent-green-text' },
                  lost: { label: 'Lost', cls: 'bg-accent-red-bg text-accent-red-text' },
                };

                const st = statusMap[lead.status] || statusMap.new;

                return (
                  <LeadRow 
                    key={lead.id || idx} 
                    av={initials}
                    avClass={lead.score >= 70 ? 'bg-accent-green-bg text-accent-green-text' : 'bg-accent-purp-bg text-accent-purp-text'}
                    name={lead.name || lead.email || 'Unknown'}
                    q={`${lead.query_summary?.slice(0, 30) || lead.channel || 'Lead'}`}
                    sp={lead.score ? `Score ${lead.score}` : st.label}
                    spClass={lead.score >= 70 ? 'bg-text-primary text-shell' : st.cls}
                  />
                );
              })
            )}
          </div>

          {/* Onboarding Card */}
          <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
            <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center justify-between">
              <div className="text-[13px] font-semibold text-text-primary">Onboarding</div>
              <span className="text-[11px] text-text-light font-mono">3 / 5</span>
            </div>
            
            <div className="space-y-0.5">
              {[
                { label: 'Create your first bot', done: true, badge: '' },
                { label: 'Upload knowledge base', done: true, badge: '' },
                { label: 'Customize widget', done: true, badge: '' },
                { label: 'Install on your website', done: false, badge: 'Next', badgeClass: 'text-text-primary font-semibold' },
                { label: 'Connect WhatsApp', done: false, badge: 'Growth', badgeClass: 'text-text-light' }
              ].map((task, idx) => (
                <div key={idx} className="flex items-center gap-2.5 px-4 py-2.5 cursor-pointer hover:bg-main transition-colors group">
                  <div className={`w-4 h-4 rounded-[5px] border-[1px] shrink-0 flex items-center justify-center transition-all ${task.done ? 'bg-text-primary border-text-primary shadow-sm' : 'border-border group-hover:border-text-muted'}`}>
                    {task.done && (
                      <svg viewBox="0 0 9 9" fill="none" className="w-[9px] h-[9px]">
                        <path d="M1.5 4.5l2 2 4-4" stroke="#f0ede6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                  <span className={`text-[12px] font-medium transition-all ${task.done ? 'text-text-light line-through' : 'text-text-secondary group-hover:text-text-primary'}`}>{task.label}</span>
                  {task.badge && <span className={`ml-auto text-[10px] uppercase tracking-wider ${task.badgeClass}`}>{task.badge}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid Row */}
      <div className="grid grid-cols-3 gap-3.5">
        <div className="bg-white border-[0.5px] border-border rounded-[14px] overflow-hidden shadow-sm">
          <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center gap-2 bg-main/30">
            <Target className="w-4 h-4 text-text-secondary" />
            <div className="text-[13px] font-semibold text-text-primary tracking-tight uppercase tracking-wider">Intent breakdown</div>
          </div>
          <div className="p-1">
            {isLoading ? (
               <div className="p-8 flex items-center justify-center h-[180px]">
                 <Loader2 className="animate-spin text-text-light" size={20} />
               </div>
            ) : (stats?.intent_breakdown || [
              { lbl: 'Price check', pct: '0%' },
              { lbl: 'Product inquiry', pct: '0%' },
              { lbl: 'Support', pct: '0%' },
              { lbl: 'General', pct: '0%' }
            ]).map((p, idx) => (
              <div key={idx} className="px-3 py-3 rounded-lg hover:bg-main transition-colors">
                <div className="flex justify-between mb-2">
                  <span className="text-[11px] text-text-secondary font-medium capitalize">{p.lbl}</span>
                  <span className="text-[11px] text-text-primary font-fira font-bold">{p.pct}</span>
                </div>
                <div className="h-[4px] bg-sb rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-text-primary transition-all duration-1000" style={{ width: p.pct }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
           <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-text-secondary" />
            <div className="text-[13px] font-semibold text-text-primary">Channel split</div>
           </div>
           
           <div className="flex items-center gap-2.5 px-4 py-[11px] border-b-[0.5px] border-shell cursor-pointer hover:bg-main transition-colors">
             <div className="w-8 h-8 rounded-lg bg-accent-green-bg flex items-center justify-center shrink-0">
               <MessageSquare className="w-4 h-4 text-accent-green-text" />
             </div>
             <div>
               <div className="text-[12px] font-semibold text-text-primary">WhatsApp</div>
               <div className="text-[11px] text-text-muted mt-px">Primary channel</div>
             </div>
             <div className="ml-auto text-[13px] font-fira font-bold text-text-primary">66%</div>
           </div>

           <div className="flex items-center gap-2.5 px-4 py-[11px] border-b-[0.5px] border-shell cursor-pointer hover:bg-main transition-colors">
             <div className="w-8 h-8 rounded-lg bg-accent-purp-bg flex items-center justify-center shrink-0">
               <Zap className="w-4 h-4 text-accent-purp-text" />
             </div>
             <div>
               <div className="text-[12px] font-semibold text-text-primary">Web widget</div>
               <div className="text-[11px] text-text-muted mt-px">Secondary channel</div>
             </div>
             <div className="ml-auto text-[13px] font-fira font-bold text-text-primary">34%</div>
           </div>

           <div className="px-4 py-4 mt-auto">
              <div className="flex h-[8px] rounded-full overflow-hidden gap-[2px]">
                 <div className="w-[66%] bg-text-primary transition-all duration-700"></div>
                 <div className="flex-1 bg-sb transition-all duration-700"></div>
              </div>
           </div>
        </div>

        <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
          <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center gap-2">
            <Zap className="w-4 h-4 text-text-secondary" />
            <div className="text-[13px] font-semibold text-text-primary">Sales agent</div>
          </div>
          
          <div className="flex-1">
            {[
              { lbl: 'Assists', sub: 'leads influenced', val: kpiData.leads ?? '—', icon: Target, iconCol: 'text-accent-purp-text', bg: 'bg-accent-purp-bg' },
              { lbl: 'Handoffs', sub: 'score ≥ 80', val: kpiData.hot_leads ?? '—', icon: Clock, iconCol: 'text-accent-amb-text', bg: 'bg-accent-amb-bg' },
              { lbl: 'Resolved', sub: 'this month', val: kpiData.resolution_rate != null ? `${kpiData.resolution_rate}%` : '—', icon: CheckCircle2, iconCol: 'text-accent-green-text', bg: 'bg-accent-green-bg' }
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-2.5 px-4 py-[11.5px] border-b-[0.5px] border-shell last:border-0 cursor-pointer hover:bg-main transition-colors">
                <div className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                  <item.icon className={`w-4 h-4 ${item.iconCol}`} />
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-text-primary">{item.lbl}</div>
                  <div className="text-[11px] text-text-muted mt-px">{item.sub}</div>
                </div>
                <div className="ml-auto text-[13px] font-fira font-bold text-text-primary">{item.val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper
function getTimeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}
