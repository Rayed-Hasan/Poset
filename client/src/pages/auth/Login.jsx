import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import {
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

// ── Animated 4-corner star decoration ──────────────────────────────────────
function StarDecoration({ size = 32, className = '', delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: 1.2, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      <VeloraLogoIcon size={size} className="text-white/20" />
    </motion.div>
  );
}

// ── Floating metric card ────────────────────────────────────────────────────
function MetricCard({ label, value, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
      className="bg-white/[0.06] border border-white/[0.08] rounded-2xl px-5 py-4 backdrop-blur-sm"
    >
      <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">{label}</p>
      <p className="text-[22px] font-bold text-white font-fira tracking-tight">{value}</p>
    </motion.div>
  );
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const workspaces = useAuthStore((s) => s.workspaces);
  const loading = useAuthStore((s) => s.loading);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await login(email, password);
      const pendingInviteToken = localStorage.getItem('pendingInviteToken');
      if (pendingInviteToken) {
        navigate(`/invite/${pendingInviteToken}`);
        return;
      }
      // Wait a moment for workspaces to load, then route appropriately
      setTimeout(() => {
        const wsId = localStorage.getItem('workspaceId');
        const currentWorkspaces = useAuthStore.getState().workspaces;
        if (currentWorkspaces.length === 0) {
          navigate('/quick-setup');
        } else {
          navigate('/dashboard');
        }
      }, 100);
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden bg-[#0f0e0c]">

      {/* ── LEFT PANEL: Dark Brand Section ────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:flex w-[48%] relative overflow-hidden flex-col bg-[#0f0e0c]"
      >
        {/* Fine grid texture overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Decorative star marks */}
        <StarDecoration size={180} className="absolute -top-16 -right-16 pointer-events-none" delay={0.3} />
        <StarDecoration size={80} className="absolute bottom-32 -left-8 pointer-events-none" delay={0.5} />
        <StarDecoration size={48} className="absolute top-1/2 right-12 pointer-events-none" delay={0.7} />

        {/* Subtle warm glow blob */}
        <div className="absolute bottom-0 left-0 w-[480px] h-[480px] rounded-full bg-[#c8b89a]/[0.06] blur-[120px] pointer-events-none" />

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between h-full p-14">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/[0.1] flex items-center justify-center">
              <VeloraLogoIcon size={18} className="text-white" animated />
            </div>
            <span className="text-[18px] font-semibold text-white tracking-[-0.03em] lowercase">velora</span>
          </motion.div>

          {/* Headline */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[11px] font-bold text-white/30 uppercase tracking-[0.2em] mb-5">
                AI Sales Intelligence Platform
              </p>
              <h1 className="text-[44px] font-bold text-white leading-[1.08] tracking-[-0.03em] mb-6 font-inter">
                The future of<br />
                <span className="text-[#c8b89a]">Sales Intelligence</span><br />
                is autonomous.
              </h1>
              <p className="text-[15px] text-white/40 max-w-[360px] leading-[1.7] font-medium">
                Deploy AI agents that qualify, nurture, and close leads 24&frasl;7 across every channel.
              </p>
            </motion.div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-3 mt-10">
              <MetricCard label="Conversations handled" value="2.4M+" delay={0.5} />
              <MetricCard label="Agent uptime" value="99.9%" delay={0.6} />
            </div>

            {/* Trust badge */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.6 }}
              className="mt-6 flex items-center gap-2"
            >
              <div className="w-4 h-4 rounded-full bg-[#27774a] flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
              <span className="text-[11px] text-white/30 font-medium">SOC2 Type II · GDPR Compliant · 256-bit AES Encryption</span>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* ── RIGHT PANEL: Login Form ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col bg-shell relative overflow-y-auto">
        {/* Subtle top-left glow on the form side */}
        <div className="absolute top-0 left-0 w-[300px] h-[300px] bg-[#c8b89a]/20 blur-[100px] pointer-events-none rounded-full" />

        <div className="flex-1 flex flex-col justify-center items-center px-8 py-16 relative z-10">
          <div className="w-full max-w-[400px]">

            {/* Mobile-only logo */}
            <div className="mb-10 flex lg:hidden items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-text-primary flex items-center justify-center">
                <VeloraLogoIcon size={16} className="text-sb" />
              </div>
              <span className="text-[17px] font-semibold text-text-primary tracking-[-0.03em] lowercase">velora</span>
            </div>

            {/* Heading */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="mb-9"
            >
              <h2 className="text-[30px] font-bold text-text-primary tracking-[-0.03em] mb-2 font-inter">
                Sign in to console
              </h2>
              <p className="text-[14px] text-text-muted font-medium leading-relaxed">
                Enter your credentials to manage your autonomous agents.
              </p>
            </motion.div>

            {/* Error state */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-accent-red-bg border-[0.5px] border-accent-red-text/20 rounded-xl flex items-start gap-3"
              >
                <AlertCircle size={15} className="text-accent-red-text shrink-0 mt-0.5" />
                <p className="text-[12px] text-accent-red-text font-semibold leading-relaxed">{error}</p>
              </motion.div>
            )}

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                  Work Email
                </label>
                <div className="relative group">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    disabled={isLoading}
                    className="w-full bg-white border-[0.5px] border-border rounded-[12px] pl-10 pr-4 py-[11px] text-[14px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-[11px] font-semibold text-text-muted hover:text-text-primary transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative group">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full bg-white border-[0.5px] border-border rounded-[12px] pl-10 pr-11 py-[11px] text-[14px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-light hover:text-text-primary transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <motion.button
                whileHover={{ scale: isLoading ? 1 : 1.01 }}
                whileTap={{ scale: isLoading ? 1 : 0.99 }}
                type="submit"
                disabled={isLoading}
                className="w-full mt-3 py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] transition-all flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 hover:bg-[#2a2a2a]"
              >
                {isLoading ? (
                  <><Loader2 size={17} className="animate-spin" /> Authenticating…</>
                ) : (
                  <>Access Dashboard <ArrowRight size={17} /></>
                )}
              </motion.button>
            </form>

            {/* Divider */}
            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t-[0.5px] border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-shell px-4 text-[11px] font-semibold text-text-light uppercase tracking-[0.12em]">
                  or continue with
                </span>
              </div>
            </div>

            {/* Google OAuth */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="button"
              onClick={async () => {
                try { await loginWithGoogle(); }
                catch { toast.error('Google sign-in failed. Please try again.'); }
              }}
              disabled={isLoading}
              className="w-full py-[11px] bg-white border-[0.5px] border-border text-text-primary text-[14px] font-semibold rounded-[12px] flex items-center justify-center gap-3 shadow-sm hover:shadow-md hover:border-text-muted/40 transition-all"
            >
              {/* Google icon */}
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.64 9.2045C17.64 8.5663 17.5827 7.9527 17.4764 7.3636H9V10.845H13.8436C13.635 11.97 13.0009 12.9231 12.0477 13.5613V15.8195H14.9564C16.6582 14.2527 17.64 11.9454 17.64 9.2045Z" fill="#4285F4"/>
                <path d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0477 13.5613C11.2418 14.1013 10.2109 14.4204 9 14.4204C6.65591 14.4204 4.67182 12.8372 3.96409 10.71H0.957275V13.0418C2.43818 15.9831 5.48182 18 9 18Z" fill="#34A853"/>
                <path d="M3.96409 10.71C3.78409 10.17 3.68182 9.5931 3.68182 9C3.68182 8.4068 3.78409 7.8299 3.96409 7.29V4.9581H0.957275C0.347727 6.1731 0 7.548 0 9C0 10.452 0.347727 11.8268 0.957275 13.0418L3.96409 10.71Z" fill="#FBBC05"/>
                <path d="M9 3.5795C10.3214 3.5795 11.5077 4.0336 12.4405 4.9254L15.0218 2.344C13.4632 0.891 11.4259 0 9 0C5.48182 0 2.43818 2.0168 0.957275 4.9581L3.96409 7.29C4.67182 5.1627 6.65591 3.5795 9 3.5795Z" fill="#EA4335"/>
              </svg>
              Sign in with Google
            </motion.button>

            {/* Sign up link */}
            <p className="mt-9 text-center text-[13px] text-text-muted font-medium">
              New to Velora?{' '}
              <Link to="/signup" className="text-text-primary font-bold hover:underline underline-offset-4 decoration-2">
                Create an account
              </Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="pb-8 text-center">
          <p className="text-[11px] text-text-light font-medium">
            © 2026 Velora Intelligence Corp.
            <span className="mx-2">·</span>
            <Link to="#" className="hover:text-text-muted transition-colors">Privacy</Link>
            <span className="mx-2">·</span>
            <Link to="#" className="hover:text-text-muted transition-colors">Security</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
