import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { VELORA_MARK_PATH } from '../VeloraLogo';

const UseCases = () => {
  const [hoveredCard, setHoveredCard] = useState(null);

  const useCases = [
    {
      title: 'E-Commerce Stores',
      hook: 'Stop losing customers at 2 AM. Velora handles order status, returns, and product questions around the clock.',
      segment: 'Business Example',
    },
    {
      title: 'Service Businesses',
      hook: 'Qualify leads before your sales call. Let AI handle the intake, booking questions, and follow-ups.',
      segment: 'Business Example',
    },
    {
      title: 'SaaS & Tech Startups',
      hook: 'Deflect repetitive support tickets. Keep your engineering team building, not answering the same questions.',
      segment: 'Business Example',
    },
    {
      title: 'Local & Retail',
      hook: 'WhatsApp is how your customers communicate. Now your business can respond like a team of five — even if it\'s just you.',
      segment: 'Business Example',
    },
    {
      title: 'Agencies & Consultants',
      hook: 'White-label Velora for your clients. Deploy branded AI support bots across multiple client accounts.',
      segment: 'Business Example',
    }
  ];

  const duplicatedUseCases = [...useCases, ...useCases];
  const hoverStars = [
    { left: '10%', top: '14%', driftX: -8, driftY: -12, delay: 0 },
    { left: '78%', top: '22%', driftX: 10, driftY: -9, delay: 0.08 },
    { left: '18%', top: '76%', driftX: -7, driftY: 8, delay: 0.14 },
    { left: '86%', top: '72%', driftX: 8, driftY: 10, delay: 0.2 },
  ];

  return (
    <section id="use-cases" className="bg-[#f6f1e8] py-28 px-6 overflow-hidden relative">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            Who It's For
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-6 tracking-[-0.02em] leading-[1.15]"
          >
            Built for businesses
            <br />
            that move fast.
          </motion.h2>
        </div>

        <div className="relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-[#f6f1e8] to-transparent z-20 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-[#f6f1e8] to-transparent z-20 pointer-events-none" />

          <motion.div
            className="flex w-max gap-6"
            animate={{ x: ['0%', '-50%'] }}
            transition={{
              duration: 38,
              ease: 'linear',
              repeat: Infinity,
            }}
          >
            {duplicatedUseCases.map((useCase, idx) => (
              <motion.div
                key={`${useCase.title}-${idx}`}
                onHoverStart={() => setHoveredCard(`${useCase.title}-${idx}`)}
                onHoverEnd={() => setHoveredCard(null)}
                whileHover={{ y: -4 }}
                className="relative flex-shrink-0 w-[300px] md:w-[380px] p-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] flex flex-col transition-all"
              >
                <div className="pointer-events-none absolute inset-0">
                  {hoverStars.map((star, starIndex) => {
                    const isActive = hoveredCard === `${useCase.title}-${idx}`;
                    return (
                      <motion.span
                        key={`${idx}-${starIndex}`}
                        className="absolute block h-3 w-3 text-[#6f685b]"
                        style={{ left: star.left, top: star.top }}
                        animate={isActive
                          ? {
                              x: [0, star.driftX, 0],
                              y: [0, star.driftY, 0],
                              rotate: [0, 10, 0],
                              opacity: [0.18, 0.44, 0.18],
                            }
                          : {
                              x: 0,
                              y: 0,
                              rotate: 0,
                              opacity: 0.18,
                            }}
                        transition={isActive
                          ? {
                              duration: 1.9 + starIndex * 0.25,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: star.delay,
                            }
                          : { duration: 0.2 }}
                      >
                        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d={VELORA_MARK_PATH} fill="currentColor" />
                        </svg>
                      </motion.span>
                    );
                  })}
                </div>

                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#756d5f] mb-5">
                  {useCase.segment}
                </p>
                <h3 className="text-[1.35rem] font-semibold text-[#161512] mb-3 tracking-[-0.01em]">{useCase.title}</h3>
                <p className="text-[#5f584d] text-[15px] leading-[1.75]">
                  "{useCase.hook}"
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default UseCases;
