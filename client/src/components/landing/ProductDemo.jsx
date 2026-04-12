import React from 'react';
import { motion } from 'framer-motion';

const ProductDemo = () => {
  const callouts = [
    { top: '21%', left: '15%', label: 'Knowledge Core', desc: 'Grounded answers from your docs' },
    { top: '34%', left: '58%', label: 'Lead Scoring', desc: 'Prioritizes high-intent buyers' },
    { top: '61%', left: '68%', label: 'Inbox View', desc: 'Website and WhatsApp together' },
    { top: '74%', left: '24%', label: 'Automation Logs', desc: 'Full decision transparency' },
  ];

  return (
    <section className="bg-main py-28 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            The Product
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary mb-5 tracking-[-0.02em]"
          >
            See it in action.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-text-secondary text-[16px] sm:text-[17px] max-w-2xl mx-auto leading-[1.8]"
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
          <div className="pointer-events-none absolute -inset-8 rounded-[36px] bg-white/80 blur-2xl" />

          <div className="relative rounded-[30px] border border-white/85 bg-white/70 backdrop-blur-2xl p-3 shadow-[0_30px_80px_-42px_rgba(10,10,10,0.65)] overflow-hidden">
            <div className="rounded-[22px] border border-border bg-main p-2">
              <img
                src="/dashboard-mockup.png"
                alt="Velora dashboard demo"
                className="w-full h-auto rounded-[14px]"
                loading="lazy"
                width="1400"
                height="850"
              />
            </div>

            <div className="absolute left-0 right-0 top-0 h-14 bg-gradient-to-b from-white/70 to-transparent pointer-events-none" />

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
                >
                  <div className="relative rounded-xl border border-white/85 bg-white/90 px-3 py-2 shadow-[0_14px_30px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl">
                    <div className="text-[11px] font-semibold text-text-primary">{callout.label}</div>
                    <div className="text-[10px] text-text-secondary mt-0.5">{callout.desc}</div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-5 text-center text-[12px] text-text-muted font-medium">
              This is what your support operations look like inside Velora.
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default ProductDemo;
