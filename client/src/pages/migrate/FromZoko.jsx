import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, MessageCircle, Globe, Brain } from 'lucide-react';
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
  { feature: 'AI Knowledge Base', velora: '✓ GPT-powered, reads your docs', competitor: '✗ No AI — broadcast tool only' },
  { feature: 'Instagram DM automation', velora: '✓ Native support', competitor: '✗ Not available' },
  { feature: 'Web chat widget', velora: '✓ Included on all plans', competitor: '✗ WhatsApp only' },
  { feature: 'Entry price', velora: '₹1,299/mo (INR billing)', competitor: '~₹6,640/mo ($80 USD)' },
  { feature: 'Monthly AI report', velora: '✓ Growth + Scale plans', competitor: '✗ No reporting' },
  { feature: 'Lead scoring', velora: '✓ Automatic 0–100', competitor: '✗ Manual only' },
  { feature: 'Local support & billing', velora: '✓ INR, Razorpay, Indian support', competitor: '✗ USD only, international support' },
  { feature: 'Setup time', velora: '5 minutes', competitor: 'Hours' },
];

const migrationSteps = [
  { step: '1', title: 'Export your Zoko data', desc: 'Download your contact list and message templates from Zoko.' },
  { step: '2', title: 'Sign up for Velora', desc: 'Create your workspace. Upload your knowledge base documents.' },
  { step: '3', title: 'Connect WhatsApp', desc: 'Use your existing Meta API credentials — they transfer directly.' },
  { step: '4', title: 'Import contacts', desc: 'Upload your customer CSV. Velora creates lead records automatically.' },
  { step: '5', title: 'Go live', desc: 'Your AI reads your business docs and starts answering in real time.' },
];

export default function FromZoko() {
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>Switch from Zoko to Velora — AI WhatsApp, Instagram & Web Chat from ₹1,299/mo</title>
        <meta
          name="description"
          content="Migrate from Zoko to Velora. Get AI-powered responses, Instagram DMs, web chat, and INR billing — all at a fraction of Zoko's price."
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
              Migrate from Zoko
            </p>
            <h1 className="mb-5 text-[2rem] font-semibold tracking-[-0.02em] text-[#161512] md:text-[2.8rem]">
              Zoko sends broadcasts.<br />Velora has actual conversations.
            </h1>
            <p className="mx-auto mb-8 max-w-2xl text-[16px] leading-[1.8] text-[#5f584d]">
              Zoko is a great broadcast tool — but it doesn't have AI. Velora reads your entire knowledge base and
              answers customers on WhatsApp, Instagram, and your website. Billed in INR. Supported from India.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <button
                onClick={() => navigate('/signup?source=zoko_migration')}
                className="rounded-xl border border-[#161512] bg-[#161512] px-8 py-3.5 text-[14px] font-semibold text-[#f6f1e8] hover:bg-[#2a261f] transition-all"
              >
                Migrate to Velora — start free trial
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
              { icon: MessageCircle, title: 'WhatsApp', desc: 'Same Meta API. Connect your existing number in minutes.' },
              { icon: InstagramIcon, title: 'Instagram DMs', desc: 'Automate Instagram — something Zoko doesn\'t offer.' },
              { icon: Globe, title: 'Web Chat', desc: 'Free embeddable widget for your website. 2-minute setup.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] p-6">
                <Icon size={24} className="text-[#161512] mb-3" />
                <h3 className="text-[16px] font-semibold text-[#161512] mb-2">{title}</h3>
                <p className="text-[13px] text-[#5f584d] leading-[1.7]">{desc}</p>
              </div>
            ))}
          </div>

          {/* Comparison */}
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
                    <th className="px-8 py-4 font-semibold">Zoko</th>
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
              5-step migration from Zoko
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
              onClick={() => navigate('/signup?source=zoko_migration')}
              className="rounded-xl border border-[#161512] bg-[#161512] px-10 py-4 text-[15px] font-semibold text-[#f6f1e8] hover:bg-[#2a261f] transition-all"
            >
              Start your free trial — 7 days, no credit card
            </button>
            <p className="mt-4 text-[13px] text-[#756d5f]">
              INR billing. Razorpay checkout. Indian support team.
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
