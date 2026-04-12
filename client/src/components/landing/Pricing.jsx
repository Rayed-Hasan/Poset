import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X } from 'lucide-react';

const Pricing = () => {
  const [isAnnual, setIsAnnual] = useState(false);

  const plans = [
    {
      name: 'Starter',
      desc: 'For solo founders and small teams starting automation.',
      monthly: 999,
      annual: 9990,
      cta: 'Start 14-Day Trial',
      features: [
        { name: '1,000 AI messages/month', included: true },
        { name: '1 WhatsApp Business number', included: true },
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
      name: 'Growth',
      desc: 'Most popular for businesses ready to automate seriously.',
      monthly: 2499,
      annual: 24990,
      cta: 'Start 14-Day Trial',
      features: [
        { name: '3 WhatsApp numbers', included: true },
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
      name: 'Scale',
      desc: 'For established businesses and agencies at high volume.',
      monthly: 5999,
      annual: 59990,
      cta: 'Talk to Sales',
      features: [
        { name: 'Unlimited WhatsApp numbers', included: true },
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
    }
  ];

  return (
    <section id="pricing" className="bg-shell py-28 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            Pricing
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary mb-5 tracking-[-0.02em]"
          >
            Simple pricing. No surprises.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-text-secondary text-[16px] max-w-2xl mx-auto mb-10 leading-[1.8]"
          >
            No free tier. You get a real 14-day full trial so you can evaluate the actual product.
          </motion.p>

          <div className="flex items-center justify-center gap-4 mb-16">
            <span className={`text-sm font-semibold ${!isAnnual ? 'text-text-primary' : 'text-text-muted'}`}>Monthly</span>
            <button 
              onClick={() => setIsAnnual(!isAnnual)}
              className="w-14 h-7 rounded-full border border-border bg-white/80 p-1 relative transition-colors backdrop-blur-xl"
            >
              <motion.div 
                className="w-5 h-5 rounded-full bg-text-primary"
                animate={{ x: isAnnual ? 28 : 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              />
            </button>
            <span className={`text-sm font-semibold ${isAnnual ? 'text-text-primary' : 'text-text-muted'}`}>
              Annual <span className="text-text-secondary">(2 months free)</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              viewport={{ once: true }}
              whileHover={{ y: -4 }}
              className={`relative p-8 rounded-3xl border backdrop-blur-xl transition-all ${
                plan.highlight 
                  ? 'bg-white/85 border-text-primary shadow-[0_30px_70px_-44px_rgba(0,0,0,0.75)] md:scale-[1.03] z-10' 
                  : 'bg-white/72 border-white/85 shadow-[0_20px_45px_-34px_rgba(10,10,10,0.45)]'
              } flex flex-col`}
            >
              {plan.highlight && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full bg-text-primary text-main text-[10px] font-semibold uppercase tracking-[0.14em]">
                  Most Popular
                </div>
              )}

              <div className="mb-8">
                <h3 className="text-[1.8rem] font-semibold text-text-primary mb-2 tracking-[-0.02em]">{plan.name}</h3>
                <p className="text-text-secondary text-[14px] leading-[1.75]">{plan.desc}</p>
              </div>

              <div className="mb-8">
                <div className="flex items-end gap-2">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={isAnnual ? `${plan.name}-annual` : `${plan.name}-monthly`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="text-[2.35rem] font-semibold text-text-primary tracking-[-0.03em]"
                    >
                      ₹{(isAnnual ? plan.annual : plan.monthly).toLocaleString('en-IN')}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-text-muted text-sm font-medium mb-1.5">
                    {isAnnual ? '/year' : '/month'}
                  </span>
                </div>
                <p className="mt-2 text-[12px] text-text-muted">{plan.note}</p>
              </div>

              <button className={`w-full py-3.5 rounded-xl text-[14px] font-semibold transition-all mb-8 ${
                plan.highlight 
                  ? 'bg-text-primary text-main hover:opacity-90' 
                  : 'bg-main text-text-primary border border-border hover:bg-white'
              }`}>
                {plan.cta}
              </button>

              <div className="space-y-4">
                {plan.features.map((feature, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-3">
                    {feature.included ? (
                      <Check size={18} className="text-text-primary mt-0.5" />
                    ) : (
                      <X size={18} className="text-text-muted mt-0.5" />
                    )}
                    <span className={`text-sm ${feature.included ? 'text-text-secondary font-medium' : 'text-text-muted'}`}>
                      {feature.name}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        <p className="mt-12 text-center text-text-muted text-[13px] font-medium">
          All plans include SSL, uptime SLA, and data isolation. Growth and Scale include overage billing instead of abrupt cutoffs.
        </p>
      </div>
    </section>
  );
};

export default Pricing;
