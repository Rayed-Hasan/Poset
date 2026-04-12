import React from 'react';
import { motion } from 'framer-motion';

const About = () => {
  return (
    <section id="about" className="bg-shell py-28 px-6 relative overflow-hidden">
      
      <div className="max-w-4xl mx-auto text-center relative z-10">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="text-text-muted font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
        >
          About Velora
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-[2rem] md:text-[2.8rem] font-semibold text-text-primary mb-10 tracking-[-0.02em]"
        >
          Built by founders, for founders.
        </motion.h2>
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-8 text-[16px] leading-[1.8] text-text-secondary text-left md:text-center rounded-3xl border border-white/85 bg-white/72 backdrop-blur-xl px-8 py-10 shadow-[0_18px_42px_-32px_rgba(10,10,10,0.45)]"
        >
          <p>
            Velora was born from a simple frustration: the best customer 
            support and sales automation tools were either too expensive, 
            too complex, or not built for how small businesses actually 
            communicate — on WhatsApp, at odd hours, in multiple languages.
          </p>
          <p>
            We're building the support infrastructure that every small 
            business deserves — AI-grade, without enterprise pricing or 
            enterprise complexity.
          </p>
          <p className="text-text-primary font-semibold text-[20px] tracking-[-0.01em]">
            We're in early access. Join us while it's still early.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default About;
