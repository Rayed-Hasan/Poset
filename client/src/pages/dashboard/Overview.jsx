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
} from 'lucide-react';
import { KPICard, InboxRow, LeadRow } from '../../components/dashboard/DashboardWidgets';
import OnboardingChecklist from '../../components/dashboard/OnboardingChecklist';
import ConfigurableAnalyticsGraph from '../../components/dashboard/ConfigurableAnalyticsGraph';

export default function Overview() {
  const user = useAuthStore((s) => s.user);
  const { data: stats, isLoading } = useDashboardStats();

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
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-24 animate-pulse rounded bg-main" />
                <span className="h-3 w-20 animate-pulse rounded bg-main/80" />
              </span>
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

      <OnboardingChecklist />

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-2.5 mb-5">
        {kpis.map((kpi, idx) => (
          <KPICard key={idx} {...kpi} />
        ))}
      </div>

      {/* Main Grid Row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5 mb-3.5">
        
        {/* Live Inbox / 3 columns */}
        <div className="lg:col-span-3 bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden flex flex-col">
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
              <div className="flex flex-col gap-2 p-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center justify-between p-3 border-[0.5px] border-border rounded-[8px] animate-pulse bg-white">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gray-200 rounded-[8px]" />
                      <div className="space-y-2">
                        <div className="h-3 bg-gray-200 rounded w-24" />
                        <div className="h-2 bg-gray-200 rounded w-32" />
                      </div>
                    </div>
                    <div className="w-12 h-6 bg-gray-200 rounded-[6px]" />
                  </div>
                ))}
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
        <div className="lg:col-span-2 flex flex-col gap-3.5">
          {/* Recent Leads */}
          <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
            <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center justify-between">
              <div className="text-[13px] font-semibold text-text-primary">Recent leads</div>
              <Link to="/dashboard/crm" className="text-[11px] font-medium text-text-secondary cursor-pointer border-[0.5px] border-border rounded-[6px] px-2.5 py-1 transition-all hover:bg-sb hover:text-text-primary">
                CRM
              </Link>
            </div>
            
            {isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center justify-between p-3 border-[0.5px] border-border rounded-[8px] animate-pulse bg-white">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gray-200 rounded-full" />
                      <div className="space-y-2">
                        <div className="h-3 bg-gray-200 rounded w-20" />
                        <div className="h-2 bg-gray-200 rounded w-28" />
                      </div>
                    </div>
                  </div>
                ))}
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

        </div>
      </div>

      <div className="mb-3.5">
        <ConfigurableAnalyticsGraph />
      </div>

      {/* Bottom Grid Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="bg-white border-[0.5px] border-border rounded-[14px] overflow-hidden shadow-sm">
          <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center gap-2 bg-main/30">
            <Target className="w-4 h-4 text-text-secondary" />
            <div className="text-[13px] font-semibold text-text-primary tracking-tight uppercase tracking-wider">Intent breakdown</div>
          </div>
          <div className="p-1">
            {isLoading ? (
               <div className="p-4 space-y-4 h-[180px]">
                 {[1, 2, 3, 4].map((item) => (
                   <div key={item}>
                     <div className="mb-2 flex justify-between">
                       <div className="h-2.5 w-24 animate-pulse rounded bg-main" />
                       <div className="h-2.5 w-10 animate-pulse rounded bg-main/80" />
                     </div>
                     <div className="h-[4px] animate-pulse rounded-full bg-main" />
                   </div>
                 ))}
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
