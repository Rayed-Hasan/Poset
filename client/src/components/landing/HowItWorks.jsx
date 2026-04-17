import React from 'react';
import { motion } from 'framer-motion';
import { Plug, BookOpen, Rocket } from 'lucide-react';

const HowItWorks = () => {
  const steps = [
    {
      icon: <Plug size={24} />,
      title: 'Connect Your Channels',
      desc: 'Link your WhatsApp Business account, Instagram business page, or embed our web chat widget. Setup takes about 5 minutes.'
    },
    {
      icon: <BookOpen size={24} />,
      title: 'Train Your AI',
      desc: 'Upload your FAQs and product docs, or paste a URL. Velora reads, embeds, and remembers your content automatically.'
    },
    {
      icon: <Rocket size={24} />,
      title: 'Let It Run',
      desc: 'Your AI handles conversations 24/7. When something needs a human, it escalates with full context attached.'
    }
  ];

  return (
    <section id="how-it-works" className="bg-[#f1eadf] py-28 px-6 overflow-hidden relative">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-24">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            How It Works
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-6 tracking-[-0.02em]"
          >
            One platform. Every channel. Full automation.
          </motion.h2>
        </div>

        <div className="relative">
          <div className="hidden lg:block absolute top-[50px] left-[14%] right-[14%] h-[2px] bg-[#d7cebf]">
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
              className="h-full bg-[#161512] origin-left"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-16 relative z-10">
            {steps.map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.2 }}
                viewport={{ once: true }}
                className="text-center group"
              >
                <div className="relative mb-8 mx-auto w-24 h-24 rounded-full border border-[#d4cab8] bg-[#fffdf8] flex items-center justify-center text-[#161512]">
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[#161512] text-[#f6f1e8] text-xs font-semibold flex items-center justify-center">
                    {idx + 1}
                  </div>
                  {step.icon}
                </div>
                <h3 className="text-[1.45rem] font-semibold text-[#161512] mb-3 tracking-[-0.01em]">{step.title}</h3>
                <p className="text-[#5f584d] text-[15px] leading-[1.75] max-w-sm mx-auto">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
