import React from 'react';
import { motion } from 'framer-motion';

const SocialProof = () => {
  const testimonials = [
    {
      quote: 'Be our first solo founder to experience Velora! Start your free trial and get featured here.',
      label: 'Solo Founder / Freelancer',
    },
    {
      quote: 'Join us as our first mid-size business partner! Launch your AI assistant and share your success story.',
      label: 'Mid-Size Business',
    },
    {
      quote: 'Be our pioneering agency or enterprise user! Transform your customer support and get featured.',
      label: 'Agency / Enterprise',
    },
  ];

  return (
    <section className="relative z-10 border-y border-[#d9d0c2] bg-[#f1eadf] px-6 py-20">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[#756d5f] text-[11px] font-semibold tracking-[0.16em] uppercase">
            Social Proof
          </p>
          <h2 className="mt-4 text-[2rem] md:text-[2.6rem] font-semibold tracking-[-0.02em] text-[#161512]">
            Built for businesses of every size.
          </h2>
          <p className="mt-4 text-[16px] leading-[1.8] text-[#5f584d]">
            From solo founders to established teams, Velora scales with you.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {testimonials.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              viewport={{ once: true }}
              className="rounded-2xl border border-[#d2c9ba] bg-[#fffdf8] p-6"
            >
              <p className="text-[14px] leading-[1.8] text-[#5f584d]">{item.quote}</p>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#756d5f]">
                {item.label}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SocialProof;
