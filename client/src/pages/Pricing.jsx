import React from 'react';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import Nav from '../components/landing/Nav';
import Footer from '../components/landing/Footer';
import { useState } from 'react';
import { VeloraLogoIcon } from '../components/VeloraLogo';

const PricingPage = () => {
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
      name: 'Growth',
      desc: 'Most popular for businesses ready to automate seriously.',
      monthly: 2499,
      annual: 24990,
      cta: 'Start 14-Day Trial',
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
      name: 'Scale',
      desc: 'For established businesses and agencies at high volume.',
      monthly: 5999,
      annual: 59990,
      cta: 'Talk to Sales',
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
    }
  ];

  return (
    <>
      <Helmet>
        <title>Pricing - Velora | AI Customer Support & WhatsApp Sales</title>
        <meta name="description" content="Simple, transparent pricing for your AI support agent. No credit card required for 14-day trial." />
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

      <main className="min-h-screen bg-[#f6f1e8] pt-32 pb-20">
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="pointer-events-none absolute -right-20 -top-20 hidden lg:block opacity-[0.08] text-[#161512]">
            <VeloraLogoIcon size={360} />
          </div>

          {/* Header */}
          <div className="text-center mb-16">
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
            >
              Pricing
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-5 tracking-[-0.02em]"
            >
              Simple pricing. No surprises.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-[#5f584d] text-[16px] max-w-2xl mx-auto mb-10 leading-[1.8]"
            >
              No free tier. You get a real 14-day full trial so you can evaluate the actual product.
            </motion.p>

            {/* Billing Toggle */}
            <div className="flex items-center justify-center gap-4 mb-16">
              <span className={`text-sm font-semibold ${!isAnnual ? 'text-[#161512]' : 'text-[#756d5f]'}`}>Monthly</span>
              <button
                onClick={() => setIsAnnual(!isAnnual)}
                className="w-14 h-7 rounded-full border border-[#cfc5b5] bg-[#f8f3ea] p-1 relative transition-all"
              >
                <motion.div
                  className="w-5 h-5 rounded-full bg-[#161512]"
                  animate={{ x: isAnnual ? 28 : 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                />
              </button>
              <span className={`text-sm font-semibold ${isAnnual ? 'text-[#161512]' : 'text-[#756d5f]'}`}>
                Annual <span className="text-[#756d5f]">(2 months free)</span>
              </span>
            </div>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {plans.map((plan, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -4 }}
                className={`relative p-8 rounded-3xl border transition-all ${
                  plan.highlight
                    ? 'bg-[#f3ecdf] border-[#161512] md:scale-[1.02] z-10'
                    : 'bg-[#fffdf8] border-[#d8cfbf]'
                } flex flex-col group`}
              >
                {plan.highlight && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full border border-[#161512] bg-[#161512] text-[#f6f1e8] text-[10px] font-semibold uppercase tracking-[0.14em]">
                    Most Popular
                  </div>
                )}

                <div className="mb-8">
                  <h3 className="text-[1.8rem] font-semibold text-[#161512] mb-2 tracking-[-0.02em]">{plan.name}</h3>
                  <p className="text-[#5f584d] text-[14px] leading-[1.75]">{plan.desc}</p>
                </div>

                <div className="mb-8">
                  <div className="flex items-end gap-2">
                    <motion.span
                      key={isAnnual ? `${plan.name}-annual` : `${plan.name}-monthly`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="text-[2.35rem] font-semibold text-[#161512] tracking-[-0.03em]"
                    >
                      ₹{(isAnnual ? plan.annual : plan.monthly).toLocaleString('en-IN')}
                    </motion.span>
                    <span className="text-[#756d5f] text-sm font-medium mb-1.5">
                      {isAnnual ? '/year' : '/month'}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] text-[#756d5f]">{plan.note}</p>
                </div>

                <button className={`w-full py-3.5 rounded-xl text-[14px] font-semibold transition-all mb-8 ${
                  plan.highlight
                    ? 'bg-[#161512] text-[#f6f1e8] border border-[#161512] hover:bg-[#2a261f]'
                    : 'bg-[#fffdf8] text-[#161512] border border-[#cbc1b1] hover:border-[#a99d8b]'
                }`}>
                  {plan.cta}
                </button>

                <div className="space-y-4">
                  {plan.features.map((feature, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-3">
                      {feature.included ? (
                        <Check size={18} className="text-[#1f1b16] mt-0.5 flex-shrink-0" />
                      ) : (
                        <X size={18} className="text-[#9c9384] mt-0.5 flex-shrink-0" />
                      )}
                      <span className={`text-sm ${feature.included ? 'text-[#2f2a22] font-medium' : 'text-[#8c8375]'}`}>
                        {feature.name}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>

          <p className="mt-12 text-center text-[#756d5f] text-[13px] font-medium">
            All plans include SSL, uptime SLA, and data isolation. Growth and Scale include overage billing instead of abrupt cutoffs.
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
};

export default PricingPage;
