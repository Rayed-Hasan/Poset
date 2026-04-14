import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { LogOut, ChevronUp, Lock } from 'lucide-react';
import { useState } from 'react';
import { useConversations, useLeads } from '../../hooks/useApi';

export default function Sidebar() {
  const { logout, workspace, user } = useAuthStore();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const workspacePlan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');
  const isStarter = workspacePlan === 'starter';
  const isGrowthOrHigher = workspacePlan === 'growth' || workspacePlan === 'scale';
  const planLabel = workspacePlan.charAt(0).toUpperCase() + workspacePlan.slice(1);

  // Fetch real counts
  const { data: convosData } = useConversations({ status: 'active', limit: 1 });
  const { data: leadsData } = useLeads({ limit: 1 });

  const inboxCount = convosData?.total || 0;
  const contactsCount = leadsData?.total || 0;

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <aside className="w-[232px] bg-sb border-r-[0.5px] border-border flex flex-col shrink-0">
      {/* Logo Area */}
      <div className="px-4 pt-[18px] pb-3.5 flex items-center gap-2.5 border-b-[0.5px] border-border">
        <div className="w-[26px] h-[26px] rounded-md bg-text-primary flex items-center justify-center">
          {/* Custom polygonal logo from the HTML */}
          <svg viewBox="0 0 12 12" fill="none" className="w-3 h-3">
            <polygon points="6,1 11,4 11,8 6,11 1,8 1,4" fill="#f0ede6" opacity=".9" />
          </svg>
        </div>
        <span className="text-[14px] font-semibold text-text-primary tracking-tight">Velora</span>
        <span className="text-[10px] text-[#888] bg-[#e4e1d8] rounded-[3px] px-1.5 py-[1px] ml-auto">{planLabel}</span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-2 py-2.5">
        
        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1">Main</div>
        
        <NavLink to="/dashboard" end className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Overview
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/inbox" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Inbox
              {inboxCount > 0 && (
                <span className={`ml-auto text-[10px] rounded-lg px-1.5 py-[1px] ${isActive ? 'bg-[#333] text-[#ccc]' : 'bg-accent-red-bg text-accent-red-text animate-pulse-subtle'}`}>
                  {inboxCount}
                </span>
              )}
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/contacts" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Contacts
              {contactsCount > 0 && (
                <span className={`ml-auto text-[10px] rounded-lg px-1.5 py-[1px] ${isActive ? 'bg-[#333] text-[#ccc]' : 'bg-[#e4e1d8] text-text-secondary'}`}>
                  {contactsCount}
                </span>
              )}
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/train" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Knowledge Base
            </>
          )}
        </NavLink>

        {isGrowthOrHigher ? (
          <NavLink to="/dashboard/auto" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
            {({ isActive }) => (
              <>
                <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
                Automation
              </>
            )}
          </NavLink>
        ) : (
          <NavLink
            to="/dashboard/billing?upgrade=growth&feature=automation"
            className="flex items-center gap-2 px-2 py-[7px] rounded-md text-[13px] text-text-light bg-main/20 hover:bg-main/35 transition-colors mb-px"
          >
            <div className="w-[5px] h-[5px] rounded-full shrink-0 bg-text-light" />
            Automation
            <span className="ml-auto inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-text-muted">
              <Lock size={10} /> Growth+
            </span>
          </NavLink>
        )}


        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1 mt-2">Business</div>

        {isGrowthOrHigher ? (
          <NavLink to="/dashboard/crm" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
            {({ isActive }) => (
              <>
                <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
                CRM
                {contactsCount > 0 && (
                  <span className={`ml-auto text-[10px] rounded-lg px-1.5 py-[1px] ${isActive ? 'bg-[#333] text-[#ccc]' : 'bg-[#e4e1d8] text-text-secondary'}`}>
                    {contactsCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ) : (
          <NavLink
            to="/dashboard/billing?upgrade=growth&feature=crm"
            className="flex items-center gap-2 px-2 py-[7px] rounded-md text-[13px] text-text-light bg-main/20 hover:bg-main/35 transition-colors mb-px"
          >
            <div className="w-[5px] h-[5px] rounded-full shrink-0 bg-text-light" />
            CRM
            <span className="ml-auto inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-text-muted">
              <Lock size={10} /> Growth+
            </span>
          </NavLink>
        )}

        <NavLink to="/dashboard/analytics" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Analytics
              {isStarter && (
                <span className={`ml-auto text-[9px] font-bold uppercase tracking-wider ${isActive ? 'text-[#ddd]' : 'text-text-muted'}`}>
                  7d
                </span>
              )}
            </>
          )}
        </NavLink>


        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1 mt-2">Account</div>

        <NavLink to="/dashboard/billing" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Billing
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/settings" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'text-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
           {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Settings
            </>
          )}
        </NavLink>

      </nav>

      {/* Footer / User Profile */}
      <div className="px-2 py-2.5 border-t-[0.5px] border-border relative">
        {showUserMenu && (
          <div className="absolute bottom-full left-2 right-2 mb-2 bg-white border border-border rounded-lg shadow-xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
            <button 
              onClick={() => logout()}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-bold text-accent-red-text hover:bg-accent-red-bg transition-colors"
            >
              <LogOut size={16} />
              Logout Session
            </button>
          </div>
        )}
        <div 
          onClick={() => setShowUserMenu(!showUserMenu)}
          className={`flex items-center gap-2 p-2 rounded-md cursor-pointer transition-colors ${showUserMenu ? 'bg-[#e4e1d8]' : 'hover:bg-[#e4e1d8]'}`}
        >
          <div className="w-[26px] h-[26px] rounded-md bg-text-primary text-[11px] font-semibold text-sb flex items-center justify-center shrink-0">
            {getInitials(user?.user_metadata?.full_name || user?.email)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-medium text-text-primary leading-tight truncate">
              {workspace?.name || 'My Workspace'}
            </div>
            <div className="text-[10px] text-[#aaa] leading-tight truncate">
              {user?.email}
            </div>
          </div>
          <ChevronUp size={14} className={`text-text-light transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
        </div>
      </div>
    </aside>
  );
}
