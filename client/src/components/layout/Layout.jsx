import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import CommandPalette from '../CommandPalette';

export default function Layout() {
  return (
    <div className="flex w-full h-full bg-shell overflow-hidden">
      <CommandPalette />
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden bg-main">
        <Header />
        <main className="flex-1 overflow-y-auto px-7 pt-7 pb-5 scrollbar-thin">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
