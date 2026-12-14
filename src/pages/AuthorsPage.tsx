import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Cpu,
  Instagram,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { getPublishedBlogSummaries } from '../data/blogSummaries';
import {
  ARTICLE_VERIFICATION_RECORDS,
  VIZRA_AI_RESEARCH_ASSISTANTS,
  VIZRA_HUMAN_EDITORS,
  type HumanApproverId,
} from '../data/editorialGovernance';

export const AuthorsPage: React.FC = () => {
  const { authorId } = useParams<{ authorId?: string }>();
  const normalizedId = (authorId || '').trim().toLowerCase() as HumanApproverId | '';
  const publishedPosts = useMemo(() => getPublishedBlogSummaries(), []);

  const selectedEditor =
    normalizedId === 'aditya' || normalizedId === 'anish'
      ? VIZRA_HUMAN_EDITORS[normalizedId]
      : null;

  // Invalid /authors/:unknown route
  if (authorId && !selectedEditor) {
    return (
      <PageLayout
        title="Author Profile Not Found — VIZRA Editorial"
        description="The requested editorial profile does not exist. Inspect VIZRA's verified editorial leadership and governance policy."
        canonicalPath={null}
        noindex={true}
      >
        <section className="pt-28 md:pt-36 pb-24 px-5 sm:px-8 lg:px-12 max-w-3xl mx-auto text-center space-y-5">
          <div className="typo-eyebrow">VIZRA Editorial Directory</div>
          <h1 className="typo-section-title text-neutral-950 dark:text-white">
            Editorial profile not found.
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            VIZRA lists only real human editors and verifiable editorial desk roles. Browse all verified editorial profiles below.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/authors"
              className="px-5 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs sm:text-sm inline-flex items-center gap-2"
            >
              <ArrowLeft size={14} />
              <span>View Editorial Directory</span>
            </Link>
            <Link
              to="/editorial-policy"
              className="px-5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/[0.14] text-neutral-900 dark:text-white text-xs sm:text-sm font-medium"
            >
              Read Editorial Policy
            </Link>
          </div>
        </section>
      </PageLayout>
    );
  }

  // Individual Human Editor Profile Page (/authors/aditya or /authors/anish)
  if (selectedEditor) {
    const directlyAttributedPosts = publishedPosts.filter((post) => {
      const rec = ARTICLE_VERIFICATION_RECORDS.find((r) => r.slug === post.slug);
      return Boolean(rec?.humanContributorsRecorded.includes(selectedEditor.id));
    });

    return (
      <PageLayout
        title={`${selectedEditor.name} — Editorial Profile & Responsibilities — VIZRA`}
        description={
          selectedEditor.id === 'aditya'
            ? 'Editorial profile for Aditya, Founder of VIZRA, covering product architecture, AI research editing, and joint final human editorial approval.'
            : 'Editorial profile for Anish, Co-Founder of VIZRA, covering technical accuracy review, QA collaboration, and joint final human editorial approval.'
        }
        canonicalPath={`/authors/${selectedEditor.slug}`}
      >
        <section className="pt-28 md:pt-36 pb-20 px-5 sm:px-8 lg:px-12 max-w-[1060px] mx-auto space-y-12">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.08] pb-4"
          >
            <Link
              to="/authors"
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
            >
              <ArrowLeft size={14} className="text-[#EB3B2D]" />
              <span>All VIZRA Editors &amp; Contributors</span>
            </Link>
            <Link
              to="/editorial-policy"
              className="text-xs font-mono text-[#EB3B2D] hover:underline"
            >
              Editorial Policy →
            </Link>
          </nav>

          {/* Profile Header */}
          <header className="space-y-4 max-w-3xl">
            <div className="typo-eyebrow">
              {selectedEditor.designation} · {selectedEditor.organization} ({selectedEditor.location})
            </div>
            <h1 className="typo-page-title text-neutral-950 dark:text-white">
              {selectedEditor.fullTitle}
            </h1>
            <p className="typo-body-lg text-neutral-600 dark:text-neutral-300">
              {selectedEditor.bio}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-mono text-neutral-600 dark:text-neutral-400">
              <span>Role: {selectedEditor.identity}</span>
              <a
                href={`mailto:${selectedEditor.editorialEmail}`}
                className="inline-flex items-center gap-1.5 text-neutral-900 dark:text-white hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
              >
                <Mail size={13} className="text-[#EB3B2D]" />
                <span>{selectedEditor.editorialEmail}</span>
              </a>
            </div>
          </header>

          {/* Verified Domain Expertise */}
          <div className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
              Verified Technical &amp; Editorial Credentials
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-neutral-700 dark:text-neutral-300">
              {selectedEditor.expertise.map((cred) => (
                <div key={cred} className="flex items-start gap-2.5">
                  <span className="mt-2 h-px w-2.5 bg-[#EB3B2D] shrink-0" />
                  <span>{cred}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Editorial Roles & Contribution Areas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-4">
              <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                Official Editorial Responsibilities
              </h2>
              <ul className="space-y-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                {selectedEditor.editorialRoles.map((role) => (
                  <li key={role} className="flex items-start gap-2.5">
                    <span className="mt-2 h-px w-2.5 bg-[#EB3B2D] shrink-0" />
                    <span>{role}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {selectedEditor.finalAuthorityNote}
              </p>
            </div>

            <div className="p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-4">
              <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                Verified Platform &amp; Technical Focus
              </h2>
              <ul className="space-y-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                {selectedEditor.contributionAreas.map((area) => (
                  <li key={area} className="flex items-start gap-2.5">
                    <span className="mt-2 h-px w-2.5 bg-[#EB3B2D] shrink-0" />
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap gap-4">
                {selectedEditor.publicProfiles.map((profile) =>
                  profile.external ? (
                    <a
                      key={profile.label}
                      href={profile.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#EB3B2D] transition-colors"
                    >
                      <Instagram size={13} className="text-[#EB3B2D]" />
                      <span>
                        {profile.label} {profile.handle ? `(${profile.handle})` : ''}
                      </span>
                      <ArrowUpRight size={12} />
                    </a>
                  ) : profile.href.startsWith('mailto:') ? (
                    <a
                      key={profile.label}
                      href={profile.href}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#EB3B2D] transition-colors"
                    >
                      <Mail size={13} className="text-[#EB3B2D]" />
                      <span>
                        {profile.label} ({profile.handle})
                      </span>
                    </a>
                  ) : (
                    <Link
                      key={profile.label}
                      to={profile.href}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#EB3B2D] transition-colors"
                    >
                      <span>{profile.label}</span>
                      <ArrowRight size={12} />
                    </Link>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Transparent Article Attribution Section */}
          <div className="p-6 sm:p-8 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
                Attributed Articles &amp; Editorial Oversight Scope
              </h2>
              <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">
                {directlyAttributedPosts.length} individual bylines recorded
              </span>
            </div>

            {directlyAttributedPosts.length > 0 ? (
              <div className="divide-y divide-neutral-200 dark:divide-white/[0.08]">
                {directlyAttributedPosts.map((post) => (
                  <Link
                    key={post.slug}
                    to={`/blog/${post.slug}`}
                    className="py-3 flex items-center justify-between gap-4 hover:text-[#EB3B2D] transition-colors"
                  >
                    <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      {post.title}
                    </span>
                    <ArrowRight size={14} className="shrink-0" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="space-y-4 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                <p>
                  No existing VIZRA Blog monograph is retroactively assigned to {selectedEditor.name}’s personal solo byline unless directly recorded. The {publishedPosts.length} published monographs currently carry attribution under{' '}
                  <strong className="text-neutral-900 dark:text-white">
                    VIZRA Editorial Research Desk
                  </strong>{' '}
                  and are governed under the{' '}
                  <Link
                    to="/editorial-policy"
                    className="text-[#EB3B2D] underline underline-offset-2"
                  >
                    human review &amp; dual-approval ledger
                  </Link>
                  , where {selectedEditor.name} serves as one of the two required human final approvers alongside{' '}
                  {selectedEditor.id === 'aditya' ? 'Anish' : 'Aditya'}.
                </p>
                <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-600 dark:text-neutral-400">
                    Selected VIZRA Monographs Under Joint Editorial Oversight
                  </div>
                  <div className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                    {publishedPosts.slice(0, 8).map((post) => (
                      <Link
                        key={post.slug}
                        to={`/blog/${post.slug}`}
                        className="py-2.5 flex items-center justify-between gap-4 hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
                      >
                        <span className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100">
                          {post.title}
                        </span>
                        <ArrowRight size={13} className="shrink-0 text-neutral-500 dark:text-neutral-400" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </PageLayout>
    );
  }

  // Main Authors & Editors Directory (/authors)
  const editors = Object.values(VIZRA_HUMAN_EDITORS);

  return (
    <PageLayout
      title="Authors, Editors & Technical Reviewers — VIZRA"
      description="Meet Aditya and Anish, VIZRA named human authors, technical editors, and peer reviewers governing every AI, machine learning, and technology guide."
      canonicalPath="/authors"
    >
      <section className="pt-28 md:pt-36 pb-14 px-5 sm:px-8 lg:px-12 max-w-[1160px] mx-auto border-b border-neutral-200 dark:border-white/[0.08]">
        <div className="max-w-3xl space-y-4">
          <div className="typo-eyebrow">Editorial Accountability · Human Governance</div>
          <h1 className="typo-page-title text-neutral-950 dark:text-white [text-wrap:balance]">
            Authors, Editors &amp; Technical Reviewers
          </h1>
          <p className="typo-body-lg text-neutral-600 dark:text-neutral-300 max-w-[66ch]">
            Every publication on VIZRA distinguishes clearly between human editorial responsibility and AI-assisted verification tools. Authorship and technical review are recorded strictly where actual contribution occurred.
          </p>
          <div className="pt-1">
            <Link
              to="/editorial-policy"
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#EB3B2D] hover:underline"
            >
              <ShieldCheck size={14} />
              <span>Inspect Complete Editorial &amp; Fact-Verification Policy</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </section>

      <section className="py-14 md:py-20 px-5 sm:px-8 lg:px-12 max-w-[1160px] mx-auto space-y-14">
        {/* Human Editorial Leadership */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {editors.map((editor, idx) => (
            <article
              key={editor.id}
              className="p-7 sm:p-8 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="text-xs font-mono text-[#EB3B2D] tabular-nums">
                  {String(idx + 1).padStart(2, '0')} · {editor.designation}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-950 dark:text-white">
                  {editor.name}
                </h2>
                <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                  {editor.identity} · {editor.organization} ({editor.location})
                </p>
                <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                  {editor.bio}
                </p>
                <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-600 dark:text-neutral-400">
                    Editorial Responsibilities
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                    {editor.editorialRoles.map((role) => (
                      <li key={role} className="flex items-start gap-2.5">
                        <span className="mt-2 h-px w-2 bg-[#EB3B2D] shrink-0" />
                        <span>{role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-3 border-t border-neutral-200 dark:border-white/[0.06] space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-600 dark:text-neutral-400">
                    Recent Monographs Under Oversight
                  </div>
                  <ul className="space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                    {publishedPosts.slice(idx * 3, idx * 3 + 3).map((post) => (
                      <li key={post.slug}>
                        <Link
                          to={`/blog/${post.slug}`}
                          className="hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors inline-flex items-center gap-1"
                        >
                          <span>{post.title}</span>
                          <ArrowRight size={11} className="shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/authors/${editor.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-display font-semibold text-neutral-950 dark:text-white hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
                >
                  <span>View {editor.name}’s Full Profile</span>
                  <ArrowRight size={14} />
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={`mailto:${editor.editorialEmail}`}
                    className="inline-flex items-center gap-1 text-xs font-mono text-neutral-600 dark:text-neutral-400 hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
                  >
                    <Mail size={12} className="text-[#EB3B2D]" />
                    <span>{editor.editorialEmail}</span>
                  </a>
                  {editor.publicProfiles.find((p) => p.external) && (
                    <a
                      href={editor.publicProfiles.find((p) => p.external)!.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-mono text-neutral-600 dark:text-neutral-400 hover:text-[#EB3B2D] dark:hover:text-[#FF6B5E] transition-colors"
                    >
                      <span>{editor.publicProfiles.find((p) => p.external)!.handle}</span>
                      <ArrowUpRight size={12} />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Institutional Desk Attribution & AI Assistant Boundary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#EB3B2D]">
              <Users size={14} />
              <span>VIZRA Editorial Research Desk</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              How Institutional Attribution Works
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              All {publishedPosts.length} baseline technical monographs are credited to{' '}
              <strong>VIZRA Editorial Research Desk</strong> rather than retroactively attributing individual human authorship without a verified per-article record.
            </p>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[#EB3B2D] hover:underline pt-1"
            >
              <BookOpen size={13} />
              <span>Browse Published Monographs</span>
            </Link>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111111] space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#EB3B2D]">
              <Cpu size={14} />
              <span>AI Research Assistance (Non-Authoritative)</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              AI Tools Never Hold Author Status or Approval Authority
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300">
              {VIZRA_AI_RESEARCH_ASSISTANTS.map((aiRole) => (
                <div
                  key={aiRole.id}
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090909] border border-neutral-200 dark:border-white/[0.06] space-y-1"
                >
                  <div className="font-display font-semibold text-neutral-950 dark:text-white">
                    {aiRole.name}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    {aiRole.intendedRole}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
