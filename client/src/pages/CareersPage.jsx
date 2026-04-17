import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const values = [
  'You move before you are told to',
  'You write clearly in code, docs, and communication',
  'You care about outcomes, not just output',
  'You are comfortable operating in ambiguity',
  'You build products for real business problems',
];

const CareersPage = () => {
  return (
    <>
      <Helmet>
        <title>Careers at Velora — Join the Team Automating Conversations at Scale</title>
        <meta
          name="description"
          content="Velora is building AI-powered automation for WhatsApp, Instagram, and web conversations. Small team. Real impact. See open roles."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Careers</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">
              Build the conversation layer for the world's businesses.
            </h1>
            <p className="mt-5 text-[16px] leading-[1.8] text-[#5f584d]">
              We are a tiny team solving a massive problem. If that excites you, you will fit right in.
            </p>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <h2 className="text-[1.45rem] font-semibold tracking-[-0.01em] text-[#161512]">What we are building</h2>
            <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">
              Velora helps businesses of every size run world-class support and sales automation across WhatsApp,
              Instagram, and web chat without a large engineering or ops team.
            </p>
            <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">
              We are early-stage, remote-first, and shipping fast. Most work goes live to real customers within days.
            </p>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <h2 className="text-[1.45rem] font-semibold tracking-[-0.01em] text-[#161512]">What we value</h2>
            <ul className="mt-5 space-y-2 text-[15px] leading-[1.75] text-[#5f584d]">
              {values.map((value) => (
                <li key={value} className="rounded-xl border border-[#e5dccd] bg-[#f9f5ee] px-4 py-3">
                  {value}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <h2 className="text-[1.45rem] font-semibold tracking-[-0.01em] text-[#161512]">Open roles</h2>
            <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">
              We do not have open roles listed right now, but we always want to hear from exceptional builders.
            </p>
            <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">
              Reach out at <a href="mailto:velora4services@gmail.com" className="font-semibold text-[#161512] hover:underline">velora4services@gmail.com</a> and tell us what you would build first.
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

export default CareersPage;
