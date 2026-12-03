import React, { useEffect } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { Logo } from '../components/ui/Logo';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  onBackToHome: () => void;
  onSwitchMode: (mode: 'privacy' | 'terms') => void;
  onEnterDashboard: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  mode,
  onBackToHome,
  onSwitchMode,
  onEnterDashboard,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [mode]);

  const isPrivacy = mode === 'privacy';

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E8E4DC] bg-[#F8F7F4]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#52545A] hover:text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={onBackToHome}
            className="cursor-pointer shrink-0"
            aria-label="NovaContentAI Home"
          >
            <Logo />
          </button>

          <button
            type="button"
            onClick={onEnterDashboard}
            className="px-5 py-2 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2a2d35] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Workspace
          </button>
        </div>
      </header>

      {/* Main Document */}
      <main className="max-w-3xl mx-auto px-6 py-16 sm:py-20">
        <div className="pb-8 border-b border-[#E8E4DC] space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#777A80]">
            <span>Legal Documentation</span>
            <span aria-hidden="true">·</span>
            <span>Effective November 2026</span>
            <span aria-hidden="true">·</span>
            <span>novacontentai.app</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#17191D] leading-tight">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>

          <p className="text-base text-[#52545A] leading-relaxed">
            {isPrivacy
              ? 'This Privacy Policy explains how NovaContentAI collects, uses, stores, and protects your information when you use novacontentai.app and its campaign generation studios.'
              : 'These Terms of Service govern your access to and use of NovaContentAI (novacontentai.app), including AI credit usage, commercial ownership of exported assets, and AppSumo license activations.'}
          </p>

          {/* Segmented switcher between Privacy and Terms */}
          <div className="pt-2 inline-flex items-center gap-1 p-1 rounded-full bg-[#F2EFE9] border border-[#E8E4DC]">
            <button
              type="button"
              onClick={() => onSwitchMode('privacy')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isPrivacy
                  ? 'bg-white text-[#17191D] shadow-xs'
                  : 'text-[#52545A] hover:text-[#17191D]'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('terms')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !isPrivacy
                  ? 'bg-white text-[#17191D] shadow-xs'
                  : 'text-[#52545A] hover:text-[#17191D]'
              }`}
            >
              Terms of Service
            </button>
          </div>
        </div>

        {isPrivacy ? (
          <article className="py-10 space-y-10 text-[15px] text-[#3F4147] leading-7">
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">1. Information We Collect</h2>
              <p>
                When you create an account or use NovaContentAI, we collect only the information needed to operate your workspace and persist your projects:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-[#52545A]">
                <li>
                  <strong className="text-[#17191D]">Account & Authentication Data:</strong> Email address, display name, email verification status, and authentication provider metadata (Google Sign-In or email/password via Firebase Authentication).
                </li>
                <li>
                  <strong className="text-[#17191D]">Workspace & Project Content:</strong> Brand kits, business blueprints, campaign briefs, generated copy, landing page HTML5 structures, and saved lead lists stored securely in your Firestore workspace so you can resume across sessions.
                </li>
                <li>
                  <strong className="text-[#17191D]">Licensing & Credit Ledger:</strong> Plan tier, credit balance, credit deduction history, and third-party license activation identifiers (such as AppSumo OAuth license keys).
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">2. How We Use Your Data & AI Processing</h2>
              <p>
                Prompts, brand profiles, and campaign inputs you submit are transmitted securely through our backend to Google Gemini AI APIs solely to generate your requested deliverables (copy, landing pages, design tokens, and ad creatives). We do not sell your personal data, workspace assets, or lead lists to third-party data brokers.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">3. Data Storage, Security & Retention</h2>
              <p>
                Account records and saved workspace projects are stored in Google Cloud / Firebase Firestore with authenticated access controls so that only your signed-in account can read or modify your private workspace records. We retain your data for as long as your account remains active or as required to maintain your active license entitlements.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">4. Cookies & Local Storage</h2>
              <p>
                We use essential browser storage and authentication session tokens to keep you signed in, remember workspace preferences (such as light or dark dashboard theme), and temporarily carry prompt text from the homepage into your workspace.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">5. Your Rights & Account Deletion</h2>
              <p>
                You may request access to, export of, or permanent deletion of your NovaContentAI account and associated Firestore workspace data at any time by emailing{' '}
                <a
                  href="mailto:support@novacontentai.app"
                  className="text-[#C8640A] font-semibold underline underline-offset-2 hover:text-[#FF9B35]"
                >
                  support@novacontentai.app
                </a>
                . Verified deletion requests are processed within 14 business days.
              </p>
            </section>
          </article>
        ) : (
          <article className="py-10 space-y-10 text-[15px] text-[#3F4147] leading-7">
            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">1. Acceptance of Terms</h2>
              <p>
                By accessing or using NovaContentAI at novacontentai.app, creating an account, or activating a partner license, you agree to be bound by these Terms of Service. If you use NovaContentAI on behalf of an agency or company, you represent that you have authority to bind that organization.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">2. Commercial Ownership of Generated Assets</h2>
              <p>
                Subject to your compliance with these Terms, you retain full commercial rights to the landing page HTML5 code, marketing copy, brand token palettes, and ad creatives generated inside your NovaContentAI workspace. You may publish, modify, host externally, or deliver exported assets to your own clients without recurring runtime royalties owed to NovaContentAI.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">3. AI Credits, Subscriptions & AppSumo Licenses</h2>
              <ul className="list-disc pl-5 space-y-2 text-[#52545A]">
                <li>
                  <strong className="text-[#17191D]">Free Trial Credits:</strong> New accounts receive 300 complimentary one-time AI credits to evaluate the platform before upgrading.
                </li>
                <li>
                  <strong className="text-[#17191D]">Monthly Recurring Allowances (SaaS & AppSumo Lifetime):</strong> Monthly SaaS plans include 2,500 (Starter), 12,000 (Growth), or 35,000 (Agency) credits per month. AppSumo Lifetime deals include 5,000 (Tier 1), 15,000 (Tier 2), or 35,000 (Tier 3) AI credits per month for life. All monthly recurring credit allowances reset at the start of each monthly billing cycle; unused monthly credits expire at cycle end and do not roll over.
                </li>
                <li>
                  <strong className="text-[#17191D]">Credit Deductions & AppSumo License Lifecycle:</strong> AI actions deduct transparent, server-verified credit amounts (ranging from 1 credit for quick edits up to 15 credits for full multi-channel campaign suites). Licenses purchased through AppSumo follow the tier entitlements, upgrade/downgrade rules, and refund windows published on the official AppSumo deal page. Deactivated or refunded AppSumo licenses automatically revert the associated account to the Free tier.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">4. Acceptable Use & Account Integrity</h2>
              <p>
                You agree not to use NovaContentAI to generate deceptive, unlawful, fraudulent, or infringing content, attempt to bypass server-side credit validation, automate bulk account creation to abuse free trial credits, or reverse-engineer our API endpoints. We reserve the right to suspend accounts that violate these safeguards.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">5. Public Roadmap & Availability</h2>
              <p>
                NovaContentAI is provided on an "as-is" and "as-available" basis. Features listed on our public roadmap represent planned future development milestones and are not guaranteed deliverables of your current purchase; please evaluate the platform based on currently live features.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold text-[#17191D]">6. Support & Contact</h2>
              <p>
                For billing inquiries, AppSumo license assistance, or legal notices, contact our team directly at{' '}
                <a
                  href="mailto:support@novacontentai.app"
                  className="text-[#C8640A] font-semibold underline underline-offset-2 hover:text-[#FF9B35]"
                >
                  support@novacontentai.app
                </a>
                .
              </p>
            </section>
          </article>
        )}

        {/* Contact Footer Card */}
        <div className="mt-6 pt-8 border-t border-[#E8E4DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-[#52545A]">
            <Mail className="w-4 h-4 text-[#17191D] shrink-0" />
            <span>
              Questions? Email{' '}
              <a
                href="mailto:support@novacontentai.app"
                className="font-semibold text-[#17191D] hover:text-[#C8640A] transition-colors"
              >
                support@novacontentai.app
              </a>
            </span>
          </div>
          <span className="text-xs text-[#777A80]">© 2026 NovaContentAI</span>
        </div>
      </main>
    </div>
  );
};
