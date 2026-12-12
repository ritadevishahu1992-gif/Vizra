import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Mail,
  Send,
  CheckCircle2,
  BookOpen,
  LayoutDashboard,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { EarlyAccessForm } from '../components/EarlyAccessForm';

type InquiryType =
  | 'studio'
  | 'support'
  | 'privacy'
  | 'editorial-correction'
  | 'partnership'
  | 'press';

export const ContactPage: React.FC = () => {
  const location = useLocation();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [inquiryType, setInquiryType] = useState<InquiryType>('studio');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const topicParam = (params.get('topic') || '').trim().toLowerCase();
    const articleParam = (params.get('article') || '').trim();
    if (
      topicParam === 'studio' ||
      topicParam === 'support' ||
      topicParam === 'privacy' ||
      topicParam === 'editorial-correction' ||
      topicParam === 'partnership' ||
      topicParam === 'press'
    ) {
      setInquiryType(topicParam);
    }
    if (articleParam && !message) {
      setMessage(`Article slug: /blog/${articleParam}\nCorrection details: `);
    }
  }, [location.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid work or studio email address.');
      return;
    }
    if (!message.trim() || message.trim().length < 10) {
      setError('Please include a brief description of your inquiry (at least 10 characters).');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName.trim(),
          email: email.trim(),
          topic: inquiryType,
          message: `${organization ? `[Organization: ${organization.trim()}] ` : ''}${message.trim()}`,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        setError(errData?.error?.message || 'Unable to submit inquiry right now. Please check your inputs and try again.');
        setSubmitting(false);
        return;
      }
    } catch {
      setError('Network error while submitting inquiry. Please try again.');
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    setSubmitted(true);
  };

  return (
    <PageLayout
      title="Contact & Studio Inquiries — Vizra AI Creative Studio"
      description="Contact VIZRA AI Creative Studio directly via studio@vizra.ai or our validated inquiry form for technical support, studio onboarding, privacy requests, or editorial corrections."
      canonicalPath="/contact"
    >
      {/* Page Header */}
      <section className="pt-28 md:pt-36 pb-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">Contact & Support</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white">
            Connect with the VIZRA team.
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
            Whether you are exploring team onboarding, need technical help, or want updates on upcoming VIZRA features, our team is ready to assist.
          </p>
        </div>
      </section>

      {/* Main Contact Form & Channels Split */}
      <section className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Direct Studio Inquiry Form */}
          <div className="lg:col-span-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] p-6 sm:p-8 shadow-sm dark:shadow-none">
            <h2 className="typo-card-title text-neutral-950 dark:text-white mb-1">Direct Studio &amp; Enterprise Inquiry</h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mb-6">
              All fields are validated and routed directly to the appropriate engineering or studio lead.
            </p>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-8 rounded-2xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] text-center space-y-4"
              >
                <div className="w-12 h-12 rounded-full bg-[#EB3B2D]/15 text-[#DC2626] dark:text-[#EB3B2D] flex items-center justify-center mx-auto">
                  <CheckCircle2 size={22} />
                </div>
                <h3 className="typo-card-title text-neutral-950 dark:text-white">Inquiry Received</h3>
                <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 max-w-md mx-auto leading-relaxed">
                  Thank you, <span className="text-neutral-950 dark:text-white font-medium">{fullName}</span>. We have logged your inquiry for <span className="text-neutral-950 dark:text-white font-mono">{email}</span> and will respond within 1 business day.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setMessage('');
                  }}
                  className="px-4 py-2 rounded-lg bg-neutral-200 hover:bg-neutral-300 dark:bg-[#171717] dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.1] text-xs font-medium text-neutral-900 dark:text-neutral-200 cursor-pointer"
                >
                  Send Another Message
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {/* Inquiry Type Selector */}
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Inquiry Category
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'studio' as const, label: 'Studio & Team' },
                      { id: 'support' as const, label: 'Technical Support' },
                      { id: 'privacy' as const, label: 'Privacy & Data Rights' },
                      {
                        id: 'editorial-correction' as const,
                        label: 'Editorial Correction',
                      },
                      { id: 'partnership' as const, label: 'Partnership' },
                      { id: 'press' as const, label: 'Press & Media' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setInquiryType(item.id)}
                        className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          inquiryType === item.id
                            ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-black dark:border-white font-semibold'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:text-neutral-950 hover:border-neutral-400 dark:bg-[#090909] dark:text-neutral-400 dark:border-white/[0.08] dark:hover:text-white dark:hover:border-white/[0.16]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Full Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Vance"
                      className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Work or Studio Email *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena@obsidianstudio.ai"
                      className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-org"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Studio / Organization (Optional)
                  </label>
                  <input
                    id="contact-org"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Obsidian Motion Labs"
                    className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    How can we help? *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your creative workflow, concurrency needs, or technical question..."
                    className="w-full px-4 py-3 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 resize-y"
                  />
                </div>

                {error && (
                  <p className="text-xs text-[#DC2626] dark:text-[#EB3B2D] font-medium">{error}</p>
                )}

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-neutral-600 dark:text-neutral-400">
                    Protected by VIZRA zero-spam governance
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3 rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-black font-display font-semibold text-xs sm:text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Send size={14} className="text-[#EB3B2D] dark:text-[#DC2626]" />
                    <span>{submitting ? 'Submitting…' : 'Send Inquiry'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: SLA Metrics & Self-Service Resources */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-4 shadow-sm dark:shadow-none">
              <div className="flex items-center gap-2.5">
                <Mail size={18} className="text-[#DC2626] dark:text-[#FF6B5E]" />
                <h3 className="typo-card-title text-neutral-950 dark:text-white">Direct Email, Publisher &amp; Response SLAs</h3>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Reach the VIZRA team directly by email or through the validated studio inquiry form for technical support, editorial corrections, privacy/data erasure requests, or team onboarding.
              </p>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-neutral-600 dark:text-neutral-400">Support &amp; Editorial Email</span>
                  <a
                    href="mailto:studio@vizra.ai"
                    className="font-mono font-semibold text-[#C81E1E] dark:text-[#FF6B5E] hover:underline"
                  >
                    studio@vizra.ai
                  </a>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-white/[0.06]">
                  <span className="font-mono text-neutral-600 dark:text-neutral-400">Publisher / Studio</span>
                  <span className="font-medium text-neutral-950 dark:text-white text-right">
                    VIZRA AI Creative Studio
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-white/[0.06]">
                  <span className="font-mono text-neutral-600 dark:text-neutral-400">Location &amp; Jurisdiction</span>
                  <span className="text-neutral-700 dark:text-neutral-300 text-right">
                    India · Serving Creators Globally (DPDP Act, 2023 aligned)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-white/[0.06]">
                  <span className="font-mono text-neutral-600 dark:text-neutral-400">Leadership Desk</span>
                  <span className="text-neutral-700 dark:text-neutral-300 text-right">
                    <Link to="/authors/aditya" className="hover:text-[#FF6B5E] underline-offset-2 hover:underline">Aditya</Link> (Founder) &amp;{' '}
                    <Link to="/authors/anish" className="hover:text-[#FF6B5E] underline-offset-2 hover:underline">Anish</Link> (Co-Founder)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-white/[0.06]">
                  <span className="font-mono text-neutral-600 dark:text-neutral-400">Editorial Corrections</span>
                  <Link
                    to="/editorial-policy"
                    className="font-mono text-[#C81E1E] dark:text-[#FF6B5E] hover:underline text-right"
                  >
                    Editorial Policy →
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                  <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400 block">
                    Studio &amp; Pro SLA
                  </span>
                  <span className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                    &lt; 4 Hours
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                  <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400 block">
                    General Inquiries
                  </span>
                  <span className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                    &lt; 24 Hours
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] space-y-4 shadow-sm dark:shadow-none">
              <h3 className="typo-card-title text-neutral-950 dark:text-white">Direct Platform Resources</h3>
              <div className="space-y-2.5">
                <Link
                  to="/docs"
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] hover:border-neutral-300 dark:hover:border-white/[0.18] flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <BookOpen size={16} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                    <div>
                      <div className="text-xs font-display font-semibold text-neutral-950 dark:text-white group-hover:text-[#DC2626] dark:group-hover:text-[#EB3B2D] transition-colors">
                        Platform Documentation
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Getting started, Omnia guides &amp; security
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={14} className="text-neutral-400 dark:text-neutral-500" />
                </Link>

                <Link
                  to="/workspace"
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] hover:border-neutral-300 dark:hover:border-white/[0.18] flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <LayoutDashboard size={16} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                    <div>
                      <div className="text-xs font-display font-semibold text-neutral-950 dark:text-white group-hover:text-[#DC2626] dark:group-hover:text-[#EB3B2D] transition-colors">
                        Studio Workspace
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Manage saved projects, assets &amp; workspace history
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={14} className="text-neutral-400 dark:text-neutral-500" />
                </Link>

                <Link
                  to="/privacy-policy"
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] hover:border-neutral-300 dark:hover:border-white/[0.18] flex items-center justify-between transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck size={16} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                    <div>
                      <div className="text-xs font-display font-semibold text-neutral-950 dark:text-white group-hover:text-[#DC2626] dark:group-hover:text-[#EB3B2D] transition-colors">
                        Privacy &amp; Data Protection Governance
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Subprocessors, data retention &amp; erasure rights
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight size={14} className="text-neutral-400 dark:text-neutral-500" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rolling Private Beta Early Access Section */}
      <EarlyAccessForm />
    </PageLayout>
  );
};
