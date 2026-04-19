import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import Nav from '../components/landing/Nav';
import Hero from '../components/landing/Hero';
import SocialProof from '../components/landing/SocialProof';
import LiveDemo from '../components/landing/LiveDemo';

// Lazy load sections below the fold for performance
const Problem = lazy(() => import('../components/landing/Problem'));
const ProductDemo = lazy(() => import('../components/landing/ProductDemo'));
const Features = lazy(() => import('../components/landing/Features'));
const HowItWorks = lazy(() => import('../components/landing/HowItWorks'));
const UseCases = lazy(() => import('../components/landing/UseCases'));
// Remove Pricing from landing page - only show when clicked in nav
// const Pricing = lazy(() => import('../components/landing/Pricing'));
const FAQ = lazy(() => import('../components/landing/FAQ'));
const WaitlistCTA = lazy(() => import('../components/landing/WaitlistCTA'));
const About = lazy(() => import('../components/landing/About'));
const Footer = lazy(() => import('../components/landing/Footer'));

const Landing = () => {
  return (
    <div className="relative w-full min-h-screen bg-[#f6f1e8] text-[#161512] font-inter antialiased scroll-smooth">
      <Helmet>
        <title>Velora — AI Customer Support &amp; Sales Automation for WhatsApp, Instagram &amp; Web</title>
        <meta
          name="description"
          content="Velora gives your business an AI agent that handles WhatsApp, Instagram DMs, and web chat — 24/7. Resolve 70% of tickets automatically. Start free on the Starter plan."
        />
        <meta property="og:title" content="Velora — AI Customer Support &amp; Sales Automation for WhatsApp, Instagram &amp; Web" />
        <meta
          property="og:description"
          content="One AI. Every conversation. Every channel you're already on. WhatsApp, Instagram DMs, and web chat — automation, lead qualification, and 24/7 support."
        />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="/og-velora.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Velora — AI Support + WhatsApp &amp; Instagram Automation" />
        <meta
          name="twitter:description"
          content="Resolve 70% of support tickets automatically. Capture and qualify leads on WhatsApp and Instagram. Starter plan: 7-day free trial, no credit card."
        />
        <link rel="canonical" href="https://velora.ai/" />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'Velora',
            applicationCategory: 'BusinessApplication',
            description:
              'AI-powered customer support and sales automation for WhatsApp, Instagram DMs, and web chat. For businesses of any size.',
            offers: [
              {
                '@type': 'Offer',
                name: 'Starter',
                price: '1299',
                priceCurrency: 'INR',
                description: '7-day free trial included — no credit card required',
              },
              {
                '@type': 'Offer',
                name: 'Growth',
                price: '2999',
                priceCurrency: 'INR',
              },
              {
                '@type': 'Offer',
                name: 'Scale',
                price: '7999',
                priceCurrency: 'INR',
              },
            ],
            operatingSystem: 'Web',
            url: 'https://velora.ai',
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'Do I need a WhatsApp Business API account to use Velora?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes — but we walk you through every step. Most businesses get approved within 48 hours.',
                },
              },
              {
                '@type': 'Question',
                name: 'Does Velora work with Instagram?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Velora connects to your Instagram Business Account and automates DM replies, lead qualification, and smart escalation.',
                },
              },
              {
                '@type': 'Question',
                name: 'Can I try Velora before paying?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes — on the Starter plan. Starter includes a 7-day free trial with full access and no credit card required. Growth and Scale plans start after checkout.',
                },
              },
              {
                '@type': 'Question',
                name: 'How is Velora different from Intercom or Freshdesk?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Velora is built to go live in minutes, with WhatsApp and Instagram included from day one, starting at ₹1,299/month.',
                },
              },
            ],
          })}
        </script>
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

      <main>
        <Hero />
        <SocialProof />
        <LiveDemo />

        <Suspense fallback={<div className="min-h-screen bg-[#f6f1e8]" />}>
          <Problem />
          <ProductDemo />
          <Features />
          <HowItWorks />
          <UseCases />
          {/* Pricing removed - only show when clicked in navigation */}
          <FAQ />
          <WaitlistCTA />
          <About />
        </Suspense>
      </main>

      <Suspense fallback={<div className="h-40 bg-[#f1eadf]" />}>
        <Footer />
      </Suspense>
    </div>
  );
};

export default Landing;


