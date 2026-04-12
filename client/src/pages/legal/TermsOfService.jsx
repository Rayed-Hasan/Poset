import React from 'react';
import { Link } from 'react-router-dom';

const TermsOfService = () => (
  <div className="min-h-screen bg-shell px-6 py-16 text-text-primary">
    <div className="max-w-3xl mx-auto rounded-3xl border border-white/85 bg-white/75 backdrop-blur-xl p-8 sm:p-12 shadow-[0_20px_50px_-36px_rgba(10,10,10,0.5)]">
      <p className="text-[11px] tracking-[0.16em] uppercase text-text-muted font-semibold">Legal</p>
      <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.02em] mt-4 mb-6">Terms of Service</h1>
      <p className="text-text-secondary leading-[1.8] mb-6">
        This is a temporary terms page for Velora while final legal terms are being finalized.
        Usage of the service is subject to fair use limits, account security responsibilities, and applicable local law.
      </p>
      <p className="text-text-secondary leading-[1.8] mb-10">
        Full production terms will be published before public launch and linked from pricing and signup flows.
      </p>
      <Link to="/" className="inline-flex items-center rounded-full bg-text-primary px-6 py-3 text-main text-sm font-semibold hover:opacity-90 transition-opacity">
        Back to Velora →
      </Link>
    </div>
  </div>
);

export default TermsOfService;
