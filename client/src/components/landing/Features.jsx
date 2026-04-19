import React from 'react';
import { motion } from 'framer-motion';

const Features = () => {
  const features = [
    {
      title: 'AI Support Agent',
      body: 'Handles up to 70% of tickets automatically and escalates only when needed.',
    },
    {
      title: 'WhatsApp Automation',
      body: 'Capture, qualify, and follow up with leads through WhatsApp conversations.',
    },
    {
      title: 'Instagram DM Automation',
      body: 'Reply to DMs, route leads, and avoid missed opportunities on Instagram.',
    },
    {
      title: 'Knowledge Base',
      body: 'Train once with docs and URLs so answers stay accurate and consistent.',
    },
    {
      title: 'Sales Automation Engine',
      body: 'Trigger Slack alerts, emails, and webhook workflows using visual logic.',
    },
    {
      title: 'Analytics Dashboard',
      body: 'Track AI deflection, response quality, CSAT, and lead performance in real time.',
    },
    {
      title: 'Web Chat Widget',
      body: 'Embed on any site in minutes and run the same AI across every channel.',
    },
    {
      title: 'Multi-Team Roles',
      body: 'Support owners, admins, and agents with clear role-based access and routing.',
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
            Features
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] max-w-4xl mx-auto leading-[1.2] tracking-[-0.02em]"
          >
            Everything your support and sales operation needs.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mx-auto mt-6 max-w-3xl text-[16px] leading-[1.8] text-[#5f584d]"
          >
            No add-ons. No per-feature pricing. Every capability is real and usable from day one.
            Interakt and Zoko build decision trees. Velora reads your business.
          </motion.p>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              whileHover={{ y: -4 }}
              className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-7 transition-all"
            >
              <div className="mb-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d3c9ba] bg-[#f6f1e8] text-[13px] font-semibold text-[#161512]">
                ✓
              </div>

              <h3 className="text-[1.25rem] font-semibold text-[#161512] tracking-[-0.01em] leading-[1.35] mb-2.5">
                {feature.title}
              </h3>

              <p className="text-[#5f584d] leading-[1.75] text-[15px]">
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
