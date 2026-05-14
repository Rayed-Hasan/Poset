import React from 'react';
import { motion } from 'framer-motion';

const ProductDemo = () => {
  const callouts = [
    { top: '10%', left: '20%', label: 'Pipeline Overview', desc: 'Track every stage at a glance' },
    { top: '10%', left: '62%', label: 'Lead Scoring', desc: 'AI-ranked by conversion intent' },
    { top: '55%', left: '62%', label: 'Multi-channel', desc: 'WhatsApp, Email & Web unified' },
    { top: '70%', left: '20%', label: 'CRM Contacts', desc: 'Full prospect history in one view' },
  ];

  return (
    <section className="bg-[#f1eadf] py-28 px-6 overflow-hidden relative">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            The Product
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-5 tracking-[-0.02em]"
          >
            See it in action.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-[#5f584d] text-[16px] sm:text-[17px] max-w-2xl mx-auto leading-[1.8]"
          >
            Complete visibility over every conversation, AI decision, and revenue
            outcome — in real time.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8 }}
          className="relative max-w-6xl mx-auto"
        >
          <div className="relative rounded-[30px] border border-[#d4cab8] bg-[#f0e8dc] p-3 shadow-[0_30px_70px_-42px_rgba(22,21,18,0.45)] overflow-hidden">
            <div className="rounded-[22px] border border-[#d8d0c2] bg-[#f7f2e9] p-2">
              <img
                src="/dashboard-new-2.png"
                alt="Velora CRM dashboard — AI-qualified leads with multi-channel tracking"
                className="w-full h-auto rounded-[14px] border border-[#d8d0c2]"
                loading="lazy"
                width="1365"
                height="650"
              />
            </div>

            <div className="absolute left-0 right-0 top-0 h-14 bg-gradient-to-b from-black/10 to-transparent pointer-events-none" />

            <div className="hidden lg:block absolute inset-0">
              {callouts.map((callout, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.92 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.25 + (idx * 0.08), duration: 0.4 }}
                  viewport={{ once: true }}
                  style={{ top: callout.top, left: callout.left }}
                  className="absolute"
                  whileHover={{ y: -2 }}
                >
                  <div className="relative rounded-xl border border-[#d3c8b7] bg-[#fffdf8] px-3 py-2">
                    <div className="text-[11px] font-semibold text-[#1c1914]">{callout.label}</div>
                    <div className="text-[10px] text-[#665f53] mt-0.5">{callout.desc}</div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-5 text-center text-[12px] text-[#665f53] font-medium">
              This is what your sales pipeline looks like inside Velora.
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default ProductDemo;
