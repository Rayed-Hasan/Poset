import React from 'react';
import { Link } from 'react-router-dom';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

const PrivacyPolicy = () => (
  <div className="min-h-screen bg-[#f6f1e8] px-6 py-16 text-[#161512]">
    <div className="relative max-w-3xl mx-auto rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 sm:p-12 shadow-[0_20px_50px_-36px_rgba(22,21,18,0.3)]">
      <div className="pointer-events-none absolute -right-12 -top-12 opacity-[0.08] text-[#161512]">
        <VeloraLogoIcon size={180} />
      </div>

      <p className="text-[11px] tracking-[0.16em] uppercase text-[#756d5f] font-semibold">Legal</p>
      <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.02em] mt-4 mb-6">Privacy Policy</h1>
      <p className="text-[#5f584d] leading-[1.8] mb-6">
        This is a temporary policy page for Velora while final legal copy is being reviewed.
        Data is encrypted in transit and at rest, and customer conversations are not used to train shared foundation models.
      </p>
      <p className="text-[#5f584d] leading-[1.8] mb-10">
        If you have legal or compliance questions, please contact support through the in-app help channel.
      </p>
      <Link to="/" className="inline-flex items-center rounded-full bg-[#161512] px-6 py-3 text-[#f6f1e8] text-sm font-semibold hover:bg-[#2a261f] transition-colors">
        Back to Velora →
      </Link>
    </div>
  </div>
);

export default PrivacyPolicy;
