import { NavLink } from 'react-router-dom';

export default function Sidebar() {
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
        <span className="text-[10px] text-[#888] bg-[#e4e1d8] rounded-[3px] px-1.5 py-[1px] ml-auto">Growth</span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-2 py-2.5">
        
        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1">Main</div>
        
        <NavLink to="/dashboard" end className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Overview
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/inbox" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Inbox
              <span className={`ml-auto text-[10px] rounded-lg px-1.5 py-[1px] ${isActive ? 'bg-[#333] text-[#ccc]' : 'bg-accent-red-bg text-accent-red-text'}`}>4</span>
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/train" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              AI Training
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/auto" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Automation
            </>
          )}
        </NavLink>


        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1 mt-2">Business</div>

        <NavLink to="/dashboard/crm" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              CRM
              <span className={`ml-auto text-[10px] rounded-lg px-1.5 py-[1px] ${isActive ? 'bg-[#333] text-[#ccc]' : 'bg-[#e4e1d8] text-text-secondary'}`}>38</span>
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/channels" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
           {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Channels
            </>
          )}
        </NavLink>


        <div className="text-[9px] text-text-muted font-medium tracking-[.1em] uppercase px-2 pt-2.5 pb-1 mt-2">Account</div>

        <NavLink to="/dashboard/billing" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
          {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Billing
            </>
          )}
        </NavLink>

        <NavLink to="/dashboard/settings" className={({ isActive }) => `flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer text-[13px] transition-all mb-px group ${isActive ? 'bg-text-primary text-sb font-medium' : 'color-text-secondary hover:bg-[#e4e1d8] hover:text-text-primary'}`}>
           {({ isActive }) => (
            <>
              <div className={`w-[5px] h-[5px] rounded-full shrink-0 ${isActive ? 'bg-sb' : 'bg-text-light group-hover:bg-text-secondary'} transition-colors`} />
              Settings
            </>
          )}
        </NavLink>

      </nav>

      {/* Footer / User Profile */}
      <div className="px-2 py-2.5 border-t-[0.5px] border-border">
        <div className="flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-[#e4e1d8] transition-colors">
          <div className="w-[26px] h-[26px] rounded-md bg-text-primary text-[11px] font-semibold text-sb flex items-center justify-center shrink-0">
            A
          </div>
          <div>
            <div className="text-[12px] font-medium text-text-primary leading-tight">Acme Store</div>
            <div className="text-[10px] text-[#aaa] leading-tight">2,100 / 3,000 convos</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
