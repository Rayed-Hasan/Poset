import React, { Suspense, lazy, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Nav from '../components/landing/Nav';
import { VeloraLogoIcon } from '../components/VeloraLogo';
import { useAuthStore } from '../store/authStore';
import { buildCheckoutIntentSearch } from '../lib/checkoutIntent';

const Footer = lazy(() => import('../components/landing/Footer'));

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    desc: 'For solo founders and small teams starting automation.',
    monthly: 999,
    annualMonthly: 829,
    annualYearly: 9948,
    cta: 'Start 7-day free trial',
    features: [
      { name: '1,000 AI messages/month', included: true },
      { name: '1 WhatsApp/Instagram messaging channel', included: true },
      { name: 'Knowledge Base up to 25 docs', included: true },
      { name: '1 AI Persona + Chat Widget', included: true },
      { name: '2 team seats + email support', included: true },
      { name: 'Lead scoring + CRM sync', included: false },
      { name: 'Overage support', included: false },
    ],
    note: 'Hard cap after message limit. Upgrade to continue.',
    highlight: false,
  },
  {
    id: 'growth',
    name: 'Growth',
    desc: 'Most popular for businesses ready to automate seriously.',
    monthly: 2499,
    annualMonthly: 2074,
    annualYearly: 24888,
    cta: 'Choose Growth',
    features: [
      { name: 'Up to 3 WhatsApp/Instagram channels', included: true },
      { name: '5,000 AI messages/month', included: true },
      { name: 'Unlimited Knowledge Base', included: true },
      { name: '3 AI Personas + custom tone', included: true },
      { name: 'Full analytics + CSAT + lead scoring', included: true },
      { name: 'CRM sync + 5 team seats', included: true },
      { name: 'Overage at ₹3 per 100 messages', included: true },
    ],
    note: 'Best value for SMBs scaling support and sales together.',
    highlight: true,
  },
  {
    id: 'scale',
    name: 'Scale',
    desc: 'For established businesses and agencies at high volume.',
    monthly: 5999,
    annualMonthly: 4979,
    annualYearly: 59748,
    cta: 'Choose Scale',
    features: [
      { name: 'Unlimited WhatsApp/Instagram channels', included: true },
      { name: '20,000 AI messages/month', included: true },
      { name: 'Priority AI Model (GPT-4o)', included: true },
      { name: 'Advanced analytics + attribution', included: true },
      { name: 'API + webhooks + full CRM sync', included: true },
      { name: 'White-label + dedicated onboarding', included: true },
      { name: '15 seats + 4-hour support SLA', included: true },
      { name: 'Overage at ₹2 per 100 messages', included: true },
    ],
    note: 'Cheaper overage and premium model routing for advanced teams.',
    highlight: false,
  },
];

function formatINR(value) {
  return value.toLocaleString('en-IN');
}

