import React from 'react';
import { MessageCircle, Globe, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-main border-t border-border py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 lg:gap-8 mb-20">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-6">
              <div className="w-[24px] h-[24px] rounded-[8px] bg-text-primary flex items-center justify-center">
                <span className="text-[11px] font-bold text-main">V</span>
              </div>
              <span className="text-[18px] font-semibold text-text-primary tracking-tight">Velora</span>
            </Link>
            <p className="text-text-secondary text-[15px] leading-[1.8] max-w-sm">
              AI-powered support for the businesses that keep the world running.
            </p>
            <div className="flex items-center gap-5 mt-8">
              <a href="#" className="text-text-muted hover:text-text-primary transition-colors">
                <Share2 size={20} />
              </a>
              <a href="#" className="text-text-muted hover:text-text-primary transition-colors">
                <Globe size={20} />
              </a>
              <a href="#" className="text-text-muted hover:text-text-primary transition-colors">
                <MessageCircle size={20} />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="text-text-primary text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Product</h4>
            <ul className="space-y-4">
              <li><a href="#features" className="text-text-secondary hover:text-text-primary transition-colors">Features</a></li>
              <li><a href="#pricing" className="text-text-secondary hover:text-text-primary transition-colors">Pricing</a></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Roadmap</a></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Changelog</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-text-primary text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Company</h4>
            <ul className="space-y-4">
              <li><a href="#about" className="text-text-secondary hover:text-text-primary transition-colors">About</a></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Blog</a></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Careers</a></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Contact</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-text-primary text-[12px] font-semibold tracking-[0.08em] uppercase mb-6">Legal</h4>
            <ul className="space-y-4">
              <li><Link to="/legal/privacy" className="text-text-secondary hover:text-text-primary transition-colors">Privacy Policy</Link></li>
              <li><Link to="/legal/terms" className="text-text-secondary hover:text-text-primary transition-colors">Terms of Service</Link></li>
              <li><a href="#" className="text-text-secondary hover:text-text-primary transition-colors">Cookie Policy</a></li>
            </ul>
          </div>
        </div>

        <hr className="border-border mb-8" />

        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-text-muted text-[13px]">
            © {currentYear} Velora Technologies. All rights reserved.
          </p>
          <div className="flex items-center gap-2 text-text-muted text-[13px]">
            <span>Made in India</span>
            <span role="img" aria-label="India">🇮🇳</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
