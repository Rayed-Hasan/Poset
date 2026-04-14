import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, LayoutDashboard, MessageCircle, BookOpen, Workflow, Users, BarChart3, CreditCard, Settings, FileBarChart, User } from 'lucide-react';
import { cn } from '../lib/utils';

const navigationItems = [
  { id: 'overview', name: 'Overview', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'inbox', name: 'Inbox', icon: MessageCircle, path: '/dashboard/inbox' },
  { id: 'contacts', name: 'Contacts', icon: Users, path: '/dashboard/contacts' },
  { id: 'train', name: 'Knowledge Base', icon: BookOpen, path: '/dashboard/train' },
  { id: 'auto', name: 'Automation', icon: Workflow, path: '/dashboard/auto' },
  { id: 'crm', name: 'CRM', icon: Users, path: '/dashboard/crm' },
  { id: 'analytics', name: 'Analytics', icon: BarChart3, path: '/dashboard/analytics' },
  { id: 'reports', name: 'Monthly Reports', icon: FileBarChart, path: '/dashboard/reports' },
  { id: 'billing', name: 'Billing', icon: CreditCard, path: '/dashboard/billing' },
  { id: 'settings', name: 'Settings', icon: Settings, path: '/dashboard/settings' }
];

const mockLeads = [
  { id: 'l1', name: 'Alice Smith', type: 'lead', path: '/dashboard/crm' },
  { id: 'l2', name: 'Bob Jones', type: 'lead', path: '/dashboard/crm' },
  { id: 'l3', name: 'Charlie Davis', type: 'lead', path: '/dashboard/crm' }
];

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  // Toggle palette with CMD+K
  useEffect(() => {
    const down = (e) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  // Filter items based on query
  const filteredNav = useMemo(
    () => navigationItems.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  const filteredLeads = useMemo(
    () =>
      query.length > 0
        ? mockLeads.filter((lead) => lead.name.toLowerCase().includes(query.toLowerCase()))
        : [],
    [query]
  );

  const allItems = useMemo(() => [...filteredNav, ...filteredLeads], [filteredNav, filteredLeads]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % allItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + allItems.length) % allItems.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selectedItem = allItems[selectedIndex];
        if (selectedItem) {
          navigate(selectedItem.path);
          setIsOpen(false);
          setQuery('');
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, allItems, selectedIndex, navigate]);

  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Prevent scrolling when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-shell/80 backdrop-blur-sm z-[999]"
          onClick={() => setIsOpen(false)}
        />
      )}
      {isOpen && (
        <div key="palette-modal" className="fixed inset-0 z-[1000] flex items-start justify-center pt-[15vh] pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="w-full max-w-[550px] bg-white border border-border rounded-xl shadow-2xl overflow-hidden pointer-events-auto"
          >
              <div className="flex items-center px-4 py-3 border-b border-shell">
                <Search className="w-5 h-5 text-text-light mr-3" />
                <input
                  type="text"
                  placeholder="Type a command or search..."
                  className="flex-1 bg-transparent text-[14px] text-text-primary focus:outline-none placeholder:text-text-light"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                />
                <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border bg-main text-[10px] font-medium text-text-light">
                  ESC
                </kbd>
              </div>

              <div className="max-h-[350px] overflow-y-auto py-2">
                {filteredNav.length > 0 && (
                  <div className="mb-2">
                    <div className="px-4 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                      Pages
                    </div>
                    {filteredNav.map((item, index) => {
                      const isSelected = selectedIndex === index;
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "px-4 py-2.5 mx-2 rounded-lg flex items-center gap-3 cursor-pointer transition-colors",
                            isSelected ? "bg-main text-text-primary" : "text-text-secondary hover:bg-main/50"
                          )}
                          onClick={() => {
                            navigate(item.path);
                            setIsOpen(false);
                            setQuery('');
                          }}
                          onMouseEnter={() => setSelectedIndex(index)}
                        >
                          <item.icon size={16} className={cn(isSelected ? "text-text-primary" : "text-text-light")} />
                          <span className="text-[13px] font-medium">{item.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {filteredLeads.length > 0 && (
                  <div>
                    <div className="px-4 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider mt-2">
                      Leads
                    </div>
                    {filteredLeads.map((item, index) => {
                      const actualIndex = index + filteredNav.length;
                      const isSelected = selectedIndex === actualIndex;
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "px-4 py-2.5 mx-2 rounded-lg flex items-center gap-3 cursor-pointer transition-colors",
                            isSelected ? "bg-main text-text-primary" : "text-text-secondary hover:bg-main/50"
                          )}
                          onClick={() => {
                            navigate(item.path);
                            setIsOpen(false);
                            setQuery('');
                          }}
                          onMouseEnter={() => setSelectedIndex(actualIndex)}
                        >
                          <div className="w-5 h-5 rounded bg-sb flex items-center justify-center">
                             <User size={12} className="text-text-light" />
                          </div>
                          <span className="text-[13px] font-medium">{item.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {allItems.length === 0 && (
                  <div className="px-4 py-8 text-center text-[13px] text-text-muted">
                    No results found for "{query}"
                  </div>
                )}
              </div>
              
              <div className="border-t border-shell bg-main/50 px-4 py-3 flex items-center justify-between text-[11px] text-text-light">
                 <span>Use <kbd className="font-mono bg-white border border-border rounded px-1 py-0.5 mx-1">↑</kbd> <kbd className="font-mono bg-white border border-border rounded px-1 py-0.5 mr-1">↓</kbd> to navigate</span>
                 <span><kbd className="font-mono bg-white border border-border rounded px-1 py-0.5 mr-1">↵</kbd> to select</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
  );
}