function PlanPrice({ plan, isAnnual }) {
  return (
    <motion.div layout transition={{ type: 'spring', stiffness: 320, damping: 28 }} className="mb-8">
      <AnimatePresence mode="wait" initial={false}>
        {isAnnual ? (
          <motion.div
            key={`${plan.name}-annual`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="space-y-1"
          >
            <p className="text-[12px] font-medium text-[#8b8375]">
              <span className="line-through">₹{formatINR(plan.monthly)}/mo</span>
            </p>
            <div className="flex items-end gap-2">
              <span className="text-[2.35rem] font-semibold tracking-[-0.03em] text-[#161512]">
                ₹{formatINR(plan.annualMonthly)}
              </span>
              <span className="mb-1.5 text-sm font-medium text-[#756d5f]">/mo</span>
            </div>
            <p className="text-[11px] font-medium text-[#756d5f]">
              Billed annually (₹{formatINR(plan.annualYearly)}/year)
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={`${plan.name}-monthly`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <div className="flex items-end gap-2">
              <span className="text-[2.35rem] font-semibold tracking-[-0.03em] text-[#161512]">
                ₹{formatINR(plan.monthly)}
              </span>
              <span className="mb-1.5 text-sm font-medium text-[#756d5f]">/month</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-2 text-[12px] text-[#756d5f]">{plan.note}</p>
    </motion.div>
  );
}

const PricingPage = () => {
  const [isAnnual, setIsAnnual] = useState(false);
  const navigate = useNavigate();
  const { user, workspaces } = useAuthStore((state) => ({
    user: state.user,
    workspaces: state.workspaces,
  }));

  const handleStartTrial = (planId) => {
    const billing = isAnnual ? 'annual' : 'monthly';
    const intentSearch = buildCheckoutIntentSearch({
      plan: planId,
      billing,
      autostart: true,
    });

    if (!user) {
      navigate(`/signup${intentSearch}`);
      return;
    }

    if ((workspaces || []).length === 0) {
      navigate(`/onboarding${intentSearch}`);
      return;
    }

    const params = new URLSearchParams({
      upgrade: planId,
      billing,
      autostart: '1',
    });
    navigate(`/dashboard/billing?${params.toString()}`);
  };

  return (
    <>
      <Helmet>
        <title>Pricing - Velora | AI Customer Support & WhatsApp Sales</title>
        <meta
          name="description"
          content="Starter includes a 7-day free trial with no credit card required. Growth and Scale start after checkout."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(22,21,18,0.11) 1px, transparent 1px), linear-gradient(90deg, rgba(22,21,18,0.11) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] pb-20 pt-32">
        <div className="relative z-10 mx-auto max-w-7xl px-6">
          <div className="pointer-events-none absolute -right-20 -top-20 hidden text-[#161512] opacity-[0.08] lg:block">
            <VeloraLogoIcon size={360} />
          </div>

          <div className="mb-16 text-center">
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]"
            >
              Pricing
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="mb-5 text-[2rem] font-semibold tracking-[-0.02em] text-[#161512] md:text-[2.8rem]"
            >
              Simple pricing. No surprises.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mx-auto mb-10 max-w-2xl text-[16px] leading-[1.8] text-[#5f584d]"
            >
              Starter includes a 7-day free trial with no credit card required. Growth and Scale start after
              checkout.
            </motion.p>

            <div className="inline-flex items-center rounded-full border border-[#d4cab9] bg-[#fbf8f1] p-1">
              <button
                type="button"
                onClick={() => setIsAnnual(false)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                  !isAnnual ? 'bg-[#161512] text-[#f6f1e8]' : 'text-[#756d5f]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setIsAnnual(true)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                  isAnnual ? 'bg-[#161512] text-[#f6f1e8]' : 'text-[#756d5f]'
                }`}
              >
                Annual —17% off
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 md:grid-cols-3">
            {plans.map((plan, idx) => (
              <motion.div
                key={plan.name}
                layout
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -4 }}
                className={`group relative flex flex-col rounded-3xl border p-8 transition-all ${
                  plan.highlight
                    ? 'z-10 scale-[1.02] border-[#161512] bg-[#f3ecdf]'
                    : 'border-[#d8cfbf] bg-[#fffdf8]'
                }`}
              >
                {plan.highlight && (
                  <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#161512] bg-[#161512] px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#f6f1e8]">
                    Most Popular
                  </div>
                )}

                <div className="mb-8">
                  <h3 className="mb-2 text-[1.8rem] font-semibold tracking-[-0.02em] text-[#161512]">{plan.name}</h3>
                  <p className="text-[14px] leading-[1.75] text-[#5f584d]">{plan.desc}</p>
                </div>

                <PlanPrice plan={plan} isAnnual={isAnnual} />

                <button
                  type="button"
                  onClick={() => handleStartTrial(plan.id)}
                  className={`mb-8 w-full rounded-xl py-3.5 text-[14px] font-semibold transition-all ${
                    plan.highlight
                      ? 'border border-[#161512] bg-[#161512] text-[#f6f1e8] hover:bg-[#2a261f]'
                      : 'border border-[#cbc1b1] bg-[#fffdf8] text-[#161512] hover:border-[#a99d8b]'
                  }`}
                >
                  {plan.cta}
                </button>

                <div className="space-y-4">
                  {plan.features.map((feature, featureIndex) => (
                    <div key={featureIndex} className="flex items-start gap-3">
                      {feature.included ? (
                        <Check size={18} className="mt-0.5 shrink-0 text-[#1f1b16]" />
                      ) : (
                        <X size={18} className="mt-0.5 shrink-0 text-[#9c9384]" />
                      )}
                      <span className={`text-sm ${feature.included ? 'font-medium text-[#2f2a22]' : 'text-[#8c8375]'}`}>
                        {feature.name}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          <p className="mt-12 text-center text-[13px] font-medium text-[#756d5f]">
            All plans billed in INR · Razorpay secured · Cancel anytime
          </p>
        </div>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </>
  );
};

export default PricingPage;
