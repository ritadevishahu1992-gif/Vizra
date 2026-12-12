import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Shield,
  Sliders,
  RotateCcw,
  ArrowRight,
  ExternalLink,
  List,
  Trash2,
  AlertTriangle,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import {
  CookiePreferences,
  getSavedCookieConsent,
  openCookiePreferencesModal,
  commitCookieConsentDecision,
  CONSENT_EVENT_NAME,
  CURRENT_CONSENT_VERSION,
  CURRENT_POLICY_VERSION,
} from '../components/ui/CookieConsent';
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOC_LIST,
  resolveLegalDocKeyFromPath,
} from '../data/legalDocuments';

export const LegalPage: React.FC = () => {
  const location = useLocation();
  const activeKey = resolveLegalDocKeyFromPath(location.pathname);
  const doc = LEGAL_DOCUMENTS[activeKey];

  const [consentRecord, setConsentRecord] = useState<CookiePreferences | null>(() =>
    getSavedCookieConsent()
  );
  const [tocOpenMobile, setTocOpenMobile] = useState(false);

  useEffect(() => {
    const syncConsent = () => {
      setConsentRecord(getSavedCookieConsent());
    };
    window.addEventListener(CONSENT_EVENT_NAME, syncConsent);
    return () => window.removeEventListener(CONSENT_EVENT_NAME, syncConsent);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  const handleWithdrawDirectly = () => {
    const source =
      activeKey === 'advertising' ? 'Advertising Disclosure' : 'Cookie Policy Page';
    const updated = commitCookieConsentDecision({
      action: 'WITHDRAW',
      functional: false,
      personalization: false,
      analytics: false,
      advertising: false,
      marketing: false,
      source,
    });
    setConsentRecord(updated);
  };

  const modalSource =
    activeKey === 'advertising' ? 'Advertising Disclosure' : 'Cookie Policy Page';

  return (
    <PageLayout
      title={doc.seoTitle}
      description={doc.seoDescription}
      canonicalPath={doc.path}
    >
      {/* Header & Legal Documents Navigation */}
      <section className="pt-28 md:pt-32 pb-10 px-6 sm:px-10 lg:px-16 max-w-6xl mx-auto border-b border-neutral-200 dark:border-white/[0.08]">
        <div className="space-y-4">
          <div className="typo-eyebrow">{doc.eyebrow}</div>
          <h1 className="typo-page-title">{doc.title}</h1>
          <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 max-w-3xl leading-relaxed">
            {doc.summary}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 font-mono">
            <span>Effective: {doc.effectiveDate}</span>
            <span aria-hidden="true">·</span>
            <span>Last Updated: {doc.lastUpdated}</span>
            <span aria-hidden="true">·</span>
            <span>Policy v{CURRENT_POLICY_VERSION}</span>
            <span aria-hidden="true">·</span>
            <span>Consent Schema v{CURRENT_CONSENT_VERSION}</span>
          </div>
        </div>

        {/* Legal Document Switcher */}
        <nav
          aria-label="Legal documents navigation"
          className="mt-7 flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-neutral-100 dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08]"
        >
          {LEGAL_DOC_LIST.map((item) => {
            const isActive = item.key === activeKey;
            return (
              <Link
                key={item.key}
                to={item.path}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                  isActive
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-black font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                {item.shortLabel}
              </Link>
            );
          })}
        </nav>
      </section>

      {/* Main Content Grid: Sticky TOC + Document Body */}
      <section className="py-10 px-6 sm:px-10 lg:px-16 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Table of Contents Sidebar */}
          <aside
            aria-label="Table of contents"
            className="lg:col-span-3 lg:sticky lg:top-24"
          >
            <div className="rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] p-4 shadow-sm dark:shadow-none">
              <button
                type="button"
                onClick={() => setTocOpenMobile((prev) => !prev)}
                aria-expanded={tocOpenMobile}
                className="w-full flex items-center justify-between lg:cursor-default text-left"
              >
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-900 dark:text-white">
                  <List size={14} className="text-[#EB3B2D]" />
                  <span>Contents</span>
                </span>
                <span className="lg:hidden text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  {tocOpenMobile ? 'Hide' : 'Show'}
                </span>
              </button>

              <ol
                className={`mt-3 space-y-1.5 text-xs ${
                  tocOpenMobile ? 'block' : 'hidden lg:block'
                }`}
              >
                {doc.sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={() => setTocOpenMobile(false)}
                      className="block py-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors leading-snug"
                    >
                      <span className="font-mono text-[#EB3B2D] mr-1.5">
                        {sec.number}.
                      </span>
                      <span>{sec.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </aside>

          {/* Document Body */}
          <article className="lg:col-span-9 space-y-8">
            {/* Live Privacy & Cookie Controls Card */}
            {doc.showConsentControls && (
              <div className="p-5 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.1] shadow-sm dark:shadow-none space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Shield size={18} className="text-[#EB3B2D] mt-0.5 shrink-0" />
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                        Your Active Privacy &amp; Cookie Consent Status
                      </h2>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                        {consentRecord
                          ? `Saved on ${new Date(consentRecord.timestamp).toLocaleString()} (Policy v${consentRecord.policyVersion})${
                              consentRecord.withdrawnAt
                                ? ` · Withdrawn on ${new Date(consentRecord.withdrawnAt).toLocaleString()}`
                                : ''
                            }.`
                          : `No consent choice saved for Policy v${CURRENT_POLICY_VERSION} yet. All non-essential categories default to OFF.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openCookiePreferencesModal(modalSource)}
                      className="px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
                    >
                      <Sliders size={13} />
                      <span>Cookie Preferences</span>
                    </button>
                    {consentRecord && (
                      <button
                        type="button"
                        onClick={handleWithdrawDirectly}
                        className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] hover:bg-red-50 dark:hover:bg-red-950/40 border border-neutral-300 dark:border-white/[0.1] hover:border-[#EB3B2D]/50 text-xs font-medium text-neutral-800 dark:text-neutral-300 hover:text-red-700 dark:hover:text-[#EB3B2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D]"
                      >
                        <RotateCcw size={12} />
                        <span>Withdraw Optional Consent</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-neutral-200 dark:border-white/[0.06] text-xs">
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                    <div className="text-[10px] font-mono uppercase text-neutral-500">
                      Strictly Necessary
                    </div>
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                      <CheckCircle2 size={12} />
                      <span>Always On</span>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                    <div className="text-[10px] font-mono uppercase text-neutral-500">
                      Analytics
                    </div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        consentRecord?.analytics
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {consentRecord?.analytics ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                    <div className="text-[10px] font-mono uppercase text-neutral-500">
                      Advertising
                    </div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        consentRecord?.advertising
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {consentRecord?.advertising ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06]">
                    <div className="text-[10px] font-mono uppercase text-neutral-500">
                      Personalization
                    </div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        consentRecord?.personalization
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {consentRecord?.personalization ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Self-Service Deletion Card */}
            {doc.showDeletionQuickLink && (
              <div className="p-5 rounded-2xl bg-white dark:bg-[#111111] border border-[#EB3B2D]/30 shadow-sm dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Trash2 size={18} className="text-[#EB3B2D] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      Ready to Delete Your Account &amp; Data?
                    </h2>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                      Signed-in users can permanently delete their Supabase account, Cloud Firestore workspace, and server stores immediately inside Settings.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/settings"
                    className="px-4 py-2 rounded-xl bg-[#EB3B2D] hover:bg-[#DC2626] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open Account Settings</span>
                    <ArrowRight size={13} />
                  </Link>
                  <Link
                    to="/contact"
                    className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:text-black dark:hover:text-white text-xs font-medium transition-colors"
                  >
                    Manual Request
                  </Link>
                </div>
              </div>
            )}

            {/* Structured Legal Sections */}
            {doc.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 p-6 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] shadow-sm dark:shadow-none space-y-4"
              >
                <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-900 dark:text-white tracking-tight">
                  <span className="font-mono text-[#EB3B2D] mr-2">
                    {section.number}.
                  </span>
                  {section.title}
                </h2>

                <div className="space-y-3 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2.5 pl-5 list-disc text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed marker:text-[#EB3B2D]">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}

                {section.table && (
                  <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-white/[0.08]">
                    <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-neutral-100 dark:bg-white/[0.04] border-b border-neutral-200 dark:border-white/[0.08] text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                          {section.table.headers.map((header) => (
                            <th key={header} className="px-3.5 py-2.5">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                        {section.table.rows.map((row, rowIdx) => (
                          <tr key={rowIdx} className="text-neutral-700 dark:text-neutral-300 align-top">
                            {row.map((cell, cellIdx) => (
                              <td
                                key={cellIdx}
                                className={`px-3.5 py-2.5 leading-relaxed ${
                                  cellIdx === 0
                                    ? 'font-medium text-neutral-950 dark:text-white'
                                    : 'text-neutral-700 dark:text-neutral-300'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {section.callout && (
                  <div
                    className={`p-4 rounded-xl border text-xs leading-relaxed space-y-1 ${
                      section.callout.tone === 'warning'
                        ? 'bg-red-50 dark:bg-red-950/20 border-[#EB3B2D]/35 text-neutral-800 dark:text-neutral-200'
                        : 'bg-neutral-50 dark:bg-[#090909] border-neutral-200 dark:border-white/[0.1] text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-neutral-900 dark:text-white">
                      {section.callout.tone === 'warning' ? (
                        <AlertTriangle size={14} className="text-[#EB3B2D] shrink-0" />
                      ) : (
                        <Info size={14} className="text-[#EB3B2D] shrink-0" />
                      )}
                      <span>{section.callout.title}</span>
                    </div>
                    <p>{section.callout.body}</p>
                  </div>
                )}

                {section.links && section.links.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                    {section.links.map((link) =>
                      link.to ? (
                        <Link
                          key={link.label}
                          to={link.to}
                          className="inline-flex items-center gap-1 text-neutral-900 dark:text-white hover:text-[#EB3B2D] underline underline-offset-4 transition-colors"
                        >
                          <span>{link.label}</span>
                          <ArrowRight size={12} />
                        </Link>
                      ) : (
                        <a
                          key={link.label}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 transition-colors"
                        >
                          <span>{link.label}</span>
                          <ExternalLink size={11} />
                        </a>
                      )
                    )}
                  </div>
                )}
              </section>
            ))}

            {/* Bottom Related Compliance Links */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-white/[0.08] shadow-sm dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Questions, Privacy Requests &amp; Grievance Contact
                </h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Manage consent or submit authenticated data access, correction, or deletion requests inside Settings, or contact our team directly.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openCookiePreferencesModal(modalSource)}
                  className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:text-black dark:hover:text-white text-xs font-medium cursor-pointer transition-colors"
                >
                  Cookie Preferences
                </button>
                <Link
                  to="/settings"
                  className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#171717] hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:text-black dark:hover:text-white text-xs font-medium transition-colors"
                >
                  Privacy Request Center
                </Link>
                <Link
                  to="/contact"
                  className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-200 text-xs font-semibold transition-colors"
                >
                  Contact VIZRA
                </Link>
              </div>
            </div>
          </article>
        </div>
      </section>
    </PageLayout>
  );
};
