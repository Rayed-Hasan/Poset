import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { 
  Mail, 
  Lock, 
  ArrowRight, 
  CheckCircle2,
  Globe,
  Loader2,
  AlertCircle
} from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email, password);
      
      // Check if user has workspaces — if not, redirect to onboarding
      const wsId = localStorage.getItem('workspaceId');
      if (wsId) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      console.error('[Login] Error:', err);
      setError(err.message || 'Invalid email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grow flex bg-shell overflow-hidden">
      {/* Left Pane: Brand Section */}
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="hidden lg:flex w-[45%] relative overflow-hidden bg-text-primary"
      >
        <img 
          src="/auth-bg.png" 
          alt="Velora AI" 
          className="absolute inset-0 w-full h-full object-cover opacity-60 scale-105"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-text-primary via-text-primary/40 to-transparent" />
        
        <div className="relative z-10 p-16 flex flex-col justify-between h-full">
           <div>
             <div className="flex items-center gap-2 mb-12">
               <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-lg">
                 <div className="w-5 h-5 bg-text-primary rounded-sm" />
               </div>
               <span className="text-[24px] font-bold text-white tracking-tight">Velora</span>
             </div>
             
             <h1 className="text-[42px] font-bold text-white leading-[1.1] tracking-tight mb-6 font-inter">
               The future of <br />
               <span className="text-accent-purp-bg">Sales Intelligence</span> <br />
               is autonomous.
             </h1>
             
             <p className="text-[16px] text-white/60 max-w-[420px] leading-relaxed font-inter">
               Deploy specialized AI agents that qualify, nurture, and close leads 24/7 across every channel.
             </p>
           </div>

           <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                 {[
                   { label: 'Conversations', val: '2.4M+' },
                   { label: 'Agent Uptime', val: '99.9%' }
                 ].map((stat, i) => (
                   <div key={i} className="p-4 bg-white/5 border-[0.5px] border-white/10 rounded-2xl backdrop-blur-md">
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">{stat.label}</p>
                      <p className="text-[18px] font-bold text-white font-fira">{stat.val}</p>
                   </div>
                 ))}
              </div>
              <div className="flex items-center gap-3 text-[12px] text-white/40 font-medium italic">
                <CheckCircle2 size={14} className="text-accent-green-text" /> 
                SOC2 Type II & GDPR Compliant Infrastructure
              </div>
           </div>
        </div>
      </motion.div>

      {/* Right Pane: Login Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-8 lg:p-24 relative">
        <div className="w-full max-w-[400px]">
           <div className="mb-10 block lg:hidden">
              <div className="flex items-center gap-2 mb-2">
                 <div className="w-8 h-8 bg-text-primary rounded-lg flex items-center justify-center">
                   <div className="w-4 h-4 bg-white rounded-sm" />
                 </div>
                 <span className="text-[18px] font-bold text-text-primary tracking-tight">Velora</span>
              </div>
           </div>

           <div className="mb-10">
              <h2 className="text-[28px] font-bold text-text-primary tracking-tight mb-2 font-inter">Sign in to console</h2>
              <p className="text-[14px] text-text-muted font-medium">
                Enter your credentials to manage your autonomous agents.
              </p>
           </div>

           {error && (
             <motion.div 
               initial={{ opacity: 0, y: -10 }}
               animate={{ opacity: 1, y: 0 }}
               className="mb-6 p-4 bg-accent-red-bg border-[0.5px] border-accent-red-text/20 rounded-xl flex items-start gap-3"
             >
               <AlertCircle size={16} className="text-accent-red-text shrink-0 mt-0.5" />
               <p className="text-[12px] text-accent-red-text font-bold">{error}</p>
             </motion.div>
           )}

           <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Work Email</label>
                <div className="relative group">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    disabled={isLoading}
                    className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm disabled:opacity-50" 
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-end mb-0.5">
                   <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Password</label>
                   <Link to="/forgot-password" className="text-[11px] font-bold text-text-muted hover:text-text-primary transition-colors">Forgot password?</Link>
                </div>
                <div className="relative group">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                  <input 
                    type="password" 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm disabled:opacity-50" 
                  />
                </div>
              </div>

              <motion.button 
                whileHover={{ scale: isLoading ? 1 : 1.01 }}
                whileTap={{ scale: isLoading ? 1 : 0.99 }}
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-text-primary text-shell text-[14px] font-bold rounded-xl hover:bg-[#2a2a2a] transition-all flex items-center justify-center gap-2 shadow-xl mt-8 disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Access Dashboard
                    <ArrowRight size={18} />
                  </>
                )}
              </motion.button>
           </form>

           <div className="relative my-10">
              <div className="absolute inset-0 flex items-center">
                 <div className="w-full border-t-[0.5px] border-border"></div>
              </div>
              <div className="relative flex justify-center text-[11px] font-bold uppercase tracking-widest">
                 <span className="bg-shell px-4 text-text-light">or connect with</span>
              </div>
           </div>

           <motion.button 
             whileHover={{ scale: 1.01, backgroundColor: '#f9fafb' }}
             whileTap={{ scale: 0.99 }}
             type="button"
             onClick={async () => {
               try {
                 await loginWithGoogle();
               } catch {
                 toast.error('Google sign-in failed. Please try again.');
               }
             }}
             disabled={isLoading}
             className="w-full py-3 bg-white border-[0.5px] border-border text-text-primary text-[14px] font-bold rounded-xl transition-all flex items-center justify-center gap-3 shadow-sm"
           >
              <Globe size={18} className="text-text-primary" />
              Sign in with Google
           </motion.button>

           <p className="mt-10 text-center text-[13px] text-text-muted font-bold">
             New to Velora? <Link to="/signup" className="text-text-primary hover:underline underline-offset-4 decoration-2">Create an account</Link>
           </p>
        </div>

        <div className="absolute bottom-8 text-[11px] text-text-light font-medium flex items-center gap-4">
           <span>© 2026 Velora Intelligence Corp.</span>
           <span className="w-1 h-1 bg-border rounded-full" />
           <Link to="#" className="hover:text-text-muted transition-colors">Privacy Policy</Link>
           <span className="w-1 h-1 bg-border rounded-full" />
           <Link to="#" className="hover:text-text-muted transition-colors">Security</Link>
        </div>
      </div>
    </div>
  );
}
