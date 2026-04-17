import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const topics = [
  'How to set up WhatsApp Business API (step-by-step, 2026)',
  'Instagram DM automation: what businesses need to know',
  'The real cost of unanswered support messages',
  'Intercom vs Freshdesk vs Velora: an honest comparison',
  'How to train an AI agent on your product without a tech team',
  '5 WhatsApp templates that actually convert leads',
  'What AI deflection rate means and why you should track it',
  'How to automate lead handoff with Slack and webhooks',
];

const categories = [
  'WhatsApp and Instagram Automation',
  'AI Support',
  'Sales and Lead Automation',
  'Business Operations',
  'Product Updates',
  'Comparisons and Guides',
];

const BlogPage = () => {
  return (
    <>
      <Helmet>
        <title>Velora Blog — AI Support, WhatsApp & Instagram Automation for Growing Businesses</title>
        <meta
          name="description"
          content="Practical guides on AI customer support, WhatsApp and Instagram automation, and scaling your business operations. Written by the Velora team."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-5xl">
          <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">Blog</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">The Velora Blog</h1>
            <p className="mt-5 text-[16px] leading-[1.8] text-[#5f584d]">
              Practical guides for businesses navigating AI, customer support, and multi-channel automation.
            </p>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <h2 className="text-[1.5rem] font-semibold tracking-[-0.01em] text-[#161512]">We are writing. Come back soon.</h2>
            <p className="mt-3 text-[15px] leading-[1.8] text-[#5f584d]">These are the first topics going live on the blog:</p>
            <ul className="mt-6 space-y-2 text-[15px] leading-[1.75] text-[#5f584d]">
              {topics.map((topic) => (
                <li key={topic} className="rounded-xl border border-[#e5dccd] bg-[#f9f5ee] px-4 py-3">
                  {topic}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <h2 className="text-[1.3rem] font-semibold tracking-[-0.01em] text-[#161512]">Categories</h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {categories.map((category) => (
                <span key={category} className="rounded-full border border-[#d3c9ba] bg-[#f6f1e8] px-4 py-2 text-[13px] font-semibold text-[#4f493f]">
                  {category}
                </span>
              ))}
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

export default BlogPage;
