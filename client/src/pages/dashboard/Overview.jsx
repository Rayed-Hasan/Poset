import { Link } from 'react-router-dom';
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
  ArrowRight
} from 'lucide-react';
import { KPICard, InboxRow, LeadRow } from '../../components/dashboard/DashboardWidgets';

export default function Overview() {
  const kpis = [
    { label: 'Conversations', value: '2,847', trend: 'up', trendValue: '+18%', icon: MessageSquare },
    { label: 'Leads captured', value: '143', trend: 'up', trendValue: '+24%', icon: UserPlus },
    { label: 'Resolution rate', value: '74%', trend: 'down', trendValue: '-2%', icon: CheckCircle2 },
    { label: 'Avg response', value: '1.8s', trend: 'up', trendValue: '0.4s faster', icon: Clock },
  ];

  return (
    <div className="animate-fade-in-up">
      {/* Page Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1">Good evening, Ray</h1>
          <p className="text-[13px] text-text-muted">
            Your bots handled <strong className="text-text-secondary font-medium">247 conversations</strong> today — <strong className="text-text-secondary font-medium">3 need attention</strong>.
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
              <div className="text-[11px] text-text-light leading-none">4 active · 1 needs takeover</div>
            </div>
            <Link to="/dashboard/inbox" className="text-[11px] font-medium text-text-secondary cursor-pointer border-[0.5px] border-border rounded-[6px] px-2.5 py-1 transition-all hover:bg-sb hover:text-text-primary hover:shadow-sm flex items-center gap-1 group">
              View all
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          <div className="flex-1">
            {[
              { ch: 'WA', chClass: 'bg-accent-green-bg text-accent-green-text', name: 'Priya Nair', msg: 'I want to buy the Pro plan now, how do I proceed?', time: '2m', score: '94', scoreClass: 'bg-text-primary text-shell' },
              { ch: 'WA', chClass: 'bg-accent-green-bg text-accent-green-text', name: 'Sarah Khan', msg: 'What\'s included in the Growth plan exactly?', time: '8m', score: '82', scoreClass: 'bg-text-primary text-shell' },
              { ch: 'Web', chClass: 'bg-accent-purp-bg text-accent-purp-text', name: 'Marcus Williams', msg: 'Do you support Shopify integration?', time: '15m', score: '55', scoreClass: 'bg-sb text-text-secondary' },
              { ch: 'Web', chClass: 'bg-accent-purp-bg text-accent-purp-text', name: 'Arjun Mehta', msg: 'I need help with my refund, it\'s been 5 days', time: '22m', score: '28', scoreClass: 'bg-shell text-text-light' }
            ].map((item, idx) => (
              <InboxRow key={idx} {...item} />
            ))}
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
            
            {[
              { av: 'PN', avClass: 'bg-accent-purp-bg text-accent-purp-text', name: 'Priya Nair', q: 'Ready to buy · WhatsApp', sp: 'Score 94', spClass: 'bg-text-primary text-shell' },
              { av: 'SK', avClass: 'bg-accent-green-bg text-accent-green-text', name: 'Sarah Khan', q: 'Pricing inquiry · WhatsApp', sp: 'Score 82', spClass: 'bg-text-primary text-shell' },
              { av: 'AM', avClass: 'bg-accent-red-bg text-accent-red-text', name: 'Arjun Mehta', q: 'Support request · Web', sp: 'New', spClass: 'bg-accent-purp-bg text-accent-purp-text' },
              { av: 'MW', avClass: 'bg-accent-amb-bg text-accent-amb-text', name: 'Marcus Williams', q: 'Product inquiry · Web', sp: 'Qualified', spClass: 'bg-accent-green-bg text-accent-green-text' }
            ].map((lead, idx) => (
              <LeadRow key={idx} {...lead} />
            ))}
          </div>

          {/* Onboarding */}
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
        <div className="bg-white border-[0.5px] border-border rounded-[10px] overflow-hidden">
          <div className="px-4 py-3.5 border-b-[0.5px] border-sb flex items-center gap-2">
            <Target className="w-4 h-4 text-text-secondary" />
            <div className="text-[13px] font-semibold text-text-primary">Intent breakdown</div>
          </div>
          <div className="p-1">
            {[
              { lbl: 'Price check', pct: '68%' },
              { lbl: 'Product inquiry', pct: '45%' },
              { lbl: 'Support', pct: '28%' },
              { lbl: 'Ready to buy', pct: '18%' }
            ].map((p, idx) => (
              <div key={idx} className="px-3 py-3 rounded-lg hover:bg-main transition-colors">
                <div className="flex justify-between mb-2">
                  <span className="text-[11px] text-text-secondary font-medium">{p.lbl}</span>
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
               <div className="text-[11px] text-text-muted mt-px">1,892 convos</div>
             </div>
             <div className="ml-auto text-[13px] font-fira font-bold text-text-primary">66%</div>
           </div>

           <div className="flex items-center gap-2.5 px-4 py-[11px] border-b-[0.5px] border-shell cursor-pointer hover:bg-main transition-colors">
             <div className="w-8 h-8 rounded-lg bg-accent-purp-bg flex items-center justify-center shrink-0">
               <Zap className="w-4 h-4 text-accent-purp-text" />
             </div>
             <div>
               <div className="text-[12px] font-semibold text-text-primary">Web widget</div>
               <div className="text-[11px] text-text-muted mt-px">955 convos</div>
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
              { lbl: 'Assists', sub: 'leads influenced', val: '29', icon: Target, iconCol: 'text-accent-purp-text', bg: 'bg-accent-purp-bg' },
              { lbl: 'Handoffs', sub: 'score ≥ 80', val: '7', icon: Clock, iconCol: 'text-accent-amb-text', bg: 'bg-accent-amb-bg' },
              { lbl: 'Converted', sub: 'this week', val: '4', icon: CheckCircle2, iconCol: 'text-accent-green-text', bg: 'bg-accent-green-bg' }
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
