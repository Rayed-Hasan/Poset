import { useLocation } from 'react-router-dom';

export default function Header() {
  const location = useLocation();
  
  // Create a proper breadcrumb title from the URL path
  const pathParts = location.pathname.split('/').filter(Boolean);
  const currentPage = pathParts.length > 1 
    ? pathParts[1].charAt(0).toUpperCase() + pathParts[1].slice(1)
    : 'Overview';

  return (
    <header className="h-[50px] bg-sb border-b-[0.5px] border-border flex items-center px-6 gap-3 shrink-0">
      
      {/* Breadcrumbs */}
      <span className="text-[12px] text-[#aaa]">Velora</span>
      <span className="text-[12px] text-[#ccc]">/</span>
      <span className="text-[12px] text-text-primary font-medium">{currentPage}</span>

      {/* Right Actions */}
      <div className="ml-auto flex items-center gap-2">
        {/* Date Range Picker (Static for demo) */}
        <div className="flex border-[0.5px] border-border rounded-md overflow-hidden bg-main">
          <div className="text-[11px] px-2.5 py-1.5 cursor-pointer text-text-secondary border-r-[0.5px] border-border transition-colors hover:bg-sb">Today</div>
          <div className="text-[11px] px-2.5 py-1.5 cursor-pointer bg-text-primary text-sb transition-colors border-r-[0.5px] border-text-primary">7 days</div>
          <div className="text-[11px] px-2.5 py-1.5 cursor-pointer text-text-secondary transition-colors hover:bg-sb">30 days</div>
        </div>

        <button className="px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer border-[0.5px] border-border bg-text-primary text-sb hover:opacity-90 transition-opacity">
          + New Bot
        </button>

        <div className="w-7 h-7 rounded-md border-[0.5px] border-border bg-main flex items-center justify-center cursor-pointer relative hover:bg-white transition-colors">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="#706e68">
            <path d="M8 1a5 5 0 015 5v2.5l1.5 2H1.5L3 8.5V6a5 5 0 015-5zm0 13.5a1.5 1.5 0 001.5-1.5h-3A1.5 1.5 0 008 14.5z"/>
          </svg>
          <div className="w-[5px] h-[5px] rounded-full bg-accent-red-text absolute top-1.5 right-1.5" />
        </div>

        <div className="w-7 h-7 rounded-full bg-text-primary text-[11px] font-semibold text-sb flex items-center justify-center cursor-pointer">
          R
        </div>
      </div>
    </header>
  );
}
