import { useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../lib/api';
import { parseCheckoutIntent, buildCheckoutIntentSearch } from '../../lib/checkoutIntent';
import toast from 'react-hot-toast';
import {
  Building2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Zap,
  MessageSquare,
  Globe,
} from 'lucide-react';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

const QUICK_SETUP_STEPS = [
  {
    id: 'workspace',
    title: 'Create your workspace',
    description: 'Just a few details to get you started',
  },
  {
    id: 'payment',
    title: 'Choose your plan',
    description: 'Start with a 7-day free trial',
  },
  {
    id: 'ready',
    title: 'You\'re all set!',
    description: 'Let\'s configure your AI agent',
  },
];

export default function QuickSetup() {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    workspaceName: '',
    companySize: '1-10',
    goal: 'leads',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [workspaceCreated, setWorkspaceCreated] = useState(null);
  
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { setWorkspace, loadWorkspaces, user } = useAuthStore();

  const hasCheckoutIntent = searchParams.has('plan') || searchParams.has('billing') || searchParams.has('autostart');
  const checkoutIntent = parseCheckoutIntent(searchParams);
  const signupSource = searchParams.get('source') || 'direct';

  const selectedPlan = checkoutIntent.plan || 'growth';
  const selectedBilling = checkoutIntent.billing || 'monthly';

  const handleNext = async () => {
    setError('');
    
    if (currentStep === 0) {
      // Create workspace
      setIsSubmitting(true);
      try {
        const wsName = formData.workspaceName.trim() || `${formData.companySize} Person Team`;
        const slug = wsName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString(36);

        const { data: wsResponse } = await api.post('/api/workspaces', {
          name: wsName,
          slug,
          primary_channel: 'widget',
          signup_source: signupSource,
          quick_setup: true,
        });

        const workspace = wsResponse?.data;
        if (workspace) {
          setWorkspace(workspace);
          localStorage.setItem('workspaceId', workspace.id);
          setWorkspaceCreated(workspace);
          await loadWorkspaces();
          setCurrentStep(1);
        }
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to create workspace. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
    } else if (currentStep === 1) {
      // Proceed to payment
      const billingParams = new URLSearchParams({
        upgrade: selectedPlan,
        billing: selectedBilling,
        autostart: '1',
        quick_setup: '1',
      });
      navigate(`/dashboard/billing?${billingParams.toString()}`);
    } else if (currentStep === 2) {
      // Go to full onboarding
      navigate('/onboarding');
    }
  };

  const handleSkipPayment = () => {
    setCurrentStep(2);
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Workspace Name
                </label>
                <div className="relative group">
                  <Building2 size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                  <input
                    type="text"
                    value={formData.workspaceName}
                    onChange={(e) => setFormData({ ...formData, workspaceName: e.target.value })}
                    placeholder={`${user?.user_metadata?.full_name || 'My'}'s Workspace`}
                    className="w-full bg-white border-[0.5px] border-border rounded-xl pl-11 pr-4 py-3 text-[15px] font-medium text-text-primary placeholder:text-text-light focus:outline-none focus:border-text-primary focus:ring-4 focus:ring-text-primary/[0.05] transition-all shadow-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Company Size
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {['1-10', '11-50', '51-200', '200+'].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setFormData({ ...formData, companySize: size })}
                      className={`py-3 px-4 rounded-xl border-[0.5px] text-sm font-medium transition-all ${
                        formData.companySize === size
                          ? 'bg-text-primary text-white border-text-primary'
                          : 'bg-white border-border text-text-primary hover:border-text-muted'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Primary Goal
                </label>
                <div className="space-y-2">
                  {[
                    { value: 'leads', label: 'Generate & Qualify Leads', icon: Zap },
                    { value: 'support', label: 'Customer Support', icon: MessageSquare },
                    { value: 'both', label: 'Both Leads & Support', icon: Globe },
                  ].map((goal) => (
                    <button
                      key={goal.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, goal: goal.value })}
                      className={`w-full p-4 rounded-xl border-[0.5px] flex items-center gap-3 transition-all ${
                        formData.goal === goal.value
                          ? 'bg-text-primary/5 border-text-primary text-text-primary'
                          : 'bg-white border-border text-text-primary hover:border-text-muted'
                      }`}
                    >
                      <goal.icon size={18} />
                      <span className="text-sm font-medium">{goal.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-6">
            <div className="bg-accent-green-bg/40 border-[0.5px] border-accent-green-text/10 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} className="text-accent-green-text shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-text-primary mb-1">
                    Workspace Created Successfully!
                  </p>
                  <p className="text-xs text-text-secondary">
                    {workspaceCreated?.name} is ready. Choose your plan to activate your AI agent.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="text-center">
                <h3 className="text-lg font-semibold text-text-primary mb-2">
                  Start your 7-day free trial
                </h3>
                <p className="text-sm text-text-muted">
                  No credit card required for trial. Upgrade anytime.
                </p>
              </div>

              <div className="grid gap-3">
                {[
                  {
                    id: 'starter',
                    name: 'Starter',
                    price: '₹1,299/month',
                    desc: 'Perfect for small teams',
                    badge: null,
                  },
                  {
                    id: 'growth',
                    name: 'Growth',
                    price: '₹2,999/month',
                    desc: 'Most popular choice',
                    badge: 'Most Popular',
                  },
                  {
                    id: 'scale',
                    name: 'Scale',
                    price: '₹7,999/month',
                    desc: 'For high-volume teams',
                    badge: null,
                  },
                ].map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => {
                      const params = new URLSearchParams(searchParams);
                      params.set('plan', plan.id);
                      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
                    }}
                    className={`relative p-4 rounded-xl border-[0.5px] transition-all ${
                      selectedPlan === plan.id
                        ? 'bg-text-primary text-white border-text-primary'
                        : 'bg-white border-border text-text-primary hover:border-text-muted'
                    }`}
                  >
                    {plan.badge && (
                      <span className="absolute -top-2 -right-2 px-2 py-1 bg-accent-amb-bg text-accent-amb-text text-xs font-bold rounded-full">
                        {plan.badge}
                      </span>
                    )}
                    <div className="flex items-center justify-between">
                      <div className="text-left">
                        <p className="font-semibold">{plan.name}</p>
                        <p className="text-sm opacity-80">{plan.desc}</p>
                      </div>
                      <p className="font-semibold">{plan.price}</p>
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSkipPayment}
                className="w-full py-3 text-center text-sm text-text-muted hover:text-text-primary transition-colors underline underline-offset-2"
              >
                Skip for now, continue with free trial
              </button>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 bg-accent-green-bg rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={40} className="text-accent-green-text" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-text-primary mb-2">
                  You're ready to go!
                </h3>
                <p className="text-sm text-text-muted">
                  Your workspace is set up. Let's configure your AI agent to match your business needs.
                </p>
              </div>
            </div>

            <div className="bg-text-primary/5 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <Sparkles size={18} className="text-text-primary" />
                <span className="text-sm font-medium text-text-primary">AI Agent Configuration</span>
              </div>
              <div className="flex items-center gap-3">
                <MessageSquare size={18} className="text-text-primary" />
                <span className="text-sm font-medium text-text-primary">Channel Setup</span>
              </div>
              <div className="flex items-center gap-3">
                <Globe size={18} className="text-text-primary" />
                <span className="text-sm font-medium text-text-primary">Knowledge Base</span>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden bg-[#0f0e0c]">
      {/* Left Panel */}
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:flex w-[45%] relative overflow-hidden flex-col bg-[#0f0e0c]"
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

          {/* Progress */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[11px] font-bold text-white/30 uppercase tracking-[0.2em] mb-5">
                Quick Setup
              </p>
              <h1 className="text-[44px] font-bold text-white leading-[1.08] tracking-[-0.03em] mb-6 font-inter">
                Get started in<br />
                <span className="text-[#c8b89a]">60 seconds</span>
              </h1>
              <p className="text-[15px] text-white/40 max-w-[340px] leading-[1.7] font-medium mb-8">
                Create your workspace and launch your AI agent faster than making coffee.
              </p>

              {/* Step Progress */}
              <div className="space-y-3">
                {QUICK_SETUP_STEPS.map((step, index) => (
                  <div
                    key={step.id}
                    className={`flex items-center gap-3 transition-all ${
                      index === currentStep ? 'opacity-100' : index < currentStep ? 'opacity-60' : 'opacity-30'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        index < currentStep
                          ? 'bg-[#c8b89a] text-[#0f0e0c]'
                          : index === currentStep
                          ? 'bg-white text-[#0f0e0c]'
                          : 'bg-white/20 text-white/60'
                      }`}
                    >
                      {index < currentStep ? '✓' : index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{step.title}</p>
                      <p className="text-xs text-white/60">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Right Panel: Form */}
      <div className="flex-1 flex flex-col bg-shell relative overflow-y-auto">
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

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 bg-accent-red-bg border-[0.5px] border-accent-red-text/20 rounded-xl flex items-start gap-3"
              >
                <span className="text-accent-red-text text-sm">⚠️ {error}</span>
              </motion.div>
            )}

            {/* Step Content */}
            <div className="mb-8">
              {renderStepContent()}
            </div>

            {/* Action Button */}
            <motion.button
              whileHover={{ scale: isSubmitting ? 1 : 1.01 }}
              whileTap={{ scale: isSubmitting ? 1 : 0.99 }}
              type="button"
              onClick={handleNext}
              disabled={isSubmitting || (currentStep === 0 && !formData.workspaceName.trim())}
              className="w-full py-[13px] bg-text-primary text-shell text-[14px] font-bold rounded-[12px] transition-all flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 hover:bg-[#2a2a2a] disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <><Loader2 size={17} className="animate-spin" /> Processing...</>
              ) : (
                <>
                  {currentStep === 0 && 'Create Workspace'}
                  {currentStep === 1 && `Choose ${selectedPlan === 'starter' ? 'Starter' : selectedPlan === 'growth' ? 'Growth' : 'Scale'} Plan`}
                  {currentStep === 2 && 'Configure AI Agent'}
                  <ArrowRight size={17} />
                </>
              )}
            </motion.button>

            {/* Skip for later */}
            {currentStep === 0 && (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="w-full mt-4 py-2 text-center text-sm text-text-muted hover:text-text-primary transition-colors"
              >
                Skip for now, go to dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
