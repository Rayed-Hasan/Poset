import React from 'react';
import { motion } from 'framer-motion';

const SocialProof = () => {
  const industries = [
    'E-Commerce',
    'SaaS',
    'Agencies',
    'Local Services',
    'Hospitality',
  ];

  return (
    <section className="relative z-10 py-10 border-y border-[#d9d0c2] bg-[#f1eadf]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10">
          <p className="text-[#756d5f] text-[11px] font-semibold tracking-[0.16em] uppercase">
            Trusted by teams across
          </p>

          <div className="flex w-full md:w-auto overflow-x-auto md:overflow-visible justify-start md:justify-center items-center gap-3 pb-2 md:pb-0 scrollbar-hide">
            {industries.map((name, idx) => (
              <motion.div
                key={name}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="shrink-0 px-4 py-2 rounded-full border border-[#d2c9ba] bg-[#fffdf8] text-[#201d17] text-[13px] font-semibold hover:border-[#bcae9a] transition-all cursor-default"
              >
                {name}
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default SocialProof;
