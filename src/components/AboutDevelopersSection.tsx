import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Instagram, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { VIZRA_HUMAN_EDITORS } from '../data/editorialGovernance';

export const AboutDevelopersSection: React.FC = () => {
  const founders = Object.values(VIZRA_HUMAN_EDITORS);

  return (
    <section
      id="developers"
      aria-labelledby="about-developers-heading"
      className="py-20 md:py-28 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-t border-neutral-200 dark:border-white/[0.06]"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
        <div className="max-w-2xl space-y-3">
          <div className="typo-eyebrow">Founders, Engineering &amp; Editorial Leadership</div>
          <h2
            id="about-developers-heading"
            className="typo-section-title text-neutral-950 dark:text-white [text-wrap:balance]"
          >
            The People Behind VIZRA
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            Verified human founders, software engineers, and joint final editorial approvers accountable for VIZRA AI Creative Studio and its published technical research.
          </p>
        </div>

        <p className="font-display text-sm sm:text-base font-medium tracking-tight text-neutral-800 dark:text-neutral-200 lg:text-right shrink-0">
          <span className="text-[#EB3B2D]">Two Minds.</span> One Vision. Building VIZRA.
        </p>
      </div>

      {/* Equal-Prominence Founder & Editorial Profile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        {founders.map((founder, index) => {
          const socialProfile = founder.publicProfiles.find((p) => p.external);
          return (
            <article
              key={founder.id}
              className="group relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] hover:border-[#EB3B2D]/45 p-7 sm:p-8 lg:p-9 transition-all duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
            >
              <div className="space-y-6">
                {/* Editorial Index, Full Credentials & Organization Metadata */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                    <span className="text-[#EB3B2D] font-semibold tabular-nums">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    <span className="text-[#EB3B2D] font-semibold tracking-wide">
                      {founder.designation}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white group-hover:text-[#EB3B2D] transition-colors duration-200">
                    <Link to={`/authors/${founder.slug}`} className="hover:underline underline-offset-4">
                      {founder.name}
                    </Link>
                  </h3>

                  <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {founder.identity} · {founder.organization} ({founder.location})
                  </p>
                </div>

                {/* Bio */}
                <p className="text-sm sm:text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300 max-w-[60ch]">
                  {founder.bio}
                </p>

                {/* Domain Expertise */}
                <div className="pt-5 border-t border-neutral-200 dark:border-white/[0.06] space-y-2.5">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Technical &amp; Editorial Credentials
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                    {founder.expertise.map((item) => (
                      <li key={item} className="flex items-start gap-3 leading-snug">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-px w-2.5 shrink-0 bg-[#EB3B2D]"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Core Responsibilities */}
                <div className="pt-5 border-t border-neutral-200 dark:border-white/[0.06] space-y-2.5">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Editorial &amp; Engineering Accountability
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                    {founder.contributionAreas.map((item) => (
                      <li key={item} className="flex items-start gap-3 leading-snug">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-px w-2.5 shrink-0 bg-neutral-400 dark:bg-neutral-600"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Verifiable Profile, Governance & Direct Contact Links */}
              <div className="mt-8 pt-5 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs sm:text-sm">
                <Link
                  to={`/authors/${founder.slug}`}
                  className="inline-flex items-center gap-1.5 font-display font-semibold text-neutral-950 dark:text-white hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
                >
                  <UserCheck size={14} className="text-[#EB3B2D] shrink-0" aria-hidden="true" />
                  <span>Full Author Profile</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>

                <a
                  href={`mailto:${founder.editorialEmail}`}
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-neutral-700 dark:text-neutral-300 hover:text-[#EB3B2D] dark:hover:text-white transition-colors"
                >
                  <Mail size={13} className="text-[#EB3B2D] shrink-0" aria-hidden="true" />
                  <span>{founder.editorialEmail}</span>
                </a>

                <Link
                  to="/editorial-policy"
                  className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
                >
                  <ShieldCheck size={13} className="text-[#EB3B2D] shrink-0" aria-hidden="true" />
                  <span>Editorial Policy</span>
                </Link>

                {socialProfile && (
                  <a
                    href={socialProfile.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${founder.name} on ${socialProfile.label} (${socialProfile.handle})`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#EB3B2D] dark:hover:text-white transition-colors"
                  >
                    <Instagram size={14} aria-hidden="true" className="text-[#EB3B2D] shrink-0" />
                    <span>{socialProfile.label}</span>
                    <span className="font-mono text-neutral-500 dark:text-neutral-400">
                      {socialProfile.handle}
                    </span>
                    <ArrowUpRight size={13} aria-hidden="true" className="shrink-0" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
