import React from 'react';
import { motion } from 'framer-motion';

const Problem = () => {
  const stats = [
    { value: '80+', label: 'Customer conversations per week across WhatsApp, Instagram & web chat' },
    { value: '4 hours', label: 'Average first response time without automation' },
    { value: '70%', label: 'Of tickets resolved automatically with Velora AI' },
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
    <section className="relative px-6 py-28 overflow-hidden bg-[#f6f1e8]">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-20">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            The Problem
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] max-w-4xl mx-auto tracking-[-0.02em] leading-[1.2]"
          >
            Your customers message you constantly.
            <br />
            <span className="text-[#5f584d]">Your team can't keep up.</span>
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
              whileHover={{ y: -4 }}
              className="p-8 rounded-3xl bg-[#fffdf8] border border-[#d8cfbf] transition-all text-center"
            >
              <h3 className="text-[2.2rem] md:text-[2.7rem] font-semibold text-[#161512] mb-3 tracking-[-0.02em]">
                {stat.value}
              </h3>
              <p className="text-[#5f584d] text-[13px] leading-relaxed max-w-[240px] mx-auto">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto text-center rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] px-8 py-10"
        >
          <p className="text-[#5f584d] text-[16px] leading-[1.8]">
            The average growing business handles 80+ customer conversations per week across
            WhatsApp, Instagram, and web chat — most of them left on read for hours.
          </p>
          <p className="text-[#5f584d] text-[16px] leading-[1.8] mt-6">
            Your team is stuck copy-pasting the same answers across three apps. Your sales leads
            go cold while you're busy handling existing customers. And hiring more people isn't
            the answer — it's a delay.
          </p>
          <p className="text-[#756d5f] text-[17px] font-medium mt-6 italic">
            You're not failing. You're under-tooled.
          </p>
          <p className="text-[#161512] text-[20px] font-semibold mt-4 tracking-[-0.01em]">
            Velora fixes this — without adding headcount.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default Problem;
