import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { getDeviceFingerprint } from '../../lib/deviceFingerprint';
import { buildCheckoutIntentSearch, parseCheckoutIntent } from '../../lib/checkoutIntent';
import {
  Mail,
  Lock,
  ArrowRight,
  User,
  Building,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Shield,
} from 'lucide-react';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

// ── Decorative 4-corner star ────────────────────────────────────────────────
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

// ── Social proof card ───────────────────────────────────────────────────────
function TestimonialCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="bg-white/[0.05] border border-white/[0.07] rounded-2xl p-6 backdrop-blur-sm max-w-[360px]"
    >
      {/* Avatar cluster  */}
      <div className="flex -space-x-2 mb-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="w-8 h-8 rounded-full border-[1.5px] border-[#0f0e0c] bg-[#2a2826]"
          />
        ))}
        <div className="w-8 h-8 rounded-full border-[1.5px] border-[#0f0e0c] bg-[#c8b89a]/20 flex items-center justify-center text-[10px] font-bold text-[#c8b89a]">
          +82
        </div>
      </div>
      <p className="text-[13px] text-white/60 font-medium leading-relaxed italic mb-3">
        "Velora transformed our SDR team. Lead response time dropped from 4 hours to 4 seconds."
      </p>
      <p className="text-[10px] font-bold text-white/25 uppercase tracking-[0.15em]">
        — VP of Sales, Nexus Corp
      </p>
    </motion.div>
  );
}

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const signup = useAuthStore((s) => s.signup);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);

  const hasCheckoutIntent =
    searchParams.has('plan') || searchParams.has('billing') || searchParams.has('autostart');
  const checkoutIntent = parseCheckoutIntent(searchParams);
  const signupSource = searchParams.get('source') || '';

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await signup({
        email,
        password,
        fullName: name,
        companyName: company,
        deviceFingerprint: getDeviceFingerprint(),
      });
      const pendingInviteToken = localStorage.getItem('pendingInviteToken');
      if (pendingInviteToken) {
        navigate(`/invite/${pendingInviteToken}`);
        return;
      }
      const onboardingParams = new URLSearchParams();
      if (hasCheckoutIntent) {
        const intent = buildCheckoutIntentSearch(checkoutIntent);
        const intentParams = new URLSearchParams(intent.startsWith('?') ? intent.slice(1) : intent);
        intentParams.forEach((value, key) => onboardingParams.set(key, value));
      }
      if (signupSource) onboardingParams.set('source', signupSource);
      const onboardingSearch = onboardingParams.toString();
      // Redirect to quick setup for new Option B flow
      const quickSetupParams = new URLSearchParams();
      if (hasCheckoutIntent) {
        const intent = buildCheckoutIntentSearch(checkoutIntent);
        const intentParams = new URLSearchParams(intent.startsWith('?') ? intent.slice(1) : intent);
        intentParams.forEach((value, key) => quickSetupParams.set(key, value));
      }
      if (signupSource) quickSetupParams.set('source', signupSource);
      const quickSetupSearch = quickSetupParams.toString();
      navigate(`/quick-setup${quickSetupSearch ? `?${quickSetupSearch}` : ''}`);
    } catch (err) {
      setError(err.message || 'Failed to create account.');
    } finally {
      setIsLoading(false);
    }
  };

  // password strength
  const pwStrength = password.length === 0 ? 0
    : password.length < 8 ? 1
    : password.length < 12 ? 2
    : 3;
  const pwColors = ['', 'bg-accent-red-text', 'bg-accent-amb-text', 'bg-accent-green-text'];
  const pwLabels = ['', 'Weak', 'Good', 'Strong'];

  return (
    <div className="min-h-screen flex overflow-hidden bg-[#0f0e0c]">

      {/* ── LEFT PANEL ─────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:flex w-[46%] relative overflow-hidden flex-col bg-[#0f0e0c]"
      >
        {/* Grid texture */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Star decorations */}
        <StarDecoration size={200} className="absolute -top-20 -right-20 pointer-events-none" delay={0.3} />
        <StarDecoration size={64} className="absolute bottom-40 -left-6 pointer-events-none" delay={0.55} />
        <StarDecoration size={36} className="absolute top-1/2 right-16 pointer-events-none" delay={0.75} />

        {/* Warm glow */}
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] rounded-full bg-[#c8b89a]/[0.05] blur-[120px] pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between h-full p-14">
          {/* Logo  */}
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

          {/* Body */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[11px] font-bold text-white/30 uppercase tracking-[0.2em] mb-5">
                Join 500+ high-growth teams
              </p>
              <h1 className="text-[44px] font-bold text-white leading-[1.08] tracking-[-0.03em] mb-6 font-inter">
                Start your journey<br />
                into <span className="text-[#c8b89a]">Autonomous</span><br />
                Sales.
              </h1>
              <p className="text-[15px] text-white/40 max-w-[340px] leading-[1.7] font-medium">
                Deploy specialized AI agents that qualify, nurture, and close leads 24/7 across every channel.
              </p>
            </motion.div>

            {/* Testimonial */}
            <div className="mt-10">
              <TestimonialCard />
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── RIGHT PANEL: Signup Form ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col bg-shell relative overflow-y-auto">
        {/* Warm glow */}
        <div className="absolute top-0 right-0 w-[280px] h-[280px] bg-[#c8b89a]/15 blur-[100px] pointer-events-none rounded-full" />

        <div className="flex-1 flex flex-col justify-center items-center px-8 py-16 relative z-10">
          <div className="w-full max-w-[420px]">

            {/* Mobile logo */}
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
                Create your account
              </h2>
              <p className="text-[14px] text-text-muted font-medium leading-relaxed">
                Build your AI workforce in minutes. No credit card required.
              </p>
            </motion.div>

            {/* Error */}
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

            {/* Google OAuth — top (easier to find) */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="button"
              onClick={async () => {
                try {
                  if (hasCheckoutIntent)
                    sessionStorage.setItem('velora.checkout_intent', buildCheckoutIntentSearch(checkoutIntent));
                  else
                    sessionStorage.removeItem('velora.checkout_intent');

                  if (signupSource)
                    sessionStorage.setItem('velora.signup_source', signupSource);
                  else
                    sessionStorage.removeItem('velora.signup_source');

                  await loginWithGoogle();
                } catch {
                  toast.error('Google sign-in failed. Please try again.');
                }
              }}
              disabled={isLoading}
              className="w-full mb-6 py-[11px] bg-white border-[0.5px] border-border text-text-primary text-[14px] font-semibold rounded-[12px] flex items-center justify-center gap-3 shadow-sm hover:shadow-md hover:border-text-muted/40 transition-all"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M17.64 9.2045C17.64 8.5663 17.5827 7.9527 17.4764 7.3636H9V10.845H13.8436C13.635 11.97 13.0009 12.9231 12.0477 13.5613V15.8195H14.9564C16.6582 14.2527 17.64 11.9454 17.64 9.2045Z" fill="#4285F4"/>
                <path d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0477 13.5613C11.2418 14.1013 10.2109 14.4204 9 14.4204C6.65591 14.4204 4.67182 12.8372 3.96409 10.71H0.957275V13.0418C2.43818 15.9831 5.48182 18 9 18Z" fill="#34A853"/>
                <path d="M3.96409 10.71C3.78409 10.17 3.68182 9.5931 3.68182 9C3.68182 8.4068 3.78409 7.8299 3.96409 7.29V4.9581H0.957275C0.347727 6.1731 0 7.548 0 9C0 10.452 0.347727 11.8268 0.957275 13.0418L3.96409 10.71Z" fill="#FBBC05"/>
                <path d="M9 3.5795C10.3214 3.5795 11.5077 4.0336 12.4405 4.9254L15.0218 2.344C13.4632 0.891 11.4259 0 9 0C5.48182 0 2.43818 2.0168 0.957275 4.9581L3.96409 7.29C4.67182 5.1627 6.65591 3.5795 9 3.5795Z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </motion.button>

            {/* Divider */}
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t-[0.5px] border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-shell px-4 text-[11px] font-semibold text-text-light uppercase tracking-[0.12em]">
                  or sign up with email
                </span>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSignup} className="space-y-4">
              {/* Name + Company row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                    Full Name
                  </label>
                  <div className="relative group">
                    <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isLoading}
                      placeholder="Jane Doe"
                      className="w-full bg-white border-[0.5px] border-border rounded-[10px] pl-9 pr-3 py-[10px] text-[13px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                    Company
                  </label>
                  <div className="relative group">
                    <Building size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      disabled={isLoading}
                      placeholder="Acme Inc"
                      className="w-full bg-white border-[0.5px] border-border rounded-[10px] pl-9 pr-3 py-[10px] text-[13px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                  Work Email
                </label>
                <div className="relative group">
                  <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    placeholder="name@company.com"
                    className="w-full bg-white border-[0.5px] border-border rounded-[12px] pl-10 pr-4 py-[11px] text-[14px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Password with strength indicator */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-[0.14em] ml-0.5">
                  Password
                </label>
                <div className="relative group">
                  <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    placeholder="Min. 8 characters"
                    className="w-full bg-white border-[0.5px] border-border rounded-[12px] pl-10 pr-11 py-[11px] text-[14px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-light hover:text-text-primary transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {/* Password strength bar */}
                {password.length > 0 && (
                  <div className="flex items-center gap-2 px-0.5 mt-1">
                    <div className="flex gap-1 flex-1">
                      {[1, 2, 3].map((level) => (
                        <div
                          key={level}
                          className={`h-[3px] flex-1 rounded-full transition-all duration-300 ${pwStrength >= level ? pwColors[pwStrength] : 'bg-border'}`}
                        />
                      ))}
                    </div>
                    <span className={`text-[10px] font-bold ${pwStrength === 1 ? 'text-accent-red-text' : pwStrength === 2 ? 'text-accent-amb-text' : 'text-accent-green-text'}`}>
                      {pwLabels[pwStrength]}
                    </span>
                  </div>
                )}
              </div>

              {/* Terms & Conditions checkbox */}
              <div className="flex items-start gap-3 px-0.5">
                <div className="relative flex items-center justify-center mt-0.5">
                  <input
                    id="terms-accept"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    disabled={isLoading}
                    className="w-4 h-4 rounded border-border accent-text-primary cursor-pointer shrink-0 disabled:opacity-50"
                  />
                </div>
                <label
                  htmlFor="terms-accept"
                  className="text-[12px] text-text-secondary leading-relaxed cursor-pointer select-none"
                >
                  I agree to Velora&apos;s{' '}
                  <Link
                    to="/legal/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-text-primary font-semibold underline underline-offset-2 hover:opacity-80"
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/legal/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-text-primary font-semibold underline underline-offset-2 hover:opacity-80"
                  >
                    Privacy Policy
                  </Link>
                  . I understand my data is processed per Velora&apos;s privacy practices.
                </label>
              </div>

              {/* Submit */}
              <motion.button
                whileHover={{ scale: isLoading || !termsAccepted ? 1 : 1.01 }}
                whileTap={{ scale: isLoading || !termsAccepted ? 1 : 0.99 }}
                type="submit"
                disabled={isLoading || !termsAccepted}
                className="w-full mt-2 py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] transition-all flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 hover:bg-[#2a2a2a] disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <><Loader2 size={17} className="animate-spin" /> Creating Account…</>
                ) : (
                  <>Create Instance <ArrowRight size={17} /></>
                )}
              </motion.button>
            </form>

            {/* Trust line */}
            <div className="mt-5 flex items-start gap-2.5 p-3.5 bg-accent-green-bg/40 border-[0.5px] border-accent-green-text/10 rounded-xl">
              <Shield size={13} className="text-accent-green-text shrink-0 mt-0.5" />
              <p className="text-[11px] text-text-secondary leading-relaxed font-medium">
                Your data is protected with AES-256 encryption. We never sell your data or use
                your conversations to train AI without consent.
              </p>
            </div>

            {/* Sign in link */}
            <p className="mt-7 text-center text-[13px] text-text-muted font-medium">
              Already have an account?{' '}
              <Link to="/login" className="text-text-primary font-bold hover:underline underline-offset-4 decoration-2">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
