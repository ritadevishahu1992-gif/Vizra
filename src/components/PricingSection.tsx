import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles, Shield, Zap, ArrowRight, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Dialog } from './ui/Dialog';
import { useToast } from './ui/Toast';

export type BillingCycle = 'monthly' | 'yearly';
export type PlanId = 'starter' | 'pro' | 'studio';

interface PricingTier {
  id: PlanId;
  name: string;
  badge?: string;
  statusTag: string;
  popular?: boolean;
  monthlyPrice: number;
  yearlyPrice: number;
  description: string;
  creditsLabel: string;
  features: string[];
  guestCtaLabel: string;
  upgradeCtaLabel: string;
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Creator Free',
    statusTag: 'Available Now',
    monthlyPrice: 0,
    yearlyPrice: 0,
    description:
      'Essential AI conversations, web-backed research, and structured creative workflows for individual creators.',
    creditsLabel: '60 requests / min · Standard Omnia Access',
    features: [
      'Omnia Quick, Think, and Research modes',
      'Web-backed answers with source citations',
      'Up to 3 active guided creative projects',
      'Drag-and-drop image, PDF, and document uploads (10MB)',
      'Standard visual concept and prompt workflows',
    ],
    guestCtaLabel: 'Explore Free',
    upgradeCtaLabel: 'Switch to Free',
  },
  {
    id: 'pro',
    name: 'Omnia Pro',
    badge: 'Most Popular',
    statusTag: 'Commercial Preview',
    popular: true,
    monthlyPrice: 24,
    yearlyPrice: 19,
    description:
      'Faster creative workflows, unlimited project workspaces, and early access to experimental audio and science tools.',
    creditsLabel: '240 requests / min · Priority Access (Preview)',
    features: [
      'Everything in Creator Free, plus:',
      'Unlimited guided creative project workspaces',
      'Early access to Audio Studio & Live Voice (Preview)',
      'Science & Research Explorer tools (Experimental)',
      'Cloud project sync across devices when signed in',
      'Priority response speeds & high-resolution exports',
    ],
    guestCtaLabel: 'Get Started',
    upgradeCtaLabel: 'Upgrade Plan',
  },
  {
    id: 'studio',
    name: 'VIZRA Studio & Team',
    badge: 'Teams',
    statusTag: 'Coming Soon · Waitlist',
    monthlyPrice: 79,
    yearlyPrice: 64,
    description:
      'Shared creative workspaces for studios and teams, custom knowledge libraries, and dedicated onboarding support.',
    creditsLabel: 'Custom team limits · Dedicated Support',
    features: [
      'Everything in Omnia Pro, plus:',
      'Shared team workspaces & role-based permissions',
      'Private team reference libraries & custom context',
      'Priority onboarding & dedicated support channel',
      'Centralized workspace administration & usage controls',
      'Enhanced privacy controls for commercial teams',
    ],
    guestCtaLabel: 'Join Waitlist',
    upgradeCtaLabel: 'Upgrade Plan',
  },
];

const PLAN_STORAGE_KEY = 'vizra_active_plan_v1';
const WAITLIST_STORAGE_KEY = 'vizra_waitlist_submissions_v1';

/**
 * Auth-aware Pricing Cards with Monthly/Yearly toggle.
 * Logged-out visitors never see "Current Plan" or "Current Free Tier";
 * Studio & Team opens waitlist enrollment directly for both guests and signed-in users.
 */
