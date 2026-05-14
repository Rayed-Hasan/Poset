import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { VeloraLogoIcon } from '../VeloraLogo';

const Hero = () => {
  const navigate = useNavigate();

  const containerVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.12 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: 'easeOut' },
    },
  };

  const trustPoints = [
    'Starter plan: 7-day free trial',
    'No credit card required',
    'Setup in 5 minutes',
  ];

  return (
    <section className="relative min-h-screen px-6 pb-20 pt-32 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 top-[-7rem] h-[32rem] bg-[radial-gradient(72%_72%_at_50%_0%,rgba(22,21,18,0.14),rgba(246,241,232,0)_72%)]" />
      </div>

      <motion.div
        initial={{ opacity: 0, rotate: -18, scale: 0.95 }}
        animate={{ opacity: 0.09, rotate: -8, scale: 1 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
        className="pointer-events-none absolute -right-24 top-10 hidden lg:block text-[#161512]"
      >
        <VeloraLogoIcon size={520} />
      </motion.div>

      <div className="pointer-events-none absolute -left-16 bottom-8 hidden lg:block opacity-[0.08] text-[#161512]">
        <VeloraLogoIcon size={190} />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="text-left"
        >
          <motion.div
            variants={itemVariants}
            className="inline-flex items-center gap-2 rounded-full border border-[#d9d0c2] bg-[#fffdf8] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5f584d]"
          >
            <span className="relative flex h-2.5 w-2.5 items-center justify-center">
              <VeloraLogoIcon size={10} className="text-[#5f584d]" />
            </span>
            WhatsApp · Instagram · Web · All in One AI
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="mt-8 text-[2.5rem] sm:text-[3.3rem] lg:text-[4.3rem] font-semibold tracking-[-0.04em] leading-[1.06] text-[#161512]"
          >
            Your AI reads your entire business.
            <br />
            <span className="text-[#5f584d]">And answers every customer question.</span>
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mt-6 max-w-xl text-[16px] sm:text-[18px] leading-[1.8] text-[#5f584d]"
          >
            Upload your FAQs, product docs, and support guides. Velora reads them — then answers
            customer questions on WhatsApp, Instagram, and your website. 24/7. Your team
            only steps in for the conversations that actually need them.
          </motion.p>

          <motion.div variants={itemVariants} className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <button
              onClick={() => navigate('/signup')}
              className="inline-flex items-center justify-center rounded-full border border-[#161512] bg-[#161512] px-7 py-3 text-[14px] font-semibold text-[#f6f1e8] transition hover:bg-[#2a261f]"
            >
              Start free on Starter →
            </button>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-full border border-[#d1c8ba] bg-[#fffdf8] px-7 py-3 text-[14px] font-semibold text-[#161512] transition hover:border-[#b9ae9d]"
            >
              See How It Works
            </a>
          </motion.div>

          <motion.div variants={itemVariants} className="mt-9 flex flex-wrap gap-3">
            {trustPoints.map((point) => (
              <div
                key={point}
                className="inline-flex items-center gap-2 rounded-full border border-[#d9d0c2] bg-[#fffdf8] px-4 py-2 text-[12px] font-medium text-[#5f584d]"
              >
                <VeloraLogoIcon size={10} className="text-[#787062]" />
                {point}
              </div>
            ))}
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease: 'easeOut' }}
          className="relative flex flex-col items-center"
        >
          <div className="relative w-full rounded-[30px] border border-[#d5ccbd] bg-[#f0e8dc] p-3 shadow-[0_30px_60px_-44px_rgba(22,21,18,0.42)]">
            <div className="rounded-[22px] border border-[#d8d0c2] bg-[#f7f2e9] p-2">
              <motion.img
                src="/dashboard-new-1.png"
                alt="Velora dashboard — Growth Operations View with CSAT, deflection rate and AI spend monitor"
                className="hero-dashboard w-full rounded-[14px] border border-[#d8d0c2]"
                loading="eager"
                whileHover={{ filter: 'brightness(1.04)' }}
              />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10, x: -20 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            transition={{ delay: 0.7 }}
            whileHover={{ y: -3 }}
            className="absolute -left-5 top-8 hidden sm:block rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] px-4 py-3"
          >
            <p className="text-[11px] tracking-[0.1em] uppercase text-[#7b7365]">AI Deflection</p>
            <p className="mt-1 text-[19px] font-semibold text-[#161512]">70%</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10, x: 20 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            transition={{ delay: 0.85 }}
            whileHover={{ y: -3 }}
            className="absolute -right-5 bottom-10 hidden sm:block rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] px-4 py-3"
          >
            <p className="text-[11px] tracking-[0.1em] uppercase text-[#7b7365]">Avg Response</p>
            <p className="mt-1 text-[19px] font-semibold text-[#161512]">under 1m</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
