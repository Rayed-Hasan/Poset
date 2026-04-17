import React from 'react';
import { MessageCircle, Globe, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VeloraLogo } from '../VeloraLogo';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#f1eadf] border-t border-[#d9d0c2] py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 lg:gap-8 mb-20">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-6 hover:opacity-80 transition">
              <VeloraLogo
                showText={true}
                className="text-[#161512]"
                textClassName="text-[#161512]"
              />
            </Link>
            <p className="text-[#5f584d] text-[15px] leading-[1.8] max-w-sm">
              Built for the businesses that keep the world running.
            </p>
            <div className="flex items-center gap-5 mt-8">
              <Link to="/blog" aria-label="Velora blog" className="text-[#756d5f] hover:text-[#161512] transition-colors">
                <Share2 size={20} />
              </Link>
              <Link to="/roadmap" aria-label="Velora roadmap" className="text-[#756d5f] hover:text-[#161512] transition-colors">
                <Globe size={20} />
              </Link>
              <a href="mailto:velora4services@gmail.com" aria-label="Email Velora" className="text-[#756d5f] hover:text-[#161512] transition-colors">
                <MessageCircle size={20} />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="text-[#161512] text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Product</h4>
            <ul className="space-y-4">
              <li><Link to="/features" className="text-[#5f584d] hover:text-[#161512] transition-colors">Features</Link></li>
              <li><Link to="/pricing" className="text-[#5f584d] hover:text-[#161512] transition-colors">Pricing</Link></li>
              <li><Link to="/roadmap" className="text-[#5f584d] hover:text-[#161512] transition-colors">Roadmap</Link></li>
              <li><Link to="/faq" className="text-[#5f584d] hover:text-[#161512] transition-colors">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[#161512] text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Company</h4>
            <ul className="space-y-4">
              <li><Link to="/about" className="text-[#5f584d] hover:text-[#161512] transition-colors">About</Link></li>
              <li><Link to="/blog" className="text-[#5f584d] hover:text-[#161512] transition-colors">Blog</Link></li>
              <li><Link to="/careers" className="text-[#5f584d] hover:text-[#161512] transition-colors">Careers</Link></li>
              <li><a href="mailto:velora4services@gmail.com" className="text-[#5f584d] hover:text-[#161512] transition-colors">Contact</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[#161512] text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Legal</h4>
            <ul className="space-y-4">
              <li><Link to="/legal/privacy" className="text-[#5f584d] hover:text-[#161512] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/legal/terms" className="text-[#5f584d] hover:text-[#161512] transition-colors">Terms of Service</Link></li>
              <li><Link to="/legal/cookie-policy" className="text-[#5f584d] hover:text-[#161512] transition-colors">Cookie Policy</Link></li>
            </ul>
          </div>
        </div>

        <hr className="border-[#d9d0c2] mb-8" />

        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-[#756d5f] text-[13px]">
            © {currentYear} Velora Technologies. All rights reserved.
          </p>
          <div className="flex items-center gap-2 text-[#756d5f] text-[13px]">
            <span>Built in India. Founded in Hyderabad. Serving businesses globally.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
