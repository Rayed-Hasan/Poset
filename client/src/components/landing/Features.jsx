import React from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, Zap, MessageCircle, BarChart3, Users, Plug } from 'lucide-react';

const Features = () => {
  const featuredCards = [
    {
      icon: <BrainCircuit size={28} className="text-text-primary" />,
      title: 'Train It Once. Use It Forever.',
      body: 'Upload your product docs, FAQs, pricing pages, or URLs. Velora reads, remembers, and answers using your real business context.',
      tags: ['PDF Upload', 'URL Scraping', 'Plain Text', 'Auto-Updates'],
      type: 'knowledge',
    },
    {
      icon: <Zap size={28} className="text-text-primary" />,
      title: 'Resolve 70% of Tickets Without a Human.',
      body: 'Velora handles routine support instantly and escalates uncertain cases with full context, so your team never starts from zero.',
      type: 'support',
    },
  ];

  const compactCards = [
    {
      icon: <MessageCircle size={20} className="text-text-primary" />,
      title: 'Close Deals on WhatsApp. Automatically.',
      body: 'Qualify leads through AI conversations and send follow-ups without manual effort.',
    },
    {
      icon: <BarChart3 size={20} className="text-text-primary" />,
      title: 'Know Exactly What is Working.',
      body: 'Track deflection, CSAT, response times, and revenue attribution in one dashboard.',
    },
    {
      icon: <Users size={20} className="text-text-primary" />,
      title: 'Built for Teams',
      body: 'Roles and permissions keep multi-user workflows clean, secure, and accountable.',
    },
    {
      icon: <Plug size={20} className="text-text-primary" />,
      title: 'Integrates in Minutes',
      body: 'Connect your channels and deploy quickly without custom engineering for day one.',
    },
  ];

  const containerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: 'easeOut' },
    },
  };

  return (
    <section id="features" className="bg-main py-28 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-20">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            What Velora Does
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary max-w-4xl mx-auto leading-[1.2] tracking-[-0.02em]"
          >
            Everything your support and sales team needs.
            <br />
            <span className="text-text-secondary">Nothing they do not.</span>
          </motion.h2>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-6 gap-6"
        >
          {featuredCards.map((feature) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              whileHover={{
                y: -4,
                boxShadow: '0 24px 48px -30px rgba(10, 10, 10, 0.5)',
                borderColor: 'rgba(10, 10, 10, 0.12)',
              }}
              className="md:col-span-3 rounded-[26px] border border-white/85 bg-white/70 backdrop-blur-xl p-8 shadow-[0_18px_42px_-30px_rgba(10,10,10,0.5)] transition-all"
            >
              <div className="mb-6 inline-flex rounded-2xl border border-white/80 bg-white/90 p-3 shadow-sm">
                {feature.icon}
              </div>

              <h3 className="text-[1.55rem] font-semibold text-text-primary tracking-[-0.02em] leading-[1.25] mb-3">
                {feature.title}
              </h3>

              <p className="text-text-secondary leading-[1.75] text-[15px] mb-6">
                {feature.body}
              </p>

              {feature.type === 'knowledge' && (
                <div className="mt-auto flex flex-wrap gap-2.5">
                  {feature.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/90 bg-white/85 px-3 py-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-text-secondary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {feature.type === 'support' && (
                <div className="mt-auto space-y-3 rounded-2xl border border-white/90 bg-white/82 p-4">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-sb border border-border" />
                    <div className="flex-1 rounded-lg rounded-tl-none bg-main p-2.5 text-[11px] text-text-secondary">
                      Where is my order #1234?
                    </div>
                  </div>
                  <div className="flex gap-2 flex-row-reverse">
                    <div className="w-6 h-6 rounded-full bg-text-primary text-main text-[10px] font-semibold flex items-center justify-center">V</div>
                    <div className="flex-1 rounded-lg rounded-tr-none bg-text-primary p-2.5 text-[11px] text-main">
                      Hi! Your order is currently in transit. Expected delivery: Tuesday.
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ))}

          {compactCards.map((feature) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              whileHover={{
                y: -4,
                boxShadow: '0 24px 48px -30px rgba(10, 10, 10, 0.45)',
                borderColor: 'rgba(10, 10, 10, 0.12)',
              }}
              className="md:col-span-2 rounded-[22px] border border-white/85 bg-white/65 backdrop-blur-xl p-6 shadow-[0_14px_32px_-28px_rgba(10,10,10,0.45)] transition-all"
            >
              <div className="mb-4 inline-flex rounded-xl border border-white/80 bg-white/90 p-2.5">
                {feature.icon}
              </div>
              <h3 className="text-[1.08rem] font-semibold text-text-primary mb-2.5 leading-[1.35]">
                {feature.title}
              </h3>
              <p className="text-text-secondary text-[14px] leading-[1.75]">
                {feature.body}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default Features;
