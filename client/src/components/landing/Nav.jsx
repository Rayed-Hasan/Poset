import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VeloraLogo } from '../VeloraLogo';

const Nav = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Features', to: '/features' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'Roadmap', to: '/roadmap' },
    { label: 'Pricing', to: '/pricing' },
    { label: 'FAQ', to: '/faq' },
  ];

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'py-3 bg-[#f6f1e8]/95 backdrop-blur-xl border-b border-[#d9d0c2]'
          : 'py-5 bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group hover:opacity-90 transition">
          <VeloraLogo
            showText={true}
            className="text-[#161512]"
            textClassName="text-[#161512]"
          />
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="text-[13px] font-semibold tracking-[0.02em] text-[#5d564b] hover:text-[#161512] transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-4">
          <Link
            to="/login"
            className="text-[13px] font-semibold text-[#5d564b] hover:text-[#161512] transition-colors px-4 py-2"
          >
            Sign In
          </Link>
          <Link
            to="/signup"
            className="text-[13px] font-semibold rounded-full border border-[#161512] bg-[#161512] text-[#f6f1e8] px-5 py-2.5 transition-all hover:bg-[#2a261f]"
          >
            Get Started
          </Link>
        </div>

        <button
          className="md:hidden text-[#5d564b] hover:text-[#161512]"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-[#f6f1e8]/95 backdrop-blur-xl border-b border-[#d9d0c2] overflow-hidden"
          >
            <div className="px-6 py-8 flex flex-col gap-6">
              {navLinks.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="text-base font-semibold text-[#5d564b] hover:text-[#161512] transition"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <hr className="border-[#d9d0c2]" />
              <Link to="/login" className="text-base font-semibold text-[#5d564b] hover:text-[#161512] transition" onClick={() => setIsMobileMenuOpen(false)}>
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setIsMobileMenuOpen(false)}
                className="rounded-full border border-[#161512] bg-[#161512] text-[#f6f1e8] px-6 py-3 text-center font-semibold"
              >
                Get Started
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Nav;
