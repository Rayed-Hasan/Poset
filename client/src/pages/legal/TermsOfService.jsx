import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

const SECTIONS = [
  {
    num: '1',
    title: 'The Service',
    content: (
      <p>
        Velora Technologies provides an AI-powered customer support automation, WhatsApp sales
        bot, and Instagram DM automation platform (&ldquo;the Service&rdquo;) for businesses of all sizes.
      </p>
    ),
  },
  {
    num: '2',
    title: 'Your Account',
    content: (
      <ul>
        <li>You must provide accurate information when creating an account</li>
        <li>You are responsible for keeping your login credentials secure</li>
        <li>You must be 18 or older and legally able to enter contracts</li>
        <li>One account per business unless you&apos;ve purchased a multi-team plan</li>
      </ul>
    ),
  },
  {
    num: '3',
    title: 'Acceptable Use',
    content: (
      <>
        <p>You may use Velora for legitimate business purposes.</p>
        <p className="mt-3 font-semibold text-[#161512]">You may NOT:</p>
        <ul>
          <li>Use Velora to send spam or unsolicited messages</li>
          <li>Violate Meta&apos;s WhatsApp Business Policy or Instagram Platform Policy</li>
          <li>Attempt to reverse-engineer or circumvent the platform</li>
          <li>Use Velora to harass, threaten, or harm anyone</li>
          <li>
            Resell or sublicense access to Velora (except on the Scale plan which permits
            white-labeling per the add-on terms)
          </li>
        </ul>
      </>
    ),
  },
  {
    num: '4',
    title: 'Your Data',
    content: (
      <>
        <p>
          You own your data. We don&apos;t claim any ownership over your business data, customer data,
          or knowledge base content.
        </p>
        <p className="mt-3">
          By using Velora, you grant us a limited license to process your data for the purpose of
          providing the Service. This license ends when you delete your account.
        </p>
        <p className="mt-3">
          See our{' '}
          <Link to="/legal/privacy" className="underline underline-offset-2 hover:text-[#161512]">
            Privacy Policy
          </Link>{' '}
          for full details on data handling.
        </p>
      </>
    ),
  },
  {
    num: '5',
    title: 'AI and Accuracy',
    content: (
      <>
        <p>Velora&apos;s AI can make mistakes. While we work hard to ensure accuracy:</p>
        <ul>
          <li>AI responses are generated automatically and may occasionally be incorrect</li>
          <li>You are responsible for reviewing AI responses in sensitive situations</li>
          <li>
            We recommend always enabling human escalation for complex or high-stakes customer
            conversations
          </li>
          <li>Velora is not liable for business decisions made based on AI outputs</li>
        </ul>
      </>
    ),
  },
  {
    num: '6',
    title: 'WhatsApp and Instagram Compliance',
    content: (
      <>
        <p>You are responsible for:</p>
        <ul>
          <li>Complying with Meta&apos;s WhatsApp Business Policies</li>
          <li>Complying with Meta&apos;s Instagram Platform Policies</li>
          <li>Obtaining appropriate consent from your customers before messaging them</li>
          <li>Following applicable electronic communications laws in your jurisdiction</li>
          <li>
            Maintaining an active, verified WhatsApp Business API or Instagram business account
          </li>
        </ul>
        <p className="mt-3">
          Violations of Meta&apos;s policies may result in your account being disabled. Velora is not
          liable for Meta&apos;s enforcement actions.
        </p>
      </>
    ),
  },
  {
    num: '7',
    title: 'Payment and Billing',
    content: (
      <ul>
        <li>Subscriptions are billed monthly or annually in advance</li>
        <li>All prices are in Indian Rupees (INR) unless otherwise stated</li>
        <li>Payments are processed by Razorpay</li>
        <li>We do not offer refunds for partial months or unused features</li>
        <li>If payment fails, your account enters a 7-day grace period before suspension</li>
        <li>Annual plans: if you cancel, service continues until the end of the paid period</li>
        <li>Starter plan includes a 7-day free trial; no charge if cancelled before day 7</li>
        <li>Growth and Scale plans do not include a free trial period</li>
      </ul>
    ),
  },
  {
    num: '8',
    title: 'Service Availability',
    content: (
      <p>
        We target 99.5% uptime. We will notify you of planned maintenance. We are not liable for
        downtime caused by third-party services (Meta, OpenAI, Razorpay, Supabase, etc.) outside
        our control.
      </p>
    ),
  },
  {
    num: '9',
    title: 'Limitation of Liability',
    content: (
      <>
        <p>To the maximum extent permitted by law:</p>
        <ul>
          <li>
            Velora&apos;s total liability is limited to the amount you paid in the last 3 months
          </li>
          <li>We are not liable for indirect, incidental, or consequential damages</li>
          <li>
            We are not liable for lost revenue resulting from AI errors, downtime, or
            WhatsApp/Instagram API issues
          </li>
        </ul>
      </>
    ),
  },
  {
    num: '10',
    title: 'Termination',
    content: (
      <p>
        You may cancel your account at any time from your dashboard settings. We may suspend or
        terminate accounts that violate these Terms, with or without notice depending on severity.
      </p>
    ),
  },
  {
    num: '11',
    title: 'Changes to Terms',
    content: (
      <p>
        We&apos;ll notify you by email 14 days before material changes take effect. Continued use after
        the effective date means you accept the new Terms.
      </p>
    ),
  },
  {
    num: '12',
    title: 'Governing Law',
    content: (
      <p>
        These Terms are governed by the laws of India. Disputes shall be resolved in courts located
        in Hyderabad, Telangana, India.
      </p>
    ),
  },
  {
    num: '13',
    title: 'Contact',
    content: (
      <p>
        Questions? Email us at:{' '}
        <a
          href="mailto:velora4services@gmail.com"
          className="underline underline-offset-2 hover:text-[#161512]"
        >
          velora4services@gmail.com
        </a>
      </p>
    ),
  },
];

