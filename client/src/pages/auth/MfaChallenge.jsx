import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import {
    Lock,
    ArrowRight,
    Loader2,
    AlertCircle,
    Smartphone,
    ShieldCheck
} from 'lucide-react';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

export default function MfaChallenge() {
    const [verificationCode, setVerificationCode] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    
    const navigate = useNavigate();
    const location = useLocation();
    const user = useAuthStore(s => s.user);
    const setMfaVerified = useAuthStore(s => s.setMfaVerified);
    const loadWorkspaces = useAuthStore(s => s.loadWorkspaces);

    // Redirect to login if no user session
    useEffect(() => {
        if (!user) {
            navigate('/login');
        }
    }, [user, navigate]);

    const handleVerify = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/mfa/challenge/verify`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ code: verificationCode })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Invalid verification code');
            
            toast.success('Login verified!');
            setMfaVerified(true);
            await loadWorkspaces();
            
            // Redirect to original destination or dashboard
            const from = location.state?.from?.pathname || '/dashboard';
            navigate(from, { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0f0e0c] flex items-center justify-center p-6">
            <div className="w-full max-w-[420px]">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-shell border border-border rounded-[24px] overflow-hidden shadow-2xl shadow-black/50"
                >
                    {/* Header */}
                    <div className="p-10 pb-6 flex flex-col items-center text-center">
                        <div className="w-14 h-14 rounded-2xl bg-text-primary flex items-center justify-center mb-6">
                            <Lock size={28} className="text-shell" />
                        </div>
                        <h1 className="text-[26px] font-bold text-text-primary tracking-tight mb-2">
                            Two-Factor Auth
                        </h1>
                        <p className="text-[14px] text-text-muted font-medium max-w-[280px]">
                            Enter the 6-digit code from your authenticator app to sign in.
                        </p>
                    </div>

                    <div className="p-10 pt-4">
                        {error && (
                            <div className="mb-6 p-4 bg-accent-red-bg border-[0.5px] border-accent-red-text/20 rounded-xl flex items-start gap-3">
                                <AlertCircle size={15} className="text-accent-red-text shrink-0 mt-0.5" />
                                <p className="text-[12px] text-accent-red-text font-semibold leading-relaxed">{error}</p>
                            </div>
                        )}

                        <form onSubmit={handleVerify} className="space-y-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                                    Verification Code
                                </label>
                                <div className="relative group">
                                    <Smartphone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                                    <input
                                        type="text"
                                        required
                                        autoFocus
                                        maxLength={6}
                                        value={verificationCode}
                                        onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, ''))}
                                        placeholder="000000"
                                        disabled={isLoading}
                                        className="w-full bg-white border-[0.5px] border-border rounded-[12px] pl-10 pr-4 py-[11px] text-[18px] font-fira font-bold text-text-primary tracking-[0.3em] placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                                    />
                                </div>
                            </div>

                            <motion.button
                                whileHover={{ scale: isLoading ? 1 : 1.01 }}
                                whileTap={{ scale: isLoading ? 1 : 0.99 }}
                                type="submit"
                                disabled={isLoading || verificationCode.length !== 6}
                                className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] flex items-center justify-center gap-2.5 hover:bg-[#2a2a2a] transition-all disabled:opacity-50 shadow-lg"
                            >
                                {isLoading ? <Loader2 size={17} className="animate-spin" /> : <>Verify Login <ArrowRight size={17} /></>}
                            </motion.button>

                            <button
                                type="button"
                                onClick={() => {
                                    useAuthStore.getState().logout();
                                    navigate('/login');
                                }}
                                disabled={isLoading}
                                className="w-full text-[12px] font-semibold text-text-muted hover:text-text-primary transition-colors text-center"
                            >
                                Cancel and sign out
                            </button>
                        </form>
                    </div>
                </motion.div>

                {/* Secure Badge */}
                <div className="mt-8 flex items-center justify-center gap-2 opacity-30">
                    <ShieldCheck size={14} className="text-white" />
                    <span className="text-[11px] font-bold text-white uppercase tracking-[0.15em]">Secure Authentication</span>
                </div>
            </div>
        </div>
    );
}
