import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const featureBlocks = [
  {
    title: 'AI Support Agent',
    subtitle: 'Resolve up to 70% of tickets without touching them.',
    body: 'Your AI handles incoming questions 24/7 and escalates uncertain cases with full context for human handoff.',
    included: [
      'Intent detection and classification',
      'Smart escalation with context handoff',
      '90+ language support with auto-detection',
      'Configurable confidence thresholds',
      'Custom AI persona controls',
    ],
  },
  {
    title: 'WhatsApp Automation',
    subtitle: 'Your best salesperson, available at 3 AM.',
    body: 'Capture leads, qualify them, and run follow-ups automatically while keeping CRM data updated.',
    included: [
      'Direct Meta Cloud API integration',
      'Lead capture via click-to-chat',
      'AI lead qualification flows',
      'Automated follow-up sequences',
      'Multi-number support on Growth and Scale',
    ],
  },
  {
    title: 'Instagram DM Automation',
    subtitle: 'Never miss an Instagram DM again.',
    body: 'Run DM automation with the same AI persona used across WhatsApp and web chat.',
    included: [
      'Instagram Business integration via Meta API',
      'Automated DM replies with persona control',
      'Lead capture and qualification from DMs',
      'Human escalation with context',
      'Unified history across channels',
    ],
  },
  {
    title: 'Knowledge Base',
    subtitle: 'Train it once. It remembers everything.',
    body: 'Upload docs and URLs. Velora indexes content into vector memory and uses it for grounded responses.',
    included: [
      'PDF, doc, and text upload',
      'URL scraping and indexing',
      'Automatic re-indexing on updates',
      'Response source references for review',
      'Unlimited documents on Growth and Scale',
    ],
  },
  {
    title: 'Sales Automation Engine',
    subtitle: 'Build workflows and focus on closing.',
    body: 'Create trigger-condition-action automations without writing code.',
    included: [
      'Visual workflow builder',
      'Triggers: score changes, stage updates, new messages',
      'Actions: Slack, email, webhook',
      'AND/OR condition logic',
      'Execution logs with success rates',
    ],
  },
  {
    title: 'Analytics Dashboard',
    subtitle: 'Know exactly what is working.',
    body: 'Track support quality, AI deflection, and lead outcomes in one place.',
    included: [
      'Real-time conversation monitoring',
      'Deflection and resolution analytics',
      'CSAT and response time reporting',
      'Lead qualification metrics',
      'CSV export and weekly summaries',
    ],
  },
  {
    title: 'Web Chat Widget',
    subtitle: 'Add AI to any website in 5 minutes.',
    body: 'Drop one script tag and route website conversations into the same AI brain as WhatsApp and Instagram.',
    included: [
      'Lightweight embeddable widget',
      'Works across CMS and web apps',
      'Shared persona and knowledge base',
      'Built-in lead capture',
      'Dashboard conversation history',
    ],
  },
  {
    title: 'Multi-Team Management',
    subtitle: 'Built for teams that scale.',
    body: 'Control access, assign work, and track performance across teams and client workspaces.',
    included: [
      'Owner, admin, and agent role hierarchy',
      'Conversation assignment and routing',
      'Agent performance metrics',
      'Multi-workspace support for agencies',
      'Org-level data isolation',
    ],
  },
];

const FeaturesPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>Velora Features — WhatsApp Bot, Instagram DM Automation, AI Support & More</title>
        <meta
          name="description"
          content="Everything Velora does: AI customer support, WhatsApp and Instagram automation, sales workflows, analytics, and web chat widget. Works for any business, any size."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-7xl">
          <section className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Features</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">One platform. Everything you need.</h1>
            <p className="mx-auto mt-5 max-w-3xl text-[16px] leading-[1.8] text-[#5f584d]">
              No add-ons. No per-feature pricing. Every capability is ready from day one.
            </p>
          </section>

          <section className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {featureBlocks.map((feature) => (
              <article key={feature.title} className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-7">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#756d5f]">{feature.title}</p>
                <h2 className="mt-3 text-[1.4rem] font-semibold tracking-[-0.01em] text-[#161512]">{feature.subtitle}</h2>
                <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">{feature.body}</p>
                <ul className="mt-5 space-y-2 text-[14px] leading-[1.7] text-[#5f584d]">
                  {feature.included.map((item) => (
                    <li key={item} className="rounded-xl border border-[#e5dccd] bg-[#f9f5ee] px-3 py-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </section>

          <section className="mt-12 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 text-center md:p-10">
            <h2 className="text-[1.8rem] font-semibold tracking-[-0.02em] md:text-[2.2rem]">Ready to see it in action?</h2>
            <p className="mx-auto mt-4 max-w-3xl text-[15px] leading-[1.8] text-[#5f584d]">
              Starter plan includes a 7-day free trial with no credit card required. Growth and Scale start after checkout.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-4 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="rounded-full border border-[#161512] bg-[#161512] px-7 py-3 text-[14px] font-semibold text-[#f6f1e8] transition hover:bg-[#2a261f]"
              >
                Start free on Starter →
              </button>
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="rounded-full border border-[#cbc1b1] bg-[#fffdf8] px-7 py-3 text-[14px] font-semibold text-[#161512] transition hover:border-[#a99d8b]"
              >
                View pricing
              </button>
            </div>
          </section>
        </div>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </>
  );
};

export default FeaturesPage;
