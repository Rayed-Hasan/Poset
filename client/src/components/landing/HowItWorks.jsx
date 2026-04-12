import React from 'react';
import { motion } from 'framer-motion';
import { Plug, BookOpen, Rocket } from 'lucide-react';

const HowItWorks = () => {
  const steps = [
    {
      icon: <Plug size={24} />,
      title: 'Connect Your Channels',
      desc: 'Link your WhatsApp Business account or paste your website URL. Velora handles the webhooks, verification, and setup.'
    },
    {
      icon: <BookOpen size={24} />,
      title: 'Train Your AI',
      desc: 'Upload your knowledge base: product docs, FAQs, pricing, policies. Velora processes and embeds everything automatically.'
    },
    {
      icon: <Rocket size={24} />,
      title: 'Go Live',
      desc: 'Activate your AI agent. It starts handling conversations immediately. You monitor, refine, and scale from the dashboard.'
    }
  ];

  return (
    <section id="how-it-works" className="bg-shell py-28 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-24">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            The Process
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary mb-6 tracking-[-0.02em]"
          >
            Up and running in 3 steps.
          </motion.h2>
        </div>

        <div className="relative">
          <div className="hidden lg:block absolute top-[50px] left-[14%] right-[14%] h-[2px] bg-border">
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
              className="h-full bg-text-primary origin-left"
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
                <div className="relative mb-8 mx-auto w-24 h-24 rounded-full border border-white/85 bg-white/78 backdrop-blur-xl shadow-[0_16px_30px_-20px_rgba(10,10,10,0.45)] flex items-center justify-center text-text-secondary group-hover:text-text-primary transition-all duration-300">
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-text-primary text-main text-xs font-semibold flex items-center justify-center">
                    {idx + 1}
                  </div>
                  {step.icon}
                </div>
                <h3 className="text-[1.45rem] font-semibold text-text-primary mb-3 tracking-[-0.01em]">{step.title}</h3>
                <p className="text-text-secondary text-[15px] leading-[1.75] max-w-sm mx-auto">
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
