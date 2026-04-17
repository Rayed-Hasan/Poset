import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const liveNow = [
  'AI Support Agent (WhatsApp, Instagram, and Web Chat)',
  'Instagram DM bot with lead routing',
  'WhatsApp Business API native Meta integration',
  'Knowledge Base ingestion (PDF, URL, and plain text)',
  'Sales Automation Engine with Slack, email, and webhook actions',
  'Visual workflow builder (trigger → condition → action)',
  'Analytics dashboard (real-time and historical)',
  'CRM and lead scoring',
  'Multi-team roles and permissions',
  'Starter 7-day free trial with no credit card',
  'Razorpay billing (monthly and annual)',
];

const buildingNow = [
  'Automated post-conversation CSAT surveys',
  'Custom AI persona configuration UI',
  'Agent performance metrics dashboard',
  'Extended automation trigger coverage',
  'Conversation export and reporting API',
];

const nextUp = [
  'Email channel support and shared inbox routing',
  'Revenue attribution for conversation-driven sales',
  'Razorpay payment links in WhatsApp conversations',
  'No-code webhook builder UI',
  'White-label dashboard for Scale plan',
  'Shopify integration for order sync',
];

const radar = [
  'Agent mobile app (iOS and Android)',
  'Voice support with transcription and AI replies',
  'Real-time sentiment alerts',
  'Unified inbox across all channels',
  'Regional language AI persona presets',
  'Threads integration',
];

function RoadmapList({ title, status, items }) {
  return (
    <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#756d5f]">{status}</p>
      <h2 className="mt-3 text-[1.4rem] font-semibold tracking-[-0.01em] text-[#161512]">{title}</h2>
      <ul className="mt-5 space-y-2 text-[15px] leading-[1.75] text-[#5f584d]">
        {items.map((item) => (
          <li key={item} className="rounded-xl border border-[#e5dccd] bg-[#f9f5ee] px-4 py-3">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

const RoadmapPage = () => {
  return (
    <>
      <Helmet>
        <title>Velora Roadmap — What We're Building Next</title>
        <meta
          name="description"
          content="See what's live, in progress, and coming next on Velora. Public product roadmap for AI support and multi-channel automation."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Product Roadmap</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">Here is what we are building and when.</h1>
            <p className="mt-5 text-[16px] leading-[1.8] text-[#5f584d]">
              We build in public. Dates can shift, but priorities are transparent and tied to customer impact.
            </p>
          </section>

          <div className="mt-8 space-y-6">
            <RoadmapList title="Live now" status="🟢 Live" items={liveNow} />
            <RoadmapList title="Building now" status="🔵 In progress" items={buildingNow} />
            <RoadmapList title="Next up (Q3 2026)" status="🟡 Planned" items={nextUp} />
            <RoadmapList title="On our radar (Q4 2026)" status="⚪ Considering" items={radar} />
          </div>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 text-center md:p-10">
            <h2 className="text-[1.6rem] font-semibold tracking-[-0.02em] text-[#161512]">Have a feature request?</h2>
            <p className="mx-auto mt-4 max-w-3xl text-[15px] leading-[1.8] text-[#5f584d]">
              We read every request. Reach out at <a href="mailto:velora4services@gmail.com" className="font-semibold text-[#161512] hover:underline">velora4services@gmail.com</a>.
            </p>
          </section>
        </div>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </>
  );
};

export default RoadmapPage;
