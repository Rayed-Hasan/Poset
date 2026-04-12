import React, { Suspense, lazy, useEffect } from 'react';
import Nav from '../components/landing/Nav';
import Hero from '../components/landing/Hero';
import SocialProof from '../components/landing/SocialProof';

// Lazy load sections below the fold for performance
const Problem = lazy(() => import('../components/landing/Problem'));
const ProductDemo = lazy(() => import('../components/landing/ProductDemo'));
const Features = lazy(() => import('../components/landing/Features'));
const HowItWorks = lazy(() => import('../components/landing/HowItWorks'));
const UseCases = lazy(() => import('../components/landing/UseCases'));
const Pricing = lazy(() => import('../components/landing/Pricing'));
const FAQ = lazy(() => import('../components/landing/FAQ'));
const WaitlistCTA = lazy(() => import('../components/landing/WaitlistCTA'));
const About = lazy(() => import('../components/landing/About'));
const Footer = lazy(() => import('../components/landing/Footer'));

const Landing = () => {
  useEffect(() => {
    document.title = "Velora — AI Customer Support & WhatsApp Sales Automation";
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute("content", "Velora gives small businesses an AI support agent and WhatsApp sales bot that works 24/7. Resolve 70% of tickets automatically. No enterprise pricing.");
    }
  }, []);

  return (
    <div className="relative w-full min-h-screen bg-shell text-text-primary font-inter antialiased scroll-smooth">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-44 -left-28 h-[34rem] w-[34rem] rounded-full bg-white/80 blur-3xl" />
        <div className="absolute top-[18%] -right-36 h-[30rem] w-[30rem] rounded-full bg-[#eeedfe]/80 blur-3xl" />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(10, 10, 10, 0.12) 1px, transparent 0)',
            backgroundSize: '26px 26px',
          }}
        />
      </div>

      <Nav />
      
      <main>
        <Hero />
        <SocialProof />
        
        <Suspense fallback={<div className="h-screen bg-shell" />}>
          <Problem />
          <ProductDemo />
          <Features />
          <HowItWorks />
          <UseCases />
          <Pricing />
          <FAQ />
          <WaitlistCTA />
          <About />
        </Suspense>
      </main>

      <Suspense fallback={<div className="h-40 bg-shell" />}>
        <Footer />
      </Suspense>
    </div>
  );
};

export default Landing;
