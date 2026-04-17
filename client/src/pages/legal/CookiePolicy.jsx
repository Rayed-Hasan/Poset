import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { VeloraLogoIcon } from '../../components/VeloraLogo';

const essentialCookies = [
  { name: 'velora_session', purpose: 'Keeps you logged in', duration: '7 days' },
  { name: 'velora_csrf', purpose: 'Security — prevents cross-site attacks', duration: 'Session' },
  { name: 'velora_org', purpose: 'Remembers your active organization', duration: '30 days' },
];

const analyticsCookies = [
  { name: '_plausible / ph_*', purpose: 'Usage analytics', duration: '1 year' },
];

const CookiePolicy = () => (
  <div className="min-h-screen bg-[#f6f1e8] px-6 py-16 text-[#161512]">
    <Helmet>
      <title>Cookie Policy — Velora</title>
      <meta
        name="description"
        content="Velora's cookie policy. What cookies we use and how to control them."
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
          Cookie Policy
        </h1>
        <p className="text-[13px] text-[#9c9384] mb-10">Last updated: April 2026</p>

        <div className="space-y-10 text-[#5f584d] leading-[1.8] text-[15px]">

          {/* What are cookies */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-3">What Are Cookies?</h2>
            <p>
              Cookies are small text files stored on your device when you visit a website. They help
              us keep you logged in, remember your preferences, and understand how people use the
              platform.
            </p>
          </div>

          {/* Essential cookies */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-1">
              Essential Cookies <span className="text-[13px] font-medium text-[#9c9384]">(cannot be disabled)</span>
            </h2>
            <p className="mb-4">These are required for the platform to function.</p>
            <CookieTable rows={essentialCookies} />
          </div>

          {/* Analytics cookies */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-1">
              Analytics Cookies <span className="text-[13px] font-medium text-[#9c9384]">(can be disabled)</span>
            </h2>
            <p className="mb-4">
              We use privacy-friendly analytics to understand platform usage. These do not use
              cross-site tracking and do not share data with advertisers.
            </p>
            <CookieTable rows={analyticsCookies} />
          </div>

          {/* We do not use */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-3">We Do Not Use:</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Advertising cookies</li>
              <li>Third-party tracking cookies</li>
              <li>Facebook Pixel or Google Ads cookies</li>
            </ul>
          </div>

          {/* How to control */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-3">How to Control Cookies</h2>
            <p>
              You can disable non-essential cookies in your browser settings. Note: disabling
              essential cookies will prevent you from logging in.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 mt-3">
              <li>
                <strong>Chrome:</strong> Settings → Privacy → Cookies
              </li>
              <li>
                <strong>Firefox:</strong> Settings → Privacy &amp; Security → Cookies
              </li>
              <li>
                <strong>Safari:</strong> Preferences → Privacy → Cookies
              </li>
            </ul>
          </div>

          {/* Questions */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#161512] mb-3">Questions?</h2>
            <p>
              Email:{' '}
              <a
                href="mailto:velora4services@gmail.com"
                className="underline underline-offset-2 hover:text-[#161512]"
              >
                velora4services@gmail.com
              </a>
            </p>
          </div>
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
              <Link to="/legal/terms" className="underline underline-offset-2 hover:text-[#5f584d]">
                Terms of Service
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

function CookieTable({ rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] border-collapse">
        <thead>
          <tr className="border-b border-[#d8cfbf]">
            <th className="text-left py-2 pr-4 font-semibold text-[#161512]">Cookie</th>
            <th className="text-left py-2 pr-4 font-semibold text-[#161512]">Purpose</th>
            <th className="text-left py-2 font-semibold text-[#161512]">Duration</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-[#ede6d6] last:border-0">
              <td className="py-2.5 pr-4 font-mono text-[12px] text-[#2f2a22]">{row.name}</td>
              <td className="py-2.5 pr-4 text-[#5f584d]">{row.purpose}</td>
              <td className="py-2.5 text-[#5f584d] whitespace-nowrap">{row.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default CookiePolicy;
