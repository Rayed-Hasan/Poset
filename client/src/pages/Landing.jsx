import React, { Suspense, lazy } from 'react';
import { Helmet } from 'react-helmet-async';
import Nav from '../components/landing/Nav';
import Hero from '../components/landing/Hero';
import SocialProof from '../components/landing/SocialProof';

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
        <title>Velora - AI Customer Support & WhatsApp Sales Automation</title>
        <meta
          name="description"
          content="Give your small business an AI support agent and WhatsApp sales bot that works 24/7. Resolve 70% of tickets automatically. Starter includes a 7-day free trial - no credit card required."
        />
        <meta property="og:title" content="Velora - AI Customer Support & WhatsApp Sales Automation" />
        <meta
          property="og:description"
          content="The AI-powered support and sales platform built for small businesses. WhatsApp-native. India pricing. Starter includes a 7-day free trial."
        />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="/og-velora.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Velora - AI Support + WhatsApp Sales Bot" />
        <meta
          name="twitter:description"
          content="Automate 70% of support tickets. Close deals on WhatsApp. Built for SMBs. From INR 999/month."
        />
        <link rel="canonical" href="https://velora.ai/" />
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


