import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import {
    ShieldCheck,
    ArrowRight,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Copy,
    Smartphone
} from 'lucide-react';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

export default function MfaSetup() {
    const [step, setStep] = useState(1); // 1: Intro, 2: Scan QR, 3: Verify
    const [isLoading, setIsLoading] = useState(false);
    const [mfaData, setMfaData] = useState(null);
    const [verificationCode, setVerificationCode] = useState('');
    const [error, setError] = useState('');
    
    const navigate = useNavigate();
    const user = useAuthStore(s => s.user);
    const setMfaEnabled = useAuthStore(s => s.setMfaEnabled);
    const setMfaVerified = useAuthStore(s => s.setMfaVerified);

    // Placeholder for API calls (will be integrated with authStore later)
    const startEnrollment = async () => {
        setIsLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/mfa/enroll/start`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to start MFA enrollment');
            setMfaData(data);
            setStep(2);
        } catch (err) {
            setError(err.message);
            toast.error(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const verifyEnrollment = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/mfa/enroll/verify`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ code: verificationCode })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Invalid verification code');
            
            toast.success('MFA enabled successfully!');
            setMfaEnabled(true);
            setMfaVerified(true);
            setStep(4); // Success step
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
        toast.success('Secret copied to clipboard');
    };

    if (!user) {
        navigate('/login');
        return null;
    }

    return (
        <div className="min-h-screen bg-[#0f0e0c] flex items-center justify-center p-6">
            <div className="w-full max-w-[480px]">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-shell border border-border rounded-[24px] overflow-hidden shadow-2xl shadow-black/50"
                >
                    {/* Header */}
                    <div className="p-8 pb-4 flex flex-col items-center text-center">
                        <div className="w-14 h-14 rounded-2xl bg-text-primary flex items-center justify-center mb-6">
                            <ShieldCheck size={28} className="text-shell" />
                        </div>
                        <h1 className="text-[28px] font-bold text-text-primary tracking-tight mb-2">
                            Two-Factor Authentication
                        </h1>
                        <p className="text-[14px] text-text-muted font-medium max-w-[320px]">
                            Add an extra layer of security to your Velora account using TOTP.
                        </p>
                    </div>

                    <div className="p-8 pt-4">
                        {error && (
                            <div className="mb-6 p-4 bg-accent-red-bg border-[0.5px] border-accent-red-text/20 rounded-xl flex items-start gap-3">
                                <AlertCircle size={15} className="text-accent-red-text shrink-0 mt-0.5" />
                                <p className="text-[12px] text-accent-red-text font-semibold">{error}</p>
                            </div>
                        )}

                        {/* Step 1: Intro */}
                        {step === 1 && (
                            <div className="space-y-6">
                                <div className="space-y-4">
                                    <div className="flex gap-4 items-start">
                                        <div className="w-6 h-6 rounded-full bg-text-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                                            <span className="text-[11px] font-bold text-text-primary">1</span>
                                        </div>
                                        <p className="text-[13px] text-text-muted font-medium leading-relaxed">
                                            Install an authenticator app like Google Authenticator, Authy, or Microsoft Authenticator on your mobile device.
                                        </p>
                                    </div>
                                    <div className="flex gap-4 items-start">
                                        <div className="w-6 h-6 rounded-full bg-text-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                                            <span className="text-[11px] font-bold text-text-primary">2</span>
                                        </div>
                                        <p className="text-[13px] text-text-muted font-medium leading-relaxed">
                                            Scan a QR code to link your account.
                                        </p>
                                    </div>
                                    <div className="flex gap-4 items-start">
                                        <div className="w-6 h-6 rounded-full bg-text-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                                            <span className="text-[11px] font-bold text-text-primary">3</span>
                                        </div>
                                        <p className="text-[13px] text-text-muted font-medium leading-relaxed">
                                            Enter the 6-digit verification code from your app.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={startEnrollment}
                                    disabled={isLoading}
                                    className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-all disabled:opacity-50"
                                >
                                    {isLoading ? <Loader2 size={17} className="animate-spin" /> : <>Get Started <ArrowRight size={17} /></>}
                                </button>
                            </div>
                        )}

                        {/* Step 2: Scan QR */}
                        {step === 2 && mfaData && (
                            <div className="space-y-6 flex flex-col items-center">
                                <p className="text-[13px] text-text-muted font-medium text-center mb-2">
                                    Scan this QR code with your authenticator app:
                                </p>
                                <div className="p-4 bg-white rounded-2xl border border-border shadow-inner">
                                    <img src={mfaData.qrCodeUrl} alt="MFA QR Code" className="w-48 h-48" />
                                </div>
                                <div className="w-full space-y-3">
                                    <p className="text-[11px] font-bold text-text-muted uppercase tracking-wider text-center">
                                        Or enter the secret manually
                                    </p>
                                    <div className="flex items-center gap-2 bg-white border border-border rounded-xl p-3">
                                        <code className="flex-1 text-[13px] font-fira font-medium text-text-primary truncate">
                                            {mfaData.secret}
                                        </code>
                                        <button 
                                            onClick={() => copyToClipboard(mfaData.secret)}
                                            className="p-1.5 hover:bg-shell rounded-lg text-text-muted hover:text-text-primary transition-colors"
                                        >
                                            <Copy size={14} />
                                        </button>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setStep(3)}
                                    className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-all"
                                >
                                    I've scanned the code <ArrowRight size={17} />
                                </button>
                                <button 
                                    onClick={() => setStep(1)}
                                    className="text-[12px] font-semibold text-text-muted hover:text-text-primary transition-colors"
                                >
                                    Back to instructions
                                </button>
                            </div>
                        )}

                        {/* Step 3: Verify */}
                        {step === 3 && (
                            <form onSubmit={verifyEnrollment} className="space-y-6">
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
                                    <p className="text-[11px] text-text-muted font-medium ml-0.5">
                                        Enter the 6-digit code from your app to confirm setup.
                                    </p>
                                </div>
                                <button
                                    type="submit"
                                    disabled={isLoading || verificationCode.length !== 6}
                                    className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-all disabled:opacity-50 shadow-lg"
                                >
                                    {isLoading ? <Loader2 size={17} className="animate-spin" /> : <>Verify & Enable <CheckCircle2 size={17} /></>}
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => setStep(2)}
                                    disabled={isLoading}
                                    className="w-full text-[12px] font-semibold text-text-muted hover:text-text-primary transition-colors text-center"
                                >
                                    Back to QR code
                                </button>
                            </form>
                        )}

                        {/* Step 4: Success */}
                        {step === 4 && (
                            <div className="space-y-6 flex flex-col items-center py-4">
                                <motion.div
                                    initial={{ scale: 0.8, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    className="w-20 h-20 rounded-full bg-accent-green-bg flex items-center justify-center mb-2"
                                >
                                    <CheckCircle2 size={40} className="text-accent-green-text" />
                                </motion.div>
                                <div className="text-center">
                                    <h3 className="text-[20px] font-bold text-text-primary mb-2">MFA is Active</h3>
                                    <p className="text-[13px] text-text-muted font-medium leading-relaxed">
                                        Your account is now protected with two-factor authentication. You'll be asked for a code whenever you sign in.
                                    </p>
                                </div>
                                <button
                                    onClick={() => navigate('/dashboard')}
                                    className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-all"
                                >
                                    Go to Dashboard <ArrowRight size={17} />
                                </button>
                            </div>
                        )}
                    </div>
                </motion.div>
                
                {/* Branding footer */}
                <div className="mt-8 flex items-center justify-center gap-2.5 opacity-40">
                    <VeloraLogoIcon size={14} className="text-white" />
                    <span className="text-[12px] font-semibold text-white lowercase tracking-tight">velora security</span>
                </div>
            </div>
        </div>
    );
}
