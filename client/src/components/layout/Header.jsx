import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useCreateBot } from '../../hooks/useApi';
import { useTheme } from '../../hooks/useTheme';
import { useState } from 'react';
import { Plus, X, Loader2, Bell, Menu, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Header({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useTheme();
  const [showNewBotModal, setShowNewBotModal] = useState(false);
  const [botName, setBotName] = useState('');
  const [botPersonality, setBotPersonality] = useState('');
  const { mutate: createBot, isPending: isCreating } = useCreateBot();

  const pathParts = location.pathname.split('/').filter(Boolean);
  const currentPage = pathParts.length > 1
    ? pathParts[1].charAt(0).toUpperCase() + pathParts[1].slice(1)
    : 'Overview';

  // Proper user initials from auth store
  const userInitials = (() => {
    const name = user?.user_metadata?.full_name || user?.email || '';
    const parts = name.split(/[\s@]/);
    return (parts[0]?.[0] || 'U').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
  })();

  const handleCreateBot = () => {
    if (!botName.trim()) return;
    createBot(
      { name: botName.trim(), personality: botPersonality.trim() || undefined },
      {
        onSuccess: () => {
          setBotName('');
          setBotPersonality('');
          setShowNewBotModal(false);
        },
      }
    );
  };

  return (
    <>
      <header className="h-[50px] bg-sb border-b-[0.5px] border-border flex items-center px-4 md:px-6 gap-3 shrink-0">
        {/* Mobile Menu Toggle */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-1.5 rounded-md hover:bg-main transition-colors text-text-secondary"
        >
          <Menu size={20} />
        </button>

        {/* Breadcrumbs */}
        <span className="hidden sm:inline text-[12px] text-[#aaa]">Velora</span>
        <span className="hidden sm:inline text-[12px] text-[#ccc]">/</span>
        <span className="text-[12px] text-text-primary font-medium">{currentPage}</span>

        {/* Right Actions */}
        <div className="ml-auto flex items-center gap-2">
          {/* New Bot Button — now functional */}
          <button
            onClick={() => setShowNewBotModal(true)}
            className="hidden sm:flex px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer border-[0.5px] border-border bg-text-primary text-shell hover:opacity-90 transition-opacity items-center gap-1.5"
          >
            <Plus size={13} />
            New Bot
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            className="w-7 h-7 rounded-md border-[0.5px] border-border bg-main flex items-center justify-center cursor-pointer hover:bg-white transition-colors"
          >
            {theme === 'dark' ? <Sun size={13} className="text-text-secondary" /> : <Moon size={13} className="text-text-secondary" />}
          </button>

          {/* Bell — navigates to inbox where messages live */}
          <button
            onClick={() => navigate('/dashboard/inbox')}
            title="View Inbox"
            className="w-7 h-7 rounded-md border-[0.5px] border-border bg-main flex items-center justify-center cursor-pointer relative hover:bg-white transition-colors"
          >
            <Bell size={13} className="text-text-secondary" />
          </button>

          {/* Avatar — clicking opens sidebar user menu (sidebar handles logout) */}
          <div
            title={user?.user_metadata?.full_name || user?.email}
            className="w-7 h-7 rounded-full bg-text-primary text-[11px] font-semibold text-sb flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
          >
            {userInitials}
          </div>
        </div>
      </header>

      {/* New Bot Modal */}
      <AnimatePresence>
        {showNewBotModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowNewBotModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-[20px] shadow-2xl w-full max-w-[440px] p-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowNewBotModal(false)}
                className="absolute top-4 right-4 p-1.5 text-text-light hover:text-text-primary hover:bg-main rounded-lg transition-all"
              >
                <X size={16} />
              </button>

              <div className="mb-6">
                <h2 className="text-[20px] font-bold text-text-primary tracking-tight mb-1">
                  Create AI Agent
                </h2>
                <p className="text-[13px] text-text-muted font-medium">
                  Deploy a new autonomous sales agent to handle conversations.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                    Agent Name
                  </label>
                  <input
                    type="text"
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    placeholder="e.g. Sales Assistant, Support Bot"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && handleCreateBot()}
                    className="w-full bg-main/30 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:bg-white transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                    Personality / Role <span className="normal-case font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={botPersonality}
                    onChange={(e) => setBotPersonality(e.target.value)}
                    placeholder="e.g. Friendly SaaS sales representative"
                    className="w-full bg-main/30 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={() => setShowNewBotModal(false)}
                  className="flex-1 py-2.5 bg-white border-[0.5px] border-border text-text-primary text-[13px] font-bold rounded-[10px] hover:bg-main transition-all"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ scale: isCreating ? 1 : 1.01 }}
                  whileTap={{ scale: isCreating ? 1 : 0.99 }}
                  onClick={handleCreateBot}
                  disabled={isCreating || !botName.trim()}
                  className="flex-1 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 hover:bg-[#2a2a2a] transition-all"
                >
                  {isCreating ? (
                    <><Loader2 size={15} className="animate-spin" /> Creating…</>
                  ) : (
                    <>Deploy Agent</>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