export const PricingSection: React.FC<{ onLaunchOmnia?: () => void }> = ({
  onLaunchOmnia,
}) => {
  const { user, openLoginModal } = useAuth();
  const { toast } = useToast();
  const [billing, setBilling] = useState<BillingCycle>('yearly');
  const [activePlan, setActivePlan] = useState<PlanId>(() => {
    try {
      const saved = localStorage.getItem(PLAN_STORAGE_KEY) as PlanId | null;
      if (saved === 'starter' || saved === 'pro' || saved === 'studio') return saved;
    } catch {
      // Ignore
    }
    return 'starter';
  });

  const [selectedTierForModal, setSelectedTierForModal] = useState<PricingTier | null>(
    null
  );
  const [contactEmail, setContactEmail] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [isSubmittingUpgrade, setIsSubmittingUpgrade] = useState(false);

  const handleSelectTier = (tier: PricingTier) => {
    if (!user) {
      if (tier.id === 'starter') {
        onLaunchOmnia?.();
        return;
      }
      if (tier.id === 'studio') {
        setContactEmail('');
        setWorkspaceName('');
        setSelectedTierForModal(tier);
        return;
      }
      openLoginModal();
      return;
    }

    if (tier.id === activePlan) {
      onLaunchOmnia?.();
      return;
    }

    setContactEmail(user.email || '');
    setWorkspaceName(user.displayName ? `${user.displayName}'s Studio` : '');
    setSelectedTierForModal(tier);
  };

  const handleConfirmPlanActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTierForModal || isSubmittingUpgrade) return;

    const emailToUse = (contactEmail || user?.email || '').trim().toLowerCase();
    if (!emailToUse || !emailToUse.includes('@') || !emailToUse.includes('.')) {
      toast({
        title: 'Valid email required',
        description: 'Please provide a valid email address to continue.',
        type: 'warning',
      });
      return;
    }

    const dedupeKey = `${selectedTierForModal.id}:${emailToUse}`;
    try {
      const existing = JSON.parse(
        localStorage.getItem(WAITLIST_STORAGE_KEY) || '[]'
      ) as string[];
      if (Array.isArray(existing) && existing.includes(dedupeKey)) {
        setSelectedTierForModal(null);
        toast({
          title: 'Already on the Waitlist',
          description: `${emailToUse} is already registered for ${selectedTierForModal.name}. We will notify you before studio seats open.`,
          type: 'info',
        });
        return;
      }
    } catch {
      // Ignore parse failure
    }

    setIsSubmittingUpgrade(true);
    let backendOk = true;
    try {
      const res = await fetch('/api/early-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailToUse,
          role: `${selectedTierForModal.name} (${billing})`,
          useCase: workspaceName.trim() || 'VIZRA Studio Waitlist & Preview',
        }),
      });
      backendOk = res.ok;
    } catch {
      backendOk = false;
    }

    if (!backendOk) {
      setIsSubmittingUpgrade(false);
      toast({
        title: 'Could not submit right now',
        description: 'Please verify your email address and try again in a moment.',
        type: 'warning',
      });
      return;
    }

    try {
      const prev = JSON.parse(
        localStorage.getItem(WAITLIST_STORAGE_KEY) || '[]'
      ) as string[];
      const updated = Array.isArray(prev) ? Array.from(new Set([...prev, dedupeKey])) : [dedupeKey];
      localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(updated));
      if (user) {
        localStorage.setItem(PLAN_STORAGE_KEY, selectedTierForModal.id);
      }
    } catch {
      // Ignore storage error
    }

    if (user) {
      setActivePlan(selectedTierForModal.id);
    }
    const tierName = selectedTierForModal.name;
    const isWaitlist = selectedTierForModal.id === 'studio';
    setIsSubmittingUpgrade(false);
    setSelectedTierForModal(null);

    toast({
      title: isWaitlist ? `Added to ${tierName} Waitlist` : `${tierName} Preview Saved`,
      description: isWaitlist
        ? `Confirmation recorded for ${emailToUse} (${billing}). No payment card is collected.`
        : `Preference saved for ${tierName} (${billing}). No payment card is charged until commercial checkout opens.`,
      type: 'success',
    });
  };

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative py-16 md:py-24 px-6 md:px-16 lg:px-28 bg-[#F8F8FA] dark:bg-[#090909] border-t border-neutral-200 dark:border-white/[0.06] text-neutral-950 dark:text-white select-none overflow-hidden"
    >
      {/* Subtle Ambient Accent */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[580px] h-[240px] bg-[#DC2626]/[0.05] dark:bg-[#DC2626]/[0.06] blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-3 max-w-2xl">
            <div className="typo-eyebrow flex items-center gap-2">
              <Sparkles size={12} />
              <span>Simple, Transparent Plans</span>
            </div>
            <h2
              id="pricing-heading"
              className="typo-section-title text-neutral-950 dark:text-white"
            >
              Start creating free, then grow at your pace.
            </h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Creator Free is available right away. Paid Pro and Studio tiers are in commercial preview — register interest without entering a credit card.
            </p>
          </div>

          {/* Monthly / Yearly Billing Toggle */}
          <div className="inline-flex items-center p-1 rounded-2xl bg-neutral-200/80 dark:bg-[#111111] border border-neutral-300 dark:border-white/[0.08] self-start md:self-auto">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                billing === 'monthly'
                  ? 'bg-neutral-950 dark:bg-white text-white dark:text-black shadow-sm'
                  : 'text-neutral-700 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBilling('yearly')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                billing === 'yearly'
                  ? 'bg-neutral-950 dark:bg-white text-white dark:text-black shadow-sm'
                  : 'text-neutral-700 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              <span>Yearly Billing</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  billing === 'yearly'
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#DC2626]/15 text-[#DC2626] dark:text-[#EB3B2D]'
                }`}
              >
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* 3-Column Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PRICING_TIERS.map((tier) => {
            const isCurrent = Boolean(user) && activePlan === tier.id;
            const price =
              billing === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice;

            const buttonLabel = !user
              ? tier.guestCtaLabel
              : isCurrent
              ? 'Manage Plan'
              : tier.upgradeCtaLabel;

            return (
              <motion.div
                key={tier.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className={`relative rounded-3xl p-7 flex flex-col justify-between transition-colors ${
                  tier.popular
                    ? 'bg-white dark:bg-[#111115] border-2 border-[#DC2626]/70 shadow-[0_12px_40px_-15px_rgba(220,38,38,0.22)]'
                    : 'bg-white dark:bg-[#111115]/90 border border-neutral-200 dark:border-white/[0.08] hover:border-neutral-300 dark:hover:border-white/[0.16]'
                }`}
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 min-h-[36px] mb-3">
                    <h3 className="text-lg font-semibold text-neutral-950 dark:text-white tracking-tight whitespace-nowrap">
                      {tier.name}
                    </h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCurrent && (
                        <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800/60 text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                          Current Plan
                        </span>
                      )}
                      {tier.badge && (
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider whitespace-nowrap shrink-0 ${
                            tier.popular
                              ? 'bg-[#DC2626] text-white font-semibold'
                              : 'bg-neutral-100 dark:bg-[#17171C] border border-neutral-300 dark:border-white/[0.1] text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {tier.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Honest Availability Status Tag */}
                  <div className="mb-3">
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-neutral-100 dark:bg-white/[0.05] text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-white/[0.08]">
                      {tier.statusTag}
                    </span>
                  </div>

                  {/* Price Lockup */}
                  <div className="flex items-baseline gap-1.5 mb-2">
                    <span className="text-4xl sm:text-5xl font-bold tracking-tight text-neutral-950 dark:text-white">
                      ${price}
                    </span>
                    <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                      {price === 0
                        ? '/ forever'
                        : `/ month ${billing === 'yearly' ? '(billed annually)' : ''}`}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed mb-5">
                    {tier.description}
                  </p>

                  {/* Quota Pill */}
                  <div className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] flex items-center gap-2 text-[11px] font-mono text-neutral-700 dark:text-neutral-300 mb-6">
                    <Zap size={13} className="text-[#DC2626] dark:text-[#EB3B2D] shrink-0" />
                    <span>{tier.creditsLabel}</span>
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-3 text-xs text-neutral-700 dark:text-neutral-300 mb-8">
                    {tier.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <Check
                          size={14}
                          className="text-[#DC2626] dark:text-[#EB3B2D] shrink-0 mt-0.5"
                        />
                        <span className="leading-relaxed">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Button */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleSelectTier(tier)}
                    className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      isCurrent
                        ? 'bg-neutral-100 dark:bg-[#17171C] hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-950 dark:text-white border border-neutral-300 dark:border-white/[0.12]'
                        : tier.popular
                        ? 'bg-[#DC2626] hover:bg-red-700 text-white shadow-md'
                        : 'bg-neutral-950 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black'
                    }`}
                  >
                    <span>{buttonLabel}</span>
                    <ArrowRight size={14} />
                  </button>

                  {!user && tier.id === 'pro' && (
                    <button
                      type="button"
                      onClick={openLoginModal}
                      className="w-full text-center text-[11px] text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 transition-colors cursor-pointer"
                    >
                      Sign in to save your plan preference
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Plan Waitlist / Preview Interest Dialog */}
      <Dialog
        isOpen={!!selectedTierForModal}
        onClose={() => setSelectedTierForModal(null)}
        title={
          selectedTierForModal?.id === 'studio'
            ? `Join ${selectedTierForModal.name} Waitlist`
            : selectedTierForModal
            ? `Select ${selectedTierForModal.name} (Preview)`
            : 'Select Plan'
        }
        description={
          selectedTierForModal?.id === 'studio'
            ? 'Reserve your team spot for VIZRA Studio & Team onboarding. No account or payment card is required to join the waitlist.'
            : 'Save your workspace tier preference and join priority studio access. No payment card is collected or charged until commercial billing launches.'
        }
        badge={
          selectedTierForModal?.id === 'studio'
            ? `Team Waitlist · ${billing === 'yearly' ? 'Annual Rate' : 'Monthly Rate'}`
            : billing === 'yearly'
            ? 'Annual · 20% Off Preview'
            : 'Monthly Preview'
        }
        maxWidth="md"
      >
        {selectedTierForModal && (
          <form onSubmit={handleConfirmPlanActivation} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Layers size={16} className="text-[#DC2626] dark:text-[#EB3B2D]" />
                <div>
                  <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                    {selectedTierForModal.name}
                  </div>
                  <div className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400">
                    {selectedTierForModal.creditsLabel}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="text-base font-bold text-neutral-950 dark:text-white">
                  $
                  {billing === 'yearly'
                    ? selectedTierForModal.yearlyPrice
                    : selectedTierForModal.monthlyPrice}
                </span>
                <span className="text-[10px] font-mono text-neutral-500 block">
                  per month
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="upgrade-email"
                className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Workspace Email
              </label>
              <input
                id="upgrade-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="creator@studio.ai"
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs text-neutral-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="upgrade-workspace"
                className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Studio / Team Name (Optional)
              </label>
              <input
                id="upgrade-workspace"
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="My Creative Studio"
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] focus:outline-none text-xs text-neutral-950 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedTierForModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingUpgrade}
                className="flex-1 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Shield size={13} />
                <span>
                  {isSubmittingUpgrade
                    ? 'Submitting…'
                    : selectedTierForModal.id === 'studio'
                    ? 'Join Waitlist'
                    : 'Save Plan Preview'}
                </span>
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </section>
  );
};
