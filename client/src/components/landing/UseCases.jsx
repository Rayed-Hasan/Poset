import React from 'react';
import { motion } from 'framer-motion';

const UseCases = () => {
  const useCases = [
    {
      emoji: '🛍️',
      title: 'E-Commerce Stores',
      hook: 'Stop losing customers at 2 AM. Velora handles order status, returns, and product questions around the clock.',
      bg: 'bg-[#fff8ef]'
    },
    {
      emoji: '🏢',
      title: 'Service Businesses',
      hook: 'Qualify leads before your sales call. Let AI handle the intake, booking questions, and follow-ups.',
      bg: 'bg-[#f1f7ff]'
    },
    {
      emoji: '💻',
      title: 'SaaS & Tech Startups',
      hook: 'Deflect repetitive support tickets. Keep your engineering team building, not answering the same questions.',
      bg: 'bg-[#f5f3ff]'
    },
    {
      emoji: '🏪',
      title: 'Local & Retail',
      hook: 'WhatsApp is how your customers communicate. Now your business can respond like a team of five — even if it\'s just you.',
      bg: 'bg-[#eef9f4]'
    },
    {
      emoji: '🔧',
      title: 'Agencies & Consultants',
      hook: 'White-label Velora for your clients. Deploy branded AI support bots across multiple client accounts.',
      bg: 'bg-[#fff1f7]'
    }
  ];

  return (
    <section id="use-cases" className="bg-main py-28 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            Who It's For
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary mb-6 tracking-[-0.02em] leading-[1.15]"
          >
            Built for businesses
            <br />
            that move fast.
          </motion.h2>
        </div>

        <div className="flex overflow-x-auto gap-6 pb-12 scrollbar-hide snap-x snap-mandatory px-4 -mx-4">
          {useCases.map((useCase, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1 }}
              viewport={{ once: true }}
              whileHover={{ y: -4, boxShadow: '0 22px 44px -30px rgba(10,10,10,0.45)' }}
              className={`flex-shrink-0 w-[300px] md:w-[380px] p-8 rounded-3xl snap-center border border-white/90 backdrop-blur-xl ${useCase.bg} flex flex-col transition-all`}
            >
              <div className="text-4xl mb-6">{useCase.emoji}</div>
              <h3 className="text-[1.35rem] font-semibold text-text-primary mb-3 tracking-[-0.01em]">{useCase.title}</h3>
              <p className="text-text-secondary text-[15px] leading-[1.75]">
                "{useCase.hook}"
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default UseCases;
