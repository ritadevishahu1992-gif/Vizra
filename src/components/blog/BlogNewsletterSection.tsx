import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';

export const BlogNewsletterSection: React.FC = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'subscribed' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus('error');
      setMessage('Enter a valid email address to subscribe.');
      return;
    }

    setStatus('submitting');
    setMessage('');
    try {
      const res = await fetch('/api/blog/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, source: 'vizra_blog' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus('error');
        setMessage(data?.error || 'Could not complete your subscription right now. Please try again.');
        return;
      }
      setStatus('subscribed');
      setMessage(
        data?.message ||
          'Subscribed. You will receive new technical guides and editorial updates directly in your inbox.'
      );
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Network error while subscribing. Please try again shortly.');
    }
  };

  return (
    <section
      aria-labelledby="vizra-blog-newsletter-heading"
      className="border-t border-[#E5E7EB] dark:border-white/[0.08] bg-[#F8F9FA] dark:bg-[#0D0D10]"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-2.5">
            <h2
              id="vizra-blog-newsletter-heading"
              className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.02em] text-[#1F2328] dark:text-neutral-100 [text-wrap:balance]"
            >
              Stay updated with practical AI &amp; engineering guides
            </h2>
            <p className="text-[15px] leading-relaxed text-[#5F6368] dark:text-neutral-400 max-w-[56ch]">
              Receive concise notifications when we publish new audited AI monographs, technical troubleshooting guides, and search visibility documentation. No promotional clutter, and you can unsubscribe at any time.
            </p>
          </div>

          <div className="lg:col-span-6">
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="vizra-newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="vizra-newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status !== 'idle') setStatus('idle');
                  }}
                  placeholder="you@domain.com"
                  autoComplete="email"
                  disabled={status === 'submitting'}
                  className="flex-1 h-11 px-4 rounded-lg bg-white dark:bg-[#111115] border border-[#D1D5DB] dark:border-white/[0.14] hover:border-[#9CA3AF] dark:hover:border-white/[0.26] focus:border-[#C81E1E] dark:focus:border-[#EB3B2D] focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/15 dark:focus:ring-[#EB3B2D]/25 text-[14.5px] text-[#1F2328] dark:text-neutral-100 placeholder:text-[#70757A] dark:placeholder:text-neutral-500 transition-colors"
                />
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="h-11 px-5 rounded-lg bg-[#C81E1E] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D0D10]"
                >
                  <span>{status === 'submitting' ? 'Subscribing...' : 'Subscribe'}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>

              {status === 'subscribed' && (
                <div
                  role="status"
                  className="flex items-start gap-2 text-[13px] text-[#14532D] dark:text-emerald-400"
                >
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                  <span>{message}</span>
                </div>
              )}

              {status === 'error' && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-[13px] text-[#B91C1C] dark:text-red-400"
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{message}</span>
                </div>
              )}

              {status === 'idle' && (
                <p className="text-[12.5px] text-[#5F6368] dark:text-neutral-400">
                  Sent only when new technical publications ship. Read our{' '}
                  <a
                    href="/privacy-policy"
                    className="text-[#1F2328] dark:text-neutral-200 underline underline-offset-2 hover:text-[#C81E1E] dark:hover:text-[#FF6B5E]"
                  >
                    Privacy Policy
                  </a>
                  .
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
