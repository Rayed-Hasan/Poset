import React, { Suspense, lazy, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { ChevronDown } from 'lucide-react';
import Nav from '../components/landing/Nav';

const Footer = lazy(() => import('../components/landing/Footer'));

const faqs = [
  {
    q: 'Do I need a WhatsApp Business API account to use Velora?',
    a: 'Yes, but we guide you through every step. Most businesses are approved within 48 hours, and our team helps with technical setup.',
  },
  {
    q: 'What about Instagram? Do I need a business account?',
    a: 'Yes. You need an Instagram Business Account connected to a Facebook Page. Setup usually takes less than 10 minutes.',
  },
  {
    q: 'Will my customers know they are talking to an AI?',
    a: 'Only if you want them to. You control AI persona name, tone, and intro style to match your brand voice.',
  },
  {
    q: 'What happens when the AI does not know the answer?',
    a: 'Velora escalates to your team with full conversation context attached, so agents can continue without restarting the discussion.',
  },
  {
    q: 'Can Velora handle multiple languages?',
    a: 'Yes. Velora auto-detects customer language and responds in the same language across more than 90 supported languages.',
  },
  {
    q: 'Is customer data secure?',
    a: 'Data is encrypted at rest (AES-256) and in transit (TLS 1.3). Customer conversations are not used for model training without explicit consent.',
  },
  {
    q: 'How is Velora different from Intercom or Freshdesk?',
    a: 'Velora is built to launch quickly with WhatsApp and Instagram included from day one, starting at ₹1,299/month.',
  },
  {
    q: 'Can I try Velora before paying?',
    a: 'Yes. Starter includes a 7-day free trial with full access and no credit card required. Growth and Scale start after checkout.',
  },
];

function FAQItem({ item }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-[#d8cfbf] py-5 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 text-left"
      >
        <span className="text-[16px] font-semibold text-[#161512]">{item.q}</span>
        <ChevronDown size={18} className={`shrink-0 text-[#756d5f] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <p className="mt-4 text-[15px] leading-[1.8] text-[#5f584d]">{item.a}</p>}
    </div>
  );
}

const FAQPage = () => {
  return (
    <>
      <Helmet>
        <title>Velora FAQ — WhatsApp, Instagram, AI Support, and Pricing</title>
        <meta
          name="description"
          content="Answers to common Velora questions about WhatsApp setup, Instagram automation, AI behavior, security, and trial eligibility."
        />
      </Helmet>

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(22,21,18,0.07),rgba(246,241,232,0)_58%)]" />
      </div>

      <Nav />

      <main className="min-h-screen bg-[#f6f1e8] px-6 pb-20 pt-32 text-[#161512]">
        <div className="mx-auto max-w-4xl">
          <section className="rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 md:p-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">FAQ</p>
            <h1 className="mt-4 text-[2rem] font-semibold tracking-[-0.02em] md:text-[2.8rem]">Questions buyers ask before switching.</h1>
            <p className="mt-5 text-[16px] leading-[1.8] text-[#5f584d]">
              These answers are designed to remove friction around setup, trust, and rollout.
            </p>

            <div className="mt-8 rounded-2xl border border-[#d8cfbf] bg-[#fffdf8] px-6 py-2">
              {faqs.map((faq) => (
                <FAQItem key={faq.q} item={faq} />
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

export default FAQPage;