const TermsOfService = () => (
  <div className="min-h-screen bg-[#f6f1e8] px-6 py-16 text-[#161512]">
    <Helmet>
      <title>Terms of Service — Velora</title>
      <meta
        name="description"
        content="Velora Terms of Service. Read our terms before using the platform."
      />
    </Helmet>

    <div className="relative max-w-3xl mx-auto">
      {/* Back link */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#756d5f] hover:text-[#161512] transition-colors mb-10"
      >
        ← Back to Velora
      </Link>

      <div className="relative rounded-3xl border border-[#d8cfbf] bg-[#fffdf8] p-8 sm:p-12 shadow-[0_20px_50px_-36px_rgba(22,21,18,0.3)]">
        {/* Decorative watermark */}
        <div className="pointer-events-none absolute -right-10 -top-10 opacity-[0.06] text-[#161512]">
          <VeloraLogoIcon size={180} />
        </div>

        {/* Header */}
        <p className="text-[11px] tracking-[0.16em] uppercase text-[#756d5f] font-semibold">
          Legal
        </p>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.02em] mt-4 mb-2">
          Terms of Service
        </h1>
        <p className="text-[13px] text-[#9c9384] mb-10">Last updated: April 2026</p>

        <p className="text-[#5f584d] leading-[1.8] mb-10 border-b border-[#e7dfcf] pb-10">
          Please read these Terms carefully before using Velora. By signing up, you agree to be
          bound by these Terms.
        </p>

        {/* Sections */}
        <div className="space-y-10">
          {SECTIONS.map((s) => (
            <div key={s.num}>
              <h2 className="text-[17px] font-semibold text-[#161512] mb-3">
                {s.num}. {s.title}
              </h2>
              <div className="text-[#5f584d] leading-[1.8] text-[15px] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_p]:mb-1">
                {s.content}
              </div>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="mt-14 pt-10 border-t border-[#e7dfcf] flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <p className="text-[13px] font-semibold text-[#756d5f]">Velora Technologies</p>
            <p className="text-[12px] text-[#9c9384]">
              Also see our{' '}
              <Link to="/legal/privacy" className="underline underline-offset-2 hover:text-[#5f584d]">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link
                to="/legal/cookie-policy"
                className="underline underline-offset-2 hover:text-[#5f584d]"
              >
                Cookie Policy
              </Link>
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center rounded-full bg-[#161512] px-6 py-3 text-[#f6f1e8] text-sm font-semibold hover:bg-[#2a261f] transition-colors whitespace-nowrap"
          >
            Back to Velora →
          </Link>
        </div>
      </div>
    </div>
  </div>
);

export default TermsOfService;
