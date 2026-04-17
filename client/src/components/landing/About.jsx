import React from 'react';
import { motion } from 'framer-motion';

const About = () => {
  return (
    <section id="about" className="bg-[#f1eadf] py-28 px-6 relative overflow-hidden">
      <div className="max-w-4xl mx-auto text-center relative z-10">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
        >
          About Velora
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-10 tracking-[-0.02em]"
        >
          Built by builders, for anyone with customers.
        </motion.h2>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-8 text-[16px] leading-[1.8] text-[#5f584d] text-left md:text-center rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] px-8 py-10"
        >
          <p>
            Velora was built from a real frustration. The best support platforms were designed for
            enterprise ops teams, big software budgets, and long implementation cycles.
          </p>
          <p>
            Meanwhile, growing businesses were juggling WhatsApp messages, Instagram DMs, and website
            chat with small teams and no automation layer that truly fit how customers communicate.
          </p>
          <p>
            Velora gives any business, from a solo founder to an enterprise team, one AI platform for
            support, sales, and conversation automation across every channel that matters.
          </p>
          <p className="text-[#161512] font-semibold text-[20px] tracking-[-0.01em]">
            Enterprise-grade automation, built in India, designed for businesses worldwide.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default About;
