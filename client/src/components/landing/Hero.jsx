import React from 'react';
import { motion } from 'framer-motion';

const Hero = () => {
  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.12,
      },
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
    '14-day trial, no card required',
    '5-minute setup',
    'WhatsApp-native from day one',
  ];

  return (
    <section className="relative min-h-screen px-6 pb-20 pt-32 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-[-20%] right-[-10%] h-[28rem] w-[28rem] rounded-full bg-[#eeedfe] blur-3xl opacity-90" />
        <div className="absolute bottom-[-20%] left-[-10%] h-[24rem] w-[24rem] rounded-full bg-white blur-3xl opacity-90" />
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
            className="inline-flex items-center gap-2 rounded-full border border-border bg-white/65 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-secondary backdrop-blur-xl"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-accent-green-text opacity-40 animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-green-text" />
            </span>
            Now in Early Access
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="mt-8 text-[2.6rem] sm:text-[3.3rem] lg:text-[4.4rem] font-bold tracking-[-0.03em] leading-[1.06] text-text-primary"
          >
            Your Business, <span className="relative inline-block">Handled.</span>
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mt-6 max-w-xl text-[16px] sm:text-[18px] leading-[1.75] text-text-secondary"
          >
            Velora gives small businesses an AI-powered support agent and WhatsApp sales bot
            that works 24/7, so your team handles fewer tickets and closes more deals.
          </motion.p>

          <motion.div variants={itemVariants} className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <a
              href="#waitlist"
              className="inline-flex items-center justify-center rounded-full bg-text-primary px-7 py-3 text-[14px] font-semibold text-main transition hover:opacity-90"
            >
              Join the Waitlist →
            </a>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-full border border-border bg-white/70 px-7 py-3 text-[14px] font-semibold text-text-primary backdrop-blur-xl transition hover:bg-white"
            >
              See How It Works ↓
            </a>
          </motion.div>

          <motion.div variants={itemVariants} className="mt-9 flex flex-wrap gap-3">
            {trustPoints.map((point) => (
              <div
                key={point}
                className="rounded-full border border-white/80 bg-white/65 px-4 py-2 text-[12px] font-medium text-text-secondary backdrop-blur-xl"
              >
                ✦ {point}
              </div>
            ))}
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease: 'easeOut' }}
          className="relative"
        >
          <div className="pointer-events-none absolute -inset-8 rounded-[34px] bg-white/70 blur-2xl" />

          <div className="relative rounded-[30px] border border-white/80 bg-white/60 p-3 backdrop-blur-2xl shadow-[0_32px_80px_-38px_rgba(0,0,0,0.55)]">
            <div className="rounded-[22px] border border-border bg-main p-2">
              <img
                src="/dashboard-mockup.png"
                alt="Velora dashboard preview"
                className="hero-dashboard w-full rounded-[14px] border border-border/70"
                loading="eager"
              />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="absolute -left-5 top-8 hidden sm:block rounded-2xl border border-white/90 bg-white/80 px-4 py-3 shadow-[0_16px_32px_-18px_rgba(0,0,0,0.45)] backdrop-blur-xl"
          >
            <p className="text-[11px] tracking-[0.1em] uppercase text-text-muted">AI Deflection</p>
            <p className="mt-1 text-[19px] font-semibold text-text-primary">70%</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85 }}
            className="absolute -right-5 bottom-10 hidden sm:block rounded-2xl border border-white/90 bg-white/80 px-4 py-3 shadow-[0_16px_32px_-18px_rgba(0,0,0,0.45)] backdrop-blur-xl"
          >
            <p className="text-[11px] tracking-[0.1em] uppercase text-text-muted">Avg Response</p>
            <p className="mt-1 text-[19px] font-semibold text-text-primary">under 1m</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
