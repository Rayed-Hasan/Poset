import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const principles = [
  {
    title: 'Every business deserves enterprise-grade tools.',
    body: 'The difference between a 1-person business and a 1,000-person business should not be the quality of customer experience. Automation should be accessible at every stage of growth.',
  },
  {
    title: 'The conversation is the channel.',
    body: 'Customers already message on WhatsApp, Instagram, and website chat. Velora is built around real channel behavior, not legacy ticket queues.',
  },
  {
    title: 'Transparency over trickery.',
    body: 'You control your AI persona name, tone, and disclosure style. Velora gives you controls, not forced scripts.',
  },
  {
    title: 'Pricing that grows with you.',
    body: 'Start on Starter and expand into Growth or Scale when volume increases. No hidden add-ons and no per-seat traps.',
  },
  {
    title: 'Build in public.',
    body: 'Roadmap direction, shipped updates, and product priorities are visible so customers always know what is changing and why.',
  },
];

const liveFeatures = [
  'AI Support Agent — resolves up to 70% of conversations without human input',
  'WhatsApp Business API — native integration with Meta Cloud',
  'Instagram DM Bot — automated replies and smart escalation',
  'Knowledge Base — PDF, URL, and document ingestion with vector search',
  'Sales Automation Engine — trigger, condition, and action workflows',
  'CRM and Lead Scoring — qualification flows and contact management',
  'Web Chat Widget — embeddable in any website in minutes',
  'Analytics Dashboard — real-time and historical visibility',
  'Multi-team Roles — owner, admin, and agent access controls',
  'Razorpay Billing — monthly and annual secure payments',
];

const AboutPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>About Velora — AI-Powered Conversations for Businesses of Every Size</title>
        <meta
          name="description"
          content="Velora is an AI customer support and sales automation platform for WhatsApp, Instagram, and web. Built to scale from solo founders to enterprise teams. Learn our story."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(22,21,18,0.11) 1px, transparent 1px), linear-gradient(90deg, rgba(22,21,18,0.11) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Our Story</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">
              Built by builders, for anyone with customers.
            </h1>
            <div className="mt-8 space-y-5 text-[16px] leading-[1.8] text-[#5f584d]">
              <p>
                Velora started from a specific frustration. The best support and automation tools were designed for teams with dedicated ops staff, large budgets, and months to configure everything.
              </p>
              <p>
                Meanwhile, founders and growing teams were replying to WhatsApp messages, Instagram DMs, and website chats manually across disconnected tools.
              </p>
              <p>
                We built Velora to close that gap for everyone: solo operators, scaling teams, and enterprise groups that need a white-label AI conversation layer.
              </p>
              <p className="font-semibold text-[#161512]">
                WhatsApp built in. Instagram built in. Web widget built in. Setup in minutes.
              </p>
            </div>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">What We Believe</p>
            <h2 className="mt-4 text-[1.8rem] font-semibold tracking-[-0.02em] md:text-[2.3rem]">Our principles.</h2>
            <div className="mt-8 space-y-6">
              {principles.map((item) => (
                <div key={item.title} className="rounded-2xl border border-[#e5dccd] bg-[#f9f5ee] p-5">
                  <h3 className="text-[1.05rem] font-semibold text-[#161512]">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.75] text-[#5f584d]">{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">What We Have Built</p>
            <h2 className="mt-4 text-[1.8rem] font-semibold tracking-[-0.02em] md:text-[2.3rem]">What is live in Velora today.</h2>
            <ul className="mt-8 grid grid-cols-1 gap-3 text-[15px] leading-[1.75] text-[#5f584d] md:grid-cols-2">
              {liveFeatures.map((feature) => (
                <li key={feature} className="rounded-xl border border-[#e5dccd] bg-[#f9f5ee] px-4 py-3">
                  {feature}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 text-center md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Where We Are</p>
            <h2 className="mt-4 text-[1.8rem] font-semibold tracking-[-0.02em] md:text-[2.3rem]">Early. Intentional. Moving fast.</h2>
            <p className="mx-auto mt-5 max-w-3xl text-[16px] leading-[1.8] text-[#5f584d]">
              We are onboarding businesses carefully and building with direct customer feedback. Teams that join early get founder access, faster turnaround, and launch-era pricing.
            </p>
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="mt-8 rounded-full border border-[#161512] bg-[#161512] px-7 py-3 text-[14px] font-semibold text-[#f6f1e8] transition hover:bg-[#2a261f]"
            >
              Start free on Starter — 7-day trial →
            </button>
            <p className="mt-6 text-[13px] text-[#756d5f]">Velora Technologies · Built in India, designed for global teams.</p>
          </section>
        </div>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </>
  );
};

export default AboutPage;
