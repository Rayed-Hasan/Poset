import React from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, Zap, MessageCircle, BarChart3, Users, Plug } from 'lucide-react';

const Features = () => {
  const featuredCards = [
    {
      icon: <BrainCircuit size={28} className="text-[#161512]" />,
      title: 'Train It Once. Use It Forever.',
      body: 'Upload your product docs, FAQs, pricing pages, or URLs. Velora reads, remembers, and answers using your real business context.',
      tags: ['PDF Upload', 'URL Scraping', 'Plain Text', 'Auto-Updates'],
      type: 'knowledge',
    },
    {
      icon: <Zap size={28} className="text-[#161512]" />,
      title: 'Resolve 70% of Tickets Without a Human.',
      body: 'Velora handles routine support instantly and escalates uncertain cases with full context, so your team never starts from zero.',
      type: 'support',
    },
  ];

  const compactCards = [
    {
      icon: <MessageCircle size={20} className="text-[#161512]" />,
      title: 'Close Deals on WhatsApp. Automatically.',
      body: 'Qualify leads through AI conversations and send follow-ups without manual effort.',
    },
    {
      icon: <BarChart3 size={20} className="text-[#161512]" />,
      title: 'Know Exactly What is Working.',
      body: 'Track deflection, CSAT, response times, and revenue attribution in one dashboard.',
    },
    {
      icon: <Users size={20} className="text-[#161512]" />,
      title: 'Built for Teams',
      body: 'Roles and permissions keep multi-user workflows clean, secure, and accountable.',
    },
    {
      icon: <Plug size={20} className="text-[#161512]" />,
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
    <section id="features" className="bg-[#f6f1e8] py-28 px-6 relative overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-20">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            What Velora Does
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] max-w-4xl mx-auto leading-[1.2] tracking-[-0.02em]"
          >
            Everything your support and sales team needs.
            <br />
            <span className="text-[#5f584d]">Nothing they do not.</span>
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
              whileHover={{ y: -4 }}
              className="md:col-span-3 rounded-[26px] border border-[#d8cfbf] bg-[#fffdf8] p-8 transition-all"
            >
              <div className="mb-6 inline-flex rounded-2xl border border-[#d2c8b8] bg-[#f3ecdf] p-3">
                {feature.icon}
              </div>

              <h3 className="text-[1.55rem] font-semibold text-[#161512] tracking-[-0.02em] leading-[1.25] mb-3">
                {feature.title}
              </h3>

              <p className="text-[#5f584d] leading-[1.75] text-[15px] mb-6">
                {feature.body}
              </p>

              {feature.type === 'knowledge' && (
                <div className="mt-auto flex flex-wrap gap-2.5">
                  {feature.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#d3c9ba] bg-[#f6f1e8] px-3 py-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-[#4f493f]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {feature.type === 'support' && (
                <div className="mt-auto space-y-3 rounded-2xl border border-[#d8cfbf] bg-[#f8f3ea] p-4">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-[#e7dece] border border-[#cfc5b5]" />
                    <div className="flex-1 rounded-lg rounded-tl-none bg-[#efe6d8] p-2.5 text-[11px] text-[#4f493f]">
                      Where is my order #1234?
                    </div>
                  </div>
                  <div className="flex gap-2 flex-row-reverse">
                    <div className="w-6 h-6 rounded-full bg-[#161512] text-[#f6f1e8] text-[10px] font-semibold flex items-center justify-center">V</div>
                    <div className="flex-1 rounded-lg rounded-tr-none bg-[#161512] p-2.5 text-[11px] text-[#f6f1e8]">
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
              whileHover={{ y: -4 }}
              className="md:col-span-2 rounded-[22px] border border-[#d8cfbf] bg-[#fffdf8] p-6 transition-all"
            >
              <div className="mb-4 inline-flex rounded-xl border border-[#d2c8b8] bg-[#f3ecdf] p-2.5">
                {feature.icon}
              </div>
              <h3 className="text-[1.08rem] font-semibold text-[#161512] mb-2.5 leading-[1.35]">
                {feature.title}
              </h3>
              <p className="text-[#5f584d] text-[14px] leading-[1.75]">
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
