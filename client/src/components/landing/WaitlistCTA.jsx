import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const WaitlistCTA = () => {
  const navigate = useNavigate();

  return (
    <section id="waitlist" className="bg-[#f6f1e8] py-28 px-6 relative overflow-hidden">
      <div className="max-w-5xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="rounded-[28px] border border-[#d8cfbf] bg-[#fffdf8] p-8 sm:p-12"
        >
          <p className="text-[#756d5f] text-[11px] font-semibold tracking-[0.16em] uppercase mb-5">Start Today</p>
          <h2 className="text-[1.95rem] md:text-[2.9rem] font-semibold text-[#161512] mb-5 leading-[1.18] tracking-[-0.03em]">
            The best time to automate your business was yesterday.
            <br />
            <span className="text-[#5f584d]">The second best time is now.</span>
          </h2>
          <p className="text-[#5f584d] text-[16px] mb-10 max-w-2xl mx-auto leading-[1.8]">
            Starter plan includes a 7-day free trial. No credit card. Full access. Cancel anytime.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => navigate('/signup')}
              className="w-full sm:w-auto px-9 py-4 rounded-full border border-[#161512] bg-[#161512] text-[#f6f1e8] font-semibold hover:bg-[#2a261f] transition-all text-base"
            >
              Start free on Starter →
            </button>
            <a
              href="#how-it-works"
              className="w-full sm:w-auto px-9 py-4 rounded-full border border-[#d1c8ba] bg-[#fffdf8] text-[#161512] font-semibold hover:border-[#b9ae9d] transition-all text-base"
            >
              See how it works
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default WaitlistCTA;
