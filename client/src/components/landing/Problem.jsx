import React from 'react';
import { motion } from 'framer-motion';

const Problem = () => {
  const stats = [
    { value: '80+', label: 'Support messages per week for the average SMB' },
    { value: '4 hours', label: 'Average first response time without automation' },
    { value: '35%', label: 'Potential revenue lost to unanswered WhatsApp leads' },
  ];

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.6, ease: 'easeOut' }
    }
  };

  const containerVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.1 }
    }
  };

  return (
    <section className="relative px-6 py-28 overflow-hidden bg-shell">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-20">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            The Problem
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary max-w-4xl mx-auto tracking-[-0.02em] leading-[1.2]"
          >
            Your customers expect instant answers.
            <br />
            <span className="text-text-secondary">Your team cannot be everywhere at once.</span>
          </motion.h2>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20"
        >
          {stats.map((stat, idx) => (
            <motion.div
              key={idx}
              variants={itemVariants}
              whileHover={{ y: -5, borderColor: 'rgba(10, 10, 10, 0.12)' }}
              className="p-8 rounded-3xl bg-white/68 border border-white/85 backdrop-blur-xl transition-all text-center group shadow-[0_16px_44px_-32px_rgba(10,10,10,0.5)]"
            >
              <h3 className="text-[2.2rem] md:text-[2.7rem] font-semibold text-text-primary mb-3 tracking-[-0.02em]">
                {stat.value}
              </h3>
              <p className="text-text-secondary text-[13px] leading-relaxed max-w-[240px] mx-auto">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto text-center rounded-3xl border border-white/85 bg-white/65 backdrop-blur-xl px-8 py-10 shadow-[0_18px_45px_-34px_rgba(10,10,10,0.45)]"
        >
          <p className="text-text-secondary text-[16px] leading-[1.8]">
            The average small business receives 80+ support messages per week across WhatsApp, 
            email, and website chat. Most go unanswered for hours, and missed messages mean missed revenue.
          </p>
          <p className="text-text-secondary text-[16px] leading-[1.8] mt-6">
            Your team is stuck copy-pasting the same answers. Your sales leads go cold while 
            you're busy handling existing customers. And hiring more agents isn't a solution 
            you can afford.
          </p>
          <p className="text-text-primary text-[20px] font-semibold mt-8 tracking-[-0.01em]">
            Velora fixes this — without adding headcount.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default Problem;
