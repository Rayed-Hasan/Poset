import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Mail, 
  Lock, 
  ArrowRight, 
  User,
  Building,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { cn } from '../../lib/utils';

export default function Signup() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    password: ''
  });
  const navigate = useNavigate();

  const handleSignup = (e) => {
    e.preventDefault();
    // Logic later... for now just navigate to onboarding
    navigate('/onboarding');
  };

  return (
    <div className="min-h-screen grow flex bg-shell overflow-hidden">
      {/* Left Pane: Futuristic Brand Section */}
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
               Start your journey <br />
               into <span className="text-accent-purp-bg">Autonomous Sales</span>.
             </h1>
             
             <p className="text-[16px] text-white/60 max-w-[420px] leading-relaxed font-inter">
               Join 500+ forward-thinking organizations scaling their revenue with specialized AI workers.
             </p>
           </div>

           <div className="bg-white/5 border-[0.5px] border-white/10 p-6 rounded-2xl backdrop-blur-md max-w-[340px]">
              <div className="flex -space-x-2 mb-4">
                 {[1, 2, 3, 4].map(i => (
                   <div key={i} className="w-8 h-8 rounded-full border-2 border-text-primary bg-main" />
                 ))}
                 <div className="w-8 h-8 rounded-full border-2 border-text-primary bg-accent-purp-bg flex items-center justify-center text-[10px] font-bold text-accent-purp-text">+82</div>
              </div>
              <p className="text-[12px] text-white/80 font-medium leading-relaxed italic">
                "Velora has transformed our SDR team. Our lead response time dropped from 4 hours to 4 seconds."
              </p>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mt-2">— VP of Sales, Nexus Corp</p>
           </div>
        </div>
      </motion.div>

      {/* Right Pane: Signup Form Section */}
      <div className="flex-1 flex flex-col justify-center items-center p-8 lg:p-24 relative">
        <div className="w-full max-w-[400px]">
           <div className="mb-10">
              <h2 className="text-[28px] font-bold text-text-primary tracking-tight mb-2 font-inter">Create account</h2>
              <p className="text-[14px] text-text-muted font-medium">
                Build your AI workforce in minutes.
              </p>
           </div>

           <form onSubmit={handleSignup} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Full Name</label>
                  <div className="relative group">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                    <input 
                      type="text" 
                      required
                      placeholder="Jane Doe"
                      className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm" 
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Company</label>
                  <div className="relative group">
                    <Building size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                    <input 
                      type="text" 
                      required
                      placeholder="Acme Inc"
                      className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm" 
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Work Email</label>
                <div className="relative group">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                  <input 
                    type="email" 
                    required
                    placeholder="name@company.com"
                    className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm" 
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Secure Password</label>
                <div className="relative group">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                  <input 
                    type="password" 
                    required
                    placeholder="••••••••"
                    className="w-full bg-white border-[0.5px] border-border rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/5 transition-all shadow-sm" 
                  />
                </div>
              </div>

              <motion.button 
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                className="w-full py-3.5 bg-text-primary text-shell text-[14px] font-bold rounded-xl hover:bg-[#2a2a2a] transition-all flex items-center justify-center gap-2 shadow-xl mt-6"
              >
                Create Instance
                <ArrowRight size={18} />
              </motion.button>
           </form>

           <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                 <div className="w-full border-t-[0.5px] border-border"></div>
              </div>
              <div className="relative flex justify-center text-[11px] font-bold uppercase tracking-widest">
                 <span className="bg-shell px-4 text-text-light">or sign up with</span>
              </div>
           </div>

           <motion.button 
             whileHover={{ scale: 1.01, backgroundColor: '#f9fafb' }}
             whileTap={{ scale: 0.99 }}
             className="w-full py-3 bg-white border-[0.5px] border-border text-text-primary text-[14px] font-bold rounded-xl transition-all flex items-center justify-center gap-3 shadow-sm"
           >
              <Globe size={18} className="text-text-primary" />
              Sign up with Google
           </motion.button>

           <p className="mt-8 text-center text-[13px] text-text-muted font-bold">
             Already have an account? <Link to="/login" className="text-text-primary hover:underline underline-offset-4 decoration-2">Sign in</Link>
           </p>
        </div>

        <div className="mt-12 max-w-[400px] flex items-start gap-3 p-4 bg-accent-green-bg/30 border-[0.5px] border-accent-green-text/10 rounded-xl">
           <CheckCircle2 size={16} className="text-accent-green-text shrink-0 mt-0.5" />
           <p className="text-[11px] text-text-secondary leading-relaxed font-bold">
             By joining, you agree to our Terms of Service and Data Processing Exhibit. We protect your data with end-to-end encryption.
           </p>
        </div>
      </div>
    </div>
  );
}
