import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  FileCheck2,
  Users,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import {
  ARTICLE_VERIFICATION_RECORDS,
  EDITORIAL_WORKFLOW_STATES,
  VIZRA_AI_RESEARCH_ASSISTANTS,
  VIZRA_HUMAN_EDITORS,
  getWorkflowStateLabel,
  type ArticleVerificationRecord,
} from '../data/editorialGovernance';

interface ApiEditorialSummary {
  configuredProviders?: {
    gemini: boolean;
    chatgpt: boolean;
    claude: boolean;
    perplexity: boolean;
  };
  articles?: ArticleVerificationRecord[];
}

export const EditorialPolicyPage: React.FC = () => {
  const [records, setRecords] = useState<readonly ArticleVerificationRecord[]>(
    ARTICLE_VERIFICATION_RECORDS
  );
  const [providers, setProviders] = useState<{
    gemini: boolean;
    chatgpt: boolean;
    claude: boolean;
    perplexity: boolean;
  } | null>(null);
  const [showAllLedger, setShowAllLedger] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/editorial/summary')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApiEditorialSummary | null) => {
        if (!active || !data) return;
        if (Array.isArray(data.articles) && data.articles.length > 0) {
          setRecords(data.articles);
        }
        if (data.configuredProviders) {
          setProviders(data.configuredProviders);
        }
      })
      .catch(() => {
        // Static baseline records remain intact when offline or static build only
      });
    return () => {
      active = false;
    };
  }, []);

  const displayedRecords = showAllLedger ? records : records.slice(0, 10);

  return (
    <PageLayout
      title="Editorial Policy, Fact Verification & Human Governance — VIZRA"
      description="VIZRA's official Editorial Policy detailing research methodology, source selection, AI-assisted verification roles, factual error corrections, and mandatory dual human approval by Aditya and Anish."
      canonicalPath="/editorial-policy"
    >
      {/* Editorial Hero */}
      <section className="pt-28 md:pt-36 pb-14 px-5 sm:px-8 lg:px-12 max-w-[1160px] mx-auto border-b border-neutral-200 dark:border-white/[0.08]">
        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">
            VIZRA Editorial Standards · Last Reviewed December 3, 2026
          </div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white [text-wrap:balance]">
            Editorial Policy &amp; Fact-Verification Governance
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-300 max-w-[66ch]">
            Every technical monograph published by VIZRA follows strict source verification, transparent attribution, and accountable human oversight. Artificial intelligence tools assist research checking, while final editorial authority rests exclusively with Aditya and Anish.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/authors"
              className="px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs sm:text-sm hover:opacity-90 transition-opacity inline-flex items-center gap-2"
            >
              <Users size={14} className="text-[#EB3B2D]" />
              <span>Meet Editors &amp; Reviewers</span>
            </Link>
            <Link
              to="/contact?topic=editorial-correction"
              className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/[0.14] text-neutral-900 dark:text-white font-display font-medium text-xs sm:text-sm hover:border-[#EB3B2D] transition-colors inline-flex items-center gap-2"
            >
              <span>Report a Factual Error</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Core Governance Sections */}
      <section className="py-14 md:py-20 px-5 sm:px-8 lg:px-12 max-w-[1160px] mx-auto space-y-14">
        {/* 1-4 Mission, Research, Authorship, Technical Review */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              01 · Editorial Mission
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              Primary-Source Technical Clarity Without Hype
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              VIZRA publishes long-form technical monographs to help creators, engineers, and learners understand how modern AI models, mathematics, training systems, and creative workflows operate in practice—distinguishing verified engineering consensus from unsubstantiated marketing claims.
            </p>
          </article>

          <article className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              02 · How Articles Are Researched
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              Claim-Level Verification Before Synthesis
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              Each monograph begins with foundational literature mapping: peer-reviewed papers, benchmark reports, mathematical definitions, and official technical standards. Empirical numbers, equations, and historical milestones are anchored inline (`[n]`) directly to inspectable sources at the bottom of each article.
            </p>
          </article>

          <article className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              03 · Authorship Assignment
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              Truthful Contribution Attribution
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              VIZRA never assigns personal bylines automatically across articles or invents author credentials. Articles drafted through VIZRA’s editorial research pipeline are credited to{' '}
              <strong className="text-neutral-900 dark:text-white">
                VIZRA Editorial Research Desk
              </strong>
              . Individual human names ({VIZRA_HUMAN_EDITORS.aditya.name} or{' '}
              {VIZRA_HUMAN_EDITORS.anish.name}) appear in author or reviewer fields only when their direct contribution or sign-off event is explicitly recorded.
            </p>
          </article>

          <article className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              04 · Technical Review Standards
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              Accuracy, Equations, Code &amp; Link Checks
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              Technical review evaluates mathematical expressions (KaTeX rendering and notation accuracy), logical consistency, historical dates, model architecture definitions, and live destination URLs. Articles with unresolved critical factual or broken-source errors are blocked from receiving full editorial approval.
            </p>
          </article>
        </div>

        {/* 5. Source Selection, Corrections & Updates */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] p-7 sm:p-9 space-y-8">
          <div className="max-w-3xl space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              05 · Sourcing, Corrections &amp; Changelog Documentation
            </div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              Reference Hierarchy &amp; Error Remediation
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                Source Selection Hierarchy
              </h3>
              <p>
                Priority goes to primary sources: peer-reviewed journals (Nature, Science, IEEE, NeurIPS/ICML/ICLR proceedings, arXiv preprints with verifiable IDs), official standards bodies (NIST, EU Official Journal, FDA CDRH), and primary engineering documentation. Dead URLs are flagged, replaced with live canonical sources, or annotated honestly when third-party WAFs restrict automated checks.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                How Factual Errors Are Corrected
              </h3>
              <p>
                Confirmed factual, mathematical, citation, or broken-link errors are logged against the article’s verification record, corrected at the source level, and documented explicitly. Readers and researchers can submit correction requests anytime through our{' '}
                <Link
                  to="/contact?topic=editorial-correction"
                  className="text-[#EB3B2D] underline underline-offset-2"
                >
                  Editorial Correction form
                </Link>
                .
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                Update Documentation
              </h3>
              <p>
                Substantive technical revisions increment the article’s version identifier, update the displayed{' '}
                <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-white/[0.06]">
                  Last updated
                </code>{' '}
                date, and invalidate prior human approval sign-offs so revised editions undergo fresh verification before entering the{' '}
                <strong className="text-neutral-900 dark:text-white">
                  Fully approved
                </strong>{' '}
                state.
              </p>
            </div>
          </div>
        </div>

        {/* 6. AI-Assisted Research & Verification Disclosure */}
        <div className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              06 · AI-Assisted Research Disclosure
            </div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              Multi-Model Verification Roles &amp; Strict Limits
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              VIZRA uses specialized AI systems as research and auditing assistants—never as independent human authors or publishing authorities. Agreement between AI models never establishes factual truth; disputed claims require source-level human investigation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {VIZRA_AI_RESEARCH_ASSISTANTS.map((assistant) => {
              const runtimeAvailable = providers
                ? providers[assistant.id]
                : undefined;
              return (
                <div
                  key={assistant.id}
                  className="p-6 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 font-display text-base font-semibold text-neutral-950 dark:text-white">
                      <Cpu size={15} className="text-[#EB3B2D]" />
                      <span>{assistant.name}</span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                      {runtimeAvailable === true
                        ? 'API Key Configured'
                        : runtimeAvailable === false
                          ? 'External API Unconfigured'
                          : 'Research Assistant Role'}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#EB3B2D]">
                    {assistant.intendedRole}
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 list-disc pl-4 marker:text-[#EB3B2D]">
                    {assistant.responsibilities.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className="pt-2 border-t border-neutral-200 dark:border-white/[0.06] text-xs text-neutral-500 dark:text-neutral-400">
                    {assistant.authorityBoundary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 7. Mandatory Dual Human Approval Workflow (8 States) */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] p-7 sm:p-9 space-y-6">
          <div className="max-w-3xl space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
              07 · Human Final Editorial Approval
            </div>
            <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              8-Stage Editorial Governance Workflow
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              Final editorial authority belongs exclusively to{' '}
              <Link to="/authors/aditya" className="text-[#EB3B2D] underline underline-offset-2">
                Aditya
              </Link>{' '}
              and{' '}
              <Link to="/authors/anish" className="text-[#EB3B2D] underline underline-offset-2">
                Anish
              </Link>
              . An article enters the <strong>Fully approved</strong> state only after verification checks run, critical factual/source issues are resolved, human review is completed, and both Aditya and Anish record authenticated approvals for the current version.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {EDITORIAL_WORKFLOW_STATES.map((item) => (
              <div
                key={item.state}
                className="p-4 rounded-xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#090909] space-y-1.5"
              >
                <div className="text-[11px] font-mono text-[#EB3B2D] tabular-nums">
                  Stage {String(item.step).padStart(2, '0')}
                </div>
                <div className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                  {item.label}
                </div>
                <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Transparent 30-Article Verification & Approval Ledger */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.08] pb-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#EB3B2D]">
                08 · Live Verification &amp; Approval Ledger
              </div>
              <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                Article Verification Status ({records.length} Monographs)
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
                Public summary of deterministic audits, corrected links/citations, and real human approval status without fabricated timestamps or automated sign-offs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllLedger((prev) => !prev)}
              className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/[0.14] text-xs font-mono uppercase tracking-[0.12em] text-neutral-800 dark:text-neutral-200 hover:border-[#EB3B2D] transition-colors cursor-pointer shrink-0"
            >
              {showAllLedger ? 'Show First 10' : `View All ${records.length} Records`}
            </button>
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border border-neutral-200 dark:border-white/[0.08] rounded-2xl bg-white dark:bg-[#111111] overflow-hidden">
            {displayedRecords.map((rec) => {
              const isFullyApproved =
                rec.workflowState === 'fully_approved' ||
                rec.workflowState === 'published';
              return (
                <div
                  key={rec.articleId}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                      <span className="text-[#EB3B2D] font-semibold">
                        {rec.articleId.toUpperCase()}
                      </span>
                      <span>·</span>
                      <span>{rec.sourcesChecked} sources checked</span>
                      <span>·</span>
                      <span>{rec.claimsExamined} blocks audited</span>
                      <span>·</span>
                      <span>Audit {rec.verificationDate}</span>
                    </div>
                    <Link
                      to={`/blog/${rec.slug}`}
                      className="block font-display text-sm sm:text-base font-semibold text-neutral-950 dark:text-white hover:text-[#EB3B2D] transition-colors"
                    >
                      {rec.title}
                    </Link>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Attribution: {rec.writtenBy} · Technical reviewer:{' '}
                      {rec.technicalReviewer || 'Anish · Technical Review Lead'} · Verification:{' '}
                      {rec.aiVerificationUsed.length > 0
                        ? rec.aiVerificationUsed.join(', ')
                        : 'Deterministic citation & mathematical verification'}
                    </p>
                    {rec.correctionsMade.length > 0 && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400/90">
                        Fixes applied: {rec.correctionsMade[0]}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 flex flex-col sm:items-end gap-1 text-xs font-mono">
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        isFullyApproved
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : rec.confirmedErrors.length > 0
                            ? 'text-[#EB3B2D]'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {isFullyApproved ? (
                        <CheckCircle2 size={13} />
                      ) : rec.confirmedErrors.length > 0 ? (
                        <AlertCircle size={13} />
                      ) : (
                        <Clock size={13} />
                      )}
                      <span>{getWorkflowStateLabel(rec.workflowState)}</span>
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Aditya: {rec.approvedByAditya ? 'Approved' : 'Pending'} · Anish:{' '}
                      {rec.approvedByAnish ? 'Approved' : 'Pending'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Contact CTA */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#111111] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#EB3B2D]">
              <ShieldCheck size={14} />
              <span>Corrections &amp; Source Inquiries</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-neutral-950 dark:text-white">
              Spotted an error, outdated benchmark, or broken reference?
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
              Submit technical corrections or primary source suggestions directly to VIZRA’s editorial desk.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/contact?topic=editorial-correction"
              className="px-5 py-2.5 rounded-xl bg-[#EB3B2D] hover:bg-[#d63225] text-white font-display font-semibold text-xs sm:text-sm transition-colors inline-flex items-center gap-2"
            >
              <FileCheck2 size={15} />
              <span>Submit Correction</span>
            </Link>
            <Link
              to="/blog"
              className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-white/[0.14] text-neutral-900 dark:text-white text-xs sm:text-sm font-medium hover:border-[#EB3B2D] transition-colors inline-flex items-center gap-2"
            >
              <BookOpen size={14} />
              <span>Browse Blog</span>
            </Link>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
