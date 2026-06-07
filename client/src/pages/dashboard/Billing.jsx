import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CreditCard, CheckCircle2, Zap, ArrowUpRight, History, ShieldCheck, HelpCircle, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useWorkspace, useCreateOrder, useVerifyPayment } from '../../hooks/useApi';
import toast from 'react-hot-toast';

const VALID_PLANS = ['starter', 'growth', 'scale'];

const PLAN_NAMES = { starter: 'Starter', growth: 'Growth', scale: 'Scale' };

const PLAN_PRICES = { starter: '₹1,299', growth: '₹2,999', scale: '₹7,999' };

const CHECKOUT_PRICE_MAP = {
  starter: {
    monthly: '₹1,299/month',
    annual: '₹12,990/year (₹1,082/month)',
  },
  growth: {
    monthly: '₹2,999/month',
    annual: '₹29,990/year (₹2,499/month)',
  },
  scale: {
    monthly: '₹7,999/month',
    annual: '₹79,990/year (₹6,666/month)',
  },
};

const PLAN_DESCRIPTIONS = {
  starter: 'Essential automation for early-stage teams.',
  growth: 'Higher volume, team workflows, and WhatsApp sales acceleration.',
  scale: 'Advanced automation, API access, and priority support for larger teams.',
};

export default function Billing() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: workspace, isLoading: wsLoading } = useWorkspace();
  const createOrderMutation = useCreateOrder();
  const verifyMutation = useVerifyPayment();
  const [upgradingPlan, setUpgradingPlan] = useState(null);
  const autostartAttemptedRef = useRef(false);
  
  // Quick setup detection
  const isQuickSetupFlow = searchParams.get('quick_setup') === '1';

  const currentPlan = workspace?.plan || 'starter';
  const requestedUpgrade = searchParams.get('upgrade');
  const requestedBilling = searchParams.get('billing') === 'annual' ? 'annual' : 'monthly';
  const shouldAutostartCheckout = searchParams.get('autostart') === '1';
  const hasRequestedPlan = !!requestedUpgrade && VALID_PLANS.includes(requestedUpgrade);

  const conversationLimit = currentPlan === 'starter' ? 1000 : currentPlan === 'growth' ? 5000 : 20000;
  const knowledgeLimit = currentPlan === 'starter' ? 25 : '∞';

  const feature = searchParams.get('feature');

  const checkoutSelection = useMemo(() => {
    if (!hasRequestedPlan) return null;

    return {
      planKey: requestedUpgrade,
      planLabel: PLAN_NAMES[requestedUpgrade],
      billing: requestedBilling,
      billingLabel: requestedBilling === 'annual' ? 'Annual Billing' : 'Monthly Billing',
      priceLabel: CHECKOUT_PRICE_MAP[requestedUpgrade][requestedBilling],
    };
  }, [hasRequestedPlan, requestedBilling, requestedUpgrade]);

  const featureUpgradeCopy = useMemo(() => {
    const map = {
      automation: {
        title: 'Automation is a Growth feature',
        body: 'Trigger workflows from lead score and intent changes. Ship Slack/email/webhook actions instantly.',
        targetPlan: 'growth',
      },
      crm: {
        title: 'CRM is a Growth feature',
        body: 'Move beyond contact capture into stage management, qualification workflow, and conversion tracking.',
        targetPlan: 'growth',
      },
      reports: {
        title: 'Monthly Reports require Growth or Scale',
        body: 'Unlock executive summaries, risks, wins, and recommended actions delivered to your dashboard and email.',
        targetPlan: 'growth',
      },
      analytics: {
        title: 'Advanced Analytics require Growth',
        body: 'Unlock 90-day history, funnel analytics, and quality signals built for optimization loops.',
        targetPlan: 'growth',
      },
      starter_limit: {
        title: 'You are approaching Starter limits',
        body: 'Upgrade now to keep message volume flowing without hitting hard caps during active customer conversations.',
        targetPlan: 'growth',
      },
      api_keys: {
        title: 'API Keys are available on Scale',
        body: 'Scale unlocks production API keys, external integrations, and server-to-server workflows.',
        targetPlan: 'scale',
      },
      growth_feature: {
        title: 'This feature is available on Growth+',
        body: 'Upgrade your workspace to unlock this workflow and keep your operations centralized.',
        targetPlan: 'growth',
      },
    };

    return map[feature] || null;
  }, [feature]);

  const usageItems = [
    {
      label: 'Conversations / Mo',
      val: workspace?.conversation_count_this_month ?? 0,
      max: conversationLimit,
      unit: 'msgs',
      pct: Math.min(((workspace?.conversation_count_this_month ?? 0) / conversationLimit) * 100, 100),
      color: 'bg-text-primary',
    },
    { label: 'Knowledge docs', val: '—', max: knowledgeLimit, unit: 'docs', pct: 15, color: 'bg-accent-purp-text' },
  ];

  // Load Razorpay checkout
  const handleUpgrade = useCallback(async (plan, billingCycle = 'monthly') => {
    if (plan === currentPlan) return;
    setUpgradingPlan(plan);

    try {
      const orderData = await createOrderMutation.mutateAsync({
        plan,
        billing: billingCycle,
      });

      if (!orderData?.order_id) {
        toast.error('Failed to create payment order.');
        setUpgradingPlan(null);
        return;
      }

      // Load Razorpay script dynamically
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load Razorpay. Check your connection.');
        setUpgradingPlan(null);
        return;
      }

      const options = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'poset Intelligence',
        description:
          billingCycle === 'annual'
            ? `Upgrade to ${orderData.plan_name || plan} plan (Annual)`
            : `Upgrade to ${orderData.plan_name || plan} plan`,
        order_id: orderData.order_id,
        handler: async (response) => {
          // Call verify endpoint
          try {
            await verifyMutation.mutateAsync({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              plan,
              billing: billingCycle,
            });
            
            // If this is quick setup flow, redirect to onboarding after successful payment
            if (isQuickSetupFlow) {
              toast.success('Payment successful! Redirecting to setup...');
              setTimeout(() => {
                navigate('/onboarding?post_payment=1');
              }, 1500);
              return;
            }
            
            toast.success('Payment successful! Plan upgraded.');
          } catch {
            toast.error('Payment verification failed. Contact support.');
          }
          setUpgradingPlan(null);
        },
        modal: {
          ondismiss: () => setUpgradingPlan(null),
        },
        prefill: {},
        theme: { color: '#1a1a1a' },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to initiate payment.');
      setUpgradingPlan(null);
    }
  }, [createOrderMutation, currentPlan, isQuickSetupFlow, navigate, verifyMutation]);

  useEffect(() => {
    if (!shouldAutostartCheckout || autostartAttemptedRef.current) {
      return;
    }

    if (wsLoading || !workspace) {
      return;
    }

    if (!hasRequestedPlan) {
      return;
    }

    autostartAttemptedRef.current = true;
    handleUpgrade(requestedUpgrade, requestedBilling);
  }, [
    hasRequestedPlan,
    handleUpgrade,
    requestedBilling,
    requestedUpgrade,
    shouldAutostartCheckout,
    workspace,
    wsLoading,
  ]);

  return (
    <div className="animate-fade-in-up pb-16">
      <div className="mb-10">
        <h1 className="text-[24px] font-bold text-text-primary tracking-[-0.6px] mb-1 font-inter">Billing & Infrastructure</h1>
        <p className="text-[13.5px] text-text-muted font-medium">
          Scale your intelligence capacity and manage enterprise-level subscriptions.
        </p>
      </div>

      {checkoutSelection && (
        <div className="mb-6 rounded-[16px] border-[0.5px] border-border bg-main/30 p-5">
          <p className="mb-1 text-[12px] font-bold uppercase tracking-widest text-text-muted">Selected Plan</p>
          <h2 className="text-[18px] font-bold text-text-primary">
            {checkoutSelection.planLabel} · {checkoutSelection.billingLabel}
          </h2>
          <p className="mt-2 text-[13px] font-medium text-text-secondary">
            Price: {checkoutSelection.priceLabel}
          </p>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleUpgrade(checkoutSelection.planKey, checkoutSelection.billing)}
              disabled={upgradingPlan === checkoutSelection.planKey || currentPlan === checkoutSelection.planKey}
              className="inline-flex items-center gap-2 rounded-[10px] bg-text-primary px-4 py-2 text-[12px] font-bold text-shell disabled:opacity-60"
            >
              {upgradingPlan === checkoutSelection.planKey ? (
                <><Loader2 size={14} className="animate-spin" /> Processing...</>
              ) : (
                <>Continue to Payment</>
              )}
            </button>

            {currentPlan === checkoutSelection.planKey && (
              <span className="text-[12px] font-bold text-accent-green-text">Already included in your current plan</span>
            )}
          </div>
        </div>
      )}

      {featureUpgradeCopy && (
        <div className="mb-6 rounded-[16px] border-[0.5px] border-border bg-main/30 p-5">
          <p className="mb-1 text-[12px] font-bold uppercase tracking-widest text-text-muted">Upgrade Recommendation</p>
          <h2 className="text-[18px] font-bold text-text-primary">{featureUpgradeCopy.title}</h2>
          <p className="mt-2 max-w-[760px] text-[13px] font-medium text-text-secondary">{featureUpgradeCopy.body}</p>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleUpgrade(featureUpgradeCopy.targetPlan)}
              disabled={upgradingPlan === featureUpgradeCopy.targetPlan || currentPlan === featureUpgradeCopy.targetPlan}
              className="inline-flex items-center gap-2 rounded-[10px] bg-text-primary px-4 py-2 text-[12px] font-bold text-shell disabled:opacity-60"
            >
              {upgradingPlan === featureUpgradeCopy.targetPlan ? (
                <><Loader2 size={14} className="animate-spin" /> Processing...</>
              ) : (
                <>Upgrade to {featureUpgradeCopy.targetPlan === 'scale' ? 'Scale' : 'Growth'}</>
              )}
            </button>

            {currentPlan === featureUpgradeCopy.targetPlan && (
              <span className="text-[12px] font-bold text-accent-green-text">Already included in your current plan</span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-[1fr_320px] gap-10 items-start">
        <div className="space-y-8">
          {/* Current Plan Card */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border-[0.5px] border-border rounded-[18px] p-8 shadow-sm relative overflow-hidden"
          >
             <div className="absolute top-0 right-0 p-6">
                <div className="px-3 py-1 bg-accent-green-bg/50 border-[0.5px] border-accent-green-text/20 rounded-full text-[10px] font-bold text-accent-green-text uppercase tracking-widest flex items-center gap-1.5">
                  <ShieldCheck size={12} />
                  Active Subscription
                </div>
             </div>

             <div className="flex justify-between items-start mb-10">
                <div>
                  <h2 className="text-[20px] font-bold text-text-primary mb-1 font-inter tracking-tight">
                    {wsLoading ? '...' : PLAN_NAMES[currentPlan]}
                  </h2>
                  <p className="text-[13px] text-text-muted font-medium">
                    {PLAN_DESCRIPTIONS[currentPlan]}
                  </p>
                </div>
                <div className="text-right pt-2">
                  <div className="flex items-baseline gap-1">
                    <span className="text-[32px] font-bold text-text-primary tracking-tighter font-fira">
                      {PLAN_PRICES[currentPlan]}
                    </span>
                    <span className="text-[12px] text-text-muted font-bold uppercase tracking-widest">/mo</span>
                  </div>
                </div>
             </div>

             <div className="grid grid-cols-2 gap-8 mb-10">
                {usageItems.map((m, i) => (
                   <div key={i} className="group">
                      <div className="flex justify-between items-end mb-2.5">
                         <span className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">{m.label}</span>
                         <div className="text-right">
                            <span className="text-[13px] font-bold text-text-primary font-fira">{m.val}</span>
                            <span className="text-[11px] text-text-muted font-bold mx-1">/</span>
                            <span className="text-[11px] text-text-muted font-bold">{m.max}</span>
                         </div>
                      </div>
                      <div className="h-1.5 bg-main rounded-full overflow-hidden border-[0.5px] border-border p-[1px]">
                         <motion.div 
                           initial={{ width: 0 }}
                           animate={{ width: `${m.pct}%` }}
                           transition={{ duration: 1.2, ease: "easeOut", delay: 0.2 }}
                           className={cn("h-full rounded-full shadow-sm", m.color || "bg-text-primary")} 
                         />
                      </div>
                   </div>
                ))}
             </div>

             <div className="flex gap-4">
               {currentPlan !== 'growth' && (
                 <motion.button 
                   whileHover={{ scale: upgradingPlan ? 1 : 1.02 }}
                   whileTap={{ scale: upgradingPlan ? 1 : 0.98 }}
                   onClick={() => handleUpgrade('growth')}
                   disabled={!!upgradingPlan}
                   className="flex-1 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-[12px] hover:bg-[#2a2a2a] transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-70"
                 >
                   {upgradingPlan === 'growth' ? (
                     <><Loader2 size={16} className="animate-spin" /> Processing...</>
                   ) : (
                     <><Zap size={16} className="text-accent-purp-bg" /> Upgrade to Growth</>
                   )}
                 </motion.button>
               )}
               {currentPlan !== 'scale' && (
                 <motion.button 
                   whileHover={{ scale: upgradingPlan ? 1 : 1.02 }}
                   whileTap={{ scale: upgradingPlan ? 1 : 0.98 }}
                    onClick={() => handleUpgrade('scale')}
                   disabled={!!upgradingPlan}
                   className="px-6 py-3 bg-white border-[0.5px] border-border text-text-primary text-[13px] font-bold rounded-[12px] hover:bg-main/50 transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                 >
                    {upgradingPlan === 'scale' ? (
                     <><Loader2 size={16} className="animate-spin" /> Processing...</>
                   ) : (
                       <><CreditCard size={16} /> Upgrade to Scale</>
                   )}
                 </motion.button>
               )}
               {currentPlan !== 'starter' && (
                 <div className="px-4 py-3 text-[12px] font-bold text-accent-green-text flex items-center gap-1.5">
                   <CheckCircle2 size={14} />
                   Active
                 </div>
               )}
             </div>
          </motion.div>

          {/* Invoices */}
          <div className="bg-white border-[0.5px] border-border rounded-[18px] overflow-hidden shadow-sm">
             <div className="px-6 py-4 border-b-[0.5px] border-sb bg-main/10 flex items-center justify-between">
               <h3 className="text-[14px] font-bold text-text-primary flex items-center gap-2">
                 <History size={16} />
                 Transactional Ledger
               </h3>
               <button
                 onClick={() => toast('No invoices yet. Invoices appear after your first paid billing cycle.', { icon: '📄' })}
                 className="text-[11px] font-bold text-text-muted hover:text-text-primary transition-colors"
               >
                 Download ALL (CSV)
               </button>
             </div>
             <div className="p-12 flex flex-col items-center justify-center text-center">
               <div className="w-14 h-14 bg-main rounded-2xl flex items-center justify-center mb-4 border-[0.5px] border-border shadow-xs">
                  <CreditCard size={24} className="text-text-light opacity-30" />
               </div>
               <p className="text-[14px] font-bold text-text-primary mb-1">No generated invoices</p>
               <p className="text-[12px] text-text-muted font-medium max-w-[240px]">
                 {currentPlan === 'starter' 
                   ? 'You are currently utilizing the community Starter license.'
                   : 'Invoices will appear here after your first billing cycle.'
                 }
               </p>
             </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6 sticky top-8">
           <div className="p-6 bg-main/20 border-[0.5px] border-border rounded-[18px] space-y-4">
              <h4 className="text-[12px] font-bold text-text-primary uppercase tracking-widest">Plan Breakdown</h4>
              <ul className="space-y-3">
                  {(currentPlan === 'scale' ? [
                    '20,000 conversations / month',
                    'Advanced API Access',
                    'White-label Ready',
                    'Unlimited Automations',
                    'Priority Support',
                    'Custom Integrations',
                 ] : currentPlan === 'growth' ? [
                    '5,000 conversations / month',
                    '3 Bot Assistants',
                    'WhatsApp + Web Widget',
                    'Workflow Automation',
                    'Team Collaboration (5 seats)',
                 ] : [
                    '1,000 conversations / month',
                    'Single Bot Assistant',
                    '25 Knowledge Sources',
                    'WhatsApp Integration',
                    'Basic Intent Routing',
                 ]).map((feat, i) => (
                   <li key={i} className="flex items-center gap-2.5 text-[12px] text-text-secondary font-medium">
                     <CheckCircle2 size={14} className="text-accent-green-text shrink-0" />
                     {feat}
                   </li>
                 ))}
              </ul>
              <div className="pt-4 border-t-[0.5px] border-sb">
                <a href="/pricing" className="text-[11px] font-bold text-text-muted hover:text-text-primary flex items-center gap-1.5 transition-colors">
                  Full Feature Matrix
                  <ArrowUpRight size={12} />
                </a>
              </div>
           </div>

           <div className="p-6 bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 rounded-[18px] flex items-start gap-4">
              <HelpCircle size={20} className="text-accent-purp-text shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-bold text-text-primary mb-1">Questions?</p>
                <p className="text-[11px] text-text-secondary leading-relaxed font-bold">
                  Our billing team is available 24/7 for custom enterprise quotas.
                </p>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}

// Load Razorpay checkout script
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
