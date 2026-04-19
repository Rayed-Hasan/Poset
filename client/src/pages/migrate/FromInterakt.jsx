import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import { Check, ArrowRight, MessageCircle, Globe, Brain, BarChart3 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Nav from '../../components/landing/Nav';

const Footer = lazy(() => import('../../components/landing/Footer'));

function InstagramIcon({ size = 24, className }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

const comparisons = [
  { feature: 'AI Knowledge Base', velora: '✓ Reads your docs, PDFs, FAQs', competitor: '✗ Rule-based decision trees only' },
  { feature: 'Instagram DM automation', velora: '✓ Native support', competitor: '✗ Not available' },
  { feature: 'Web chat widget', velora: '✓ Included on all plans', competitor: '✗ WhatsApp only' },
  { feature: 'Entry price', velora: '₹1,299/mo (Starter)', competitor: '₹3,800/mo (Growth)' },
  { feature: 'Monthly AI report', velora: '✓ Growth + Scale plans', competitor: '✗ No AI reporting' },
  { feature: 'Lead scoring', velora: '✓ 0–100 automatic scoring', competitor: '✗ Manual tags only' },
  { feature: 'Setup time', velora: '5 minutes', competitor: 'Hours (flow builder required)' },
  { feature: 'CRM sync', velora: '✓ Growth + Scale', competitor: 'Add-on required' },
];

const migrationSteps = [
  { step: '1', title: 'Export your Interakt templates', desc: 'Download your WhatsApp message templates from Interakt\'s dashboard.' },
  { step: '2', title: 'Sign up for Velora', desc: 'Create your workspace and upload your knowledge base documents.' },
  { step: '3', title: 'Connect WhatsApp', desc: 'Link the same WhatsApp Business number. Your Meta credentials transfer directly.' },
  { step: '4', title: 'Import templates (optional)', desc: 'Drop your exported templates into Velora. We auto-map them.' },
  { step: '5', title: 'Go live', desc: 'Your AI agent starts handling conversations immediately with your knowledge base.' },
];

export default function FromInterakt() {
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>Switch from Interakt to Velora — AI-Powered WhatsApp, Instagram & Web Chat</title>
        <meta
          name="description"
          content="Migrate from Interakt to Velora in 15 minutes. Get AI knowledge base, Instagram DMs, web chat widget, and monthly reports — all from ₹1,299/month."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] pb-20 pt-32">
        <div className="mx-auto max-w-5xl px-6">
          {/* Hero */}
          <div className="mb-16 text-center">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">
              Migrate from Interakt
            </p>
            <h1 className="mb-5 text-[2rem] font-semibold tracking-[-0.02em] text-[#161512] md:text-[2.8rem]">
              Interakt builds decision trees.<br />Velora reads your business.
            </h1>
            <p className="mx-auto mb-8 max-w-2xl text-[16px] leading-[1.8] text-[#5f584d]">
              Interakt requires you to manually map flows. Velora's AI reads your FAQ docs, product pages, and support guides —
              then answers questions customers actually ask. Plus: Instagram and web chat included.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <button
                onClick={() => navigate('/signup?source=interakt_migration')}
                className="rounded-xl border border-[#161512] bg-[#161512] px-8 py-3.5 text-[14px] font-semibold text-[#f6f1e8] hover:bg-[#2a261f] transition-all"
              >
                Migrate in 15 minutes — start free trial
                <ArrowRight size={16} className="inline ml-2" />
              </button>
              <button
                onClick={() => navigate('/pricing')}
                className="rounded-xl border border-[#cbc1b1] bg-[#fffdf8] px-8 py-3.5 text-[14px] font-semibold text-[#161512] hover:border-[#a99d8b] transition-all"
              >
                Compare plans
              </button>
            </div>
          </div>

          {/* Multi-channel advantage */}
          <div className="mb-16 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: MessageCircle, title: 'WhatsApp', desc: 'Same Meta API you already use. Just connect your number.' },
              { icon: InstagramIcon, title: 'Instagram DMs', desc: 'Native Instagram automation — not available on Interakt.' },
              { icon: Globe, title: 'Web Chat Widget', desc: 'Embed on your website in 2 minutes. No code needed.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] p-6">
                <Icon size={24} className="text-[#161512] mb-3" />
                <h3 className="text-[16px] font-semibold text-[#161512] mb-2">{title}</h3>
                <p className="text-[13px] text-[#5f584d] leading-[1.7]">{desc}</p>
              </div>
            ))}
          </div>

          {/* Comparison table */}
          <section className="mb-16 overflow-hidden rounded-3xl border border-[#d8cfbf] bg-[#fffdf8]">
            <div className="border-b border-[#e3dacb] px-8 py-6">
              <h2 className="text-[1.25rem] font-semibold tracking-[-0.01em] text-[#161512]">
                Head-to-head comparison
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-[#e7dfd1] bg-[#f8f3ea] text-[12px] uppercase tracking-[0.08em] text-[#756d5f]">
                    <th className="px-8 py-4 font-semibold">Feature</th>
                    <th className="px-8 py-4 font-semibold">Velora</th>
                    <th className="px-8 py-4 font-semibold">Interakt</th>
                  </tr>
                </thead>
                <tbody className="text-[14px] text-[#2f2a22]">
                  {comparisons.map((row, i) => (
                    <tr key={i} className={i < comparisons.length - 1 ? 'border-b border-[#f0e8db]' : ''}>
                      <td className="px-8 py-4 font-medium">{row.feature}</td>
                      <td className="px-8 py-4">{row.velora}</td>
                      <td className="px-8 py-4 text-[#8c8375]">{row.competitor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Migration steps */}
          <section className="mb-16">
            <h2 className="mb-8 text-center text-[1.7rem] font-semibold tracking-[-0.02em] text-[#161512]">
              5-step migration from Interakt
            </h2>
            <div className="space-y-4">
              {migrationSteps.map(({ step, title, desc }) => (
                <div key={step} className="flex items-start gap-5 rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] p-6">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#161512] bg-[#161512] text-[14px] font-bold text-[#f6f1e8]">
                    {step}
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#161512] mb-1">{title}</h3>
                    <p className="text-[13px] text-[#5f584d] leading-[1.7]">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* CTA */}
          <div className="text-center">
            <button
              onClick={() => navigate('/signup?source=interakt_migration')}
              className="rounded-xl border border-[#161512] bg-[#161512] px-10 py-4 text-[15px] font-semibold text-[#f6f1e8] hover:bg-[#2a261f] transition-all"
            >
              Start your free trial — 7 days, no credit card
            </button>
            <p className="mt-4 text-[13px] text-[#756d5f]">
              Your WhatsApp number, Meta credentials, and templates transfer in minutes.
            </p>
          </div>
        </div>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </>
  );
}
