import React from 'react';
import { motion } from 'framer-motion';

const SocialProof = () => {
  const industries = [
    { name: 'E-Commerce', emoji: '🛍️' },
    { name: 'SaaS', emoji: '💻' },
    { name: 'Agencies', emoji: '🏢' },
    { name: 'Local Services', emoji: '🏪' },
    { name: 'Hospitality', emoji: '🏨' },
  ];

  return (
    <section className="relative z-10 py-10 border-y border-border bg-white/45 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10">
          <p className="text-text-muted text-[11px] font-semibold tracking-[0.16em] uppercase">
            Trusted by teams across
          </p>
          
          <div className="flex w-full md:w-auto overflow-x-auto md:overflow-visible justify-start md:justify-center items-center gap-3 pb-2 md:pb-0 scrollbar-hide">
            {industries.map((item, idx) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="shrink-0 flex items-center gap-2.5 px-4 py-2 rounded-full border border-white/85 bg-white/70 text-text-secondary text-[13px] font-semibold backdrop-blur-xl hover:border-border hover:text-text-primary transition-all cursor-default"
              >
                <span>{item.emoji}</span>
                <span>{item.name}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default SocialProof;
