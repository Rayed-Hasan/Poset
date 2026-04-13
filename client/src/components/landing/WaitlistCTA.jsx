import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import toast from 'react-hot-toast';
import { VeloraLogoIcon } from '../VeloraLogo';

const WaitlistCTA = () => {
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    setError('');
    
    try {
      const apiBase = import.meta.env.VITE_API_URL || '';
      await axios.post(`${apiBase}/api/v1/waitlist`, { email: email.trim(), source: 'landing_page' });
      setIsSubmitted(true);
      toast.success("You're on the waitlist!");
    } catch (err) {
      toast.error(err.response?.data?.error || 'Something went wrong. Please try again.');
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section id="waitlist" className="bg-[#f6f1e8] py-28 px-6 relative overflow-hidden">
      <div className="max-w-5xl mx-auto text-center relative z-10">
        <AnimatePresence mode="wait">
          {!isSubmitted ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-[28px] border border-[#d8cfbf] bg-[#fffdf8] p-8 sm:p-12"
            >
              <p className="text-[#756d5f] text-[11px] font-semibold tracking-[0.16em] uppercase mb-5">Early Access</p>
              <h2 className="text-[1.95rem] md:text-[2.9rem] font-semibold text-[#161512] mb-5 leading-[1.18] tracking-[-0.03em]">
                The best time to automate your support was yesterday.
                <br />
                <span className="text-[#5f584d]">The second best time is now.</span>
              </h2>
              <p className="text-[#5f584d] text-[16px] mb-10 max-w-2xl mx-auto leading-[1.8]">
                Join businesses already on the Velora waitlist.
                Early access members get 3 months of Growth plan — free.
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-xl mx-auto mb-6">
                <input
                  type="email"
                  required
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-6 py-4 rounded-full bg-[#f8f3ea] border border-[#d8cfbf] text-[#161512] placeholder:text-[#7f7768] focus:outline-none focus:border-[#161512] transition-all text-base"
                />
                <button
                  disabled={isLoading}
                  className="w-full sm:w-auto px-9 py-4 rounded-full border border-[#161512] bg-[#161512] text-[#f6f1e8] font-semibold hover:bg-[#2a261f] transition-all text-base whitespace-nowrap disabled:opacity-60"
                >
                  {isLoading ? 'Joining...' : 'Get Early Access'}
                </button>
              </form>
              {error && <p className="text-[#b24134] text-sm mt-2">{error}</p>}
              <p className="text-[#756d5f] text-sm font-medium">
                No spam, ever. Unsubscribe anytime.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative overflow-hidden py-12 px-8 rounded-3xl bg-[#fffdf8] border border-[#d8cfbf]"
            >
              {[0, 1, 2, 3, 4].map((idx) => (
                <motion.span
                  key={idx}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: [0, 1, 0], y: [8, -12, -22] }}
                  transition={{ duration: 1.6, delay: idx * 0.15, repeat: Infinity, repeatDelay: 1.2 }}
                  className="absolute text-[#756d5f] text-sm"
                  style={{ left: `${14 + (idx * 17)}%`, top: `${18 + ((idx % 2) * 8)}%` }}
                >
                  <VeloraLogoIcon size={10} />
                </motion.span>
              ))}

              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', damping: 10, stiffness: 100 }}
                className="w-20 h-20 bg-[#161512] rounded-full flex items-center justify-center mx-auto mb-6 text-[#f6f1e8]"
              >
                <VeloraLogoIcon size={34} />
              </motion.div>
              <h3 className="text-3xl font-semibold text-[#161512] mb-4 tracking-[-0.02em]">You're on the list!</h3>
              <p className="text-[#5f584d] text-lg max-w-sm mx-auto leading-[1.7]">
                We'll be in touch soon with your early access invite and free trial details.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};

export default WaitlistCTA;
