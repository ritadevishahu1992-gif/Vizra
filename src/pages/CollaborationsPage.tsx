import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Layers,
  Send,
  Users,
  Building2,
  Handshake,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import {
  COLLABORATION_PROGRAMS,
  COLLABORATION_TRACKS,
  type CollaborationStatus,
} from '../data/collaborationsData';
import heroStudioImg from '../assets/images/collab_hero_studio_1796911863006.jpg';
import chatgptWorkflowImg from '../assets/images/collab_chatgpt_workflow_1796911862328.jpg';

type FilterStatus = 'all' | CollaborationStatus;

const FILTER_OPTIONS: { id: FilterStatus; label: string }[] = [
  { id: 'all', label: 'All Collaborations' },
  { id: 'running', label: 'Running Now' },
  { id: 'active-integration', label: 'Active Integrations' },
  { id: 'open-program', label: 'Open Programs' },
];

export const CollaborationsPage: React.FC = () => {
  const flagship = useMemo(
    () => COLLABORATION_PROGRAMS.find((item) => item.isFlagship) || COLLABORATION_PROGRAMS[0],
    []
  );

  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(
    flagship.workflows?.[0]?.id || 'storyboard'
  );
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(flagship.id);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [workflowImgFailed, setWorkflowImgFailed] = useState(false);

  // Live partnership proposal form state (wired to POST /api/contact with topic: 'partnership')
  const [partnerName, setPartnerName] = useState('');
  const [organization, setOrganization] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<string>(COLLABORATION_TRACKS[0].id);
  const [userValueProposal, setUserValueProposal] = useState('');
  const [vizraValueProposal, setVizraValueProposal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activeWorkflow = useMemo(() => {
    const workflows = flagship.workflows || [];
    return workflows.find((w) => w.id === activeWorkflowId) || workflows[0];
  }, [flagship, activeWorkflowId]);

  const filteredPrograms = useMemo(() => {
    if (statusFilter === 'all') return COLLABORATION_PROGRAMS;
    return COLLABORATION_PROGRAMS.filter((item) => item.status === statusFilter);
  }, [statusFilter]);

  const activeDirectoryProgram = useMemo(() => {
    return (
      filteredPrograms.find((p) => p.id === selectedProgramId) ||
      filteredPrograms[0] ||
      COLLABORATION_PROGRAMS[0]
    );
  }, [filteredPrograms, selectedProgramId]);

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || partnerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!organization.trim() || organization.trim().length < 2) {
      setFormError('Please enter your company, platform, or studio name.');
      return;
    }
    if (!workEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail.trim())) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (userValueProposal.trim().length < 12) {
      setFormError('Please describe what users will get from this collaboration (at least 12 characters).');
      return;
    }
    if (vizraValueProposal.trim().length < 12) {
      setFormError('Please describe what VIZRA will get and the mutual goals (at least 12 characters).');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const composedMessage = [
        `[Collaboration Track: ${selectedTrack}]`,
        `[Organization: ${organization.trim()}]`,
        `What Users Will Get: ${userValueProposal.trim()}`,
        `What VIZRA Will Get: ${vizraValueProposal.trim()}`,
      ].join('\n');

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: partnerName.trim(),
          email: workEmail.trim(),
          topic: 'partnership',
          message: composedMessage,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(
          data?.error?.message ||
            'Unable to submit your collaboration proposal right now. Please check all fields and try again.'
        );
        setSubmitting(false);
        return;
      }

      setSubmittedId(data?.submissionId || 'Logged');
    } catch {
      setFormError('Network error while submitting your proposal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageLayout
      title="Collaborations & Running Partnerships — VIZRA AI Creative Studio"
      description="Explore VIZRA’s running collaborations including VIZRA × ChatGPT, with transparent breakdowns of the features users get and the strategic features VIZRA gets in every partnership."
      canonicalPath="/collaborations"
    >
      {/* 1. Hero Section — Balanced 2-Column Split + Full-Width Summary Strip */}
      <section className="pt-28 md:pt-36 pb-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-6"
        >
          <Link to="/" className="hover:text-neutral-950 dark:hover:text-white transition-colors">
            Home
          </Link>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="text-neutral-950 dark:text-neutral-200">Collaborations</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <span className="font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
                VIZRA Collaborations
              </span>
              <span aria-hidden="true">·</span>
              <span>Active Ecosystem Programs</span>
              <span aria-hidden="true">·</span>
              <span>Transparent Mutual Value</span>
            </div>

            <h1 className="typo-page-title text-neutral-950 dark:text-white">
              Where VIZRA’s running collaborations{' '}
              <span className="font-instrument-serif italic font-normal text-neutral-700 dark:text-neutral-200">
                create shared value.
              </span>
            </h1>

            <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
              Every VIZRA collaboration—from our running workflow collaboration with ChatGPT to our
              multi-provider model integrations—publishes both sides of the partnership openly: the
              exact features users get, and the exact capabilities and growth VIZRA gets in return.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href="#propose-collaboration"
                className="px-6 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>Propose a Collaboration</span>
                <ArrowRight size={15} className="text-[#EB3B2D] dark:text-[#DC2626]" />
              </a>
              <a
                href="#chatgpt-collab"
                className="px-5 py-3 rounded-xl bg-white dark:bg-[#111114] border border-neutral-200 dark:border-white/[0.1] hover:border-neutral-400 dark:hover:border-white/[0.22] text-sm font-medium text-neutral-800 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>Inspect VIZRA × ChatGPT</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-white/[0.08] bg-neutral-900">
              {!heroImgFailed ? (
                <img
                  src={heroStudioImg}
                  alt="Architectural view of VIZRA collaboration studio glass monoliths representing dual-platform creative workflows"
                  width={1280}
                  height={800}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-[#15151a] to-[#231214] flex flex-col items-center justify-center p-8 text-center">
                  <Handshake size={32} className="text-[#EB3B2D] mb-3" />
                  <span className="font-display text-sm font-semibold text-white">
                    VIZRA Ecosystem Collaborations
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-6">
                <div className="text-xs text-neutral-300 flex items-center gap-2">
                  <span>Featured Running Collab</span>
                  <span aria-hidden="true">·</span>
                  <span>ChatGPT × Omnia 1.0</span>
                </div>
                <p className="font-display text-base sm:text-lg font-semibold text-white mt-1">
                  Conversational Ideation Meets Persistent Creative Execution
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Quantitative Summary Row Below Hero Split */}
        <div className="mt-12 pt-8 border-t border-neutral-200 dark:border-white/[0.06] grid grid-cols-2 lg:grid-cols-4 gap-6 tabular-nums">
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Flagship Running Collab
            </div>
            <div className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              VIZRA × ChatGPT
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Active workflow &amp; template collaboration
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Documented Programs
            </div>
            <div className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              {COLLABORATION_PROGRAMS.length} Active Tracks
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Running collabs, model networks &amp; studios
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              User Feature Guarantees
            </div>
            <div className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              100% Transparent
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Clear deliverables before you connect
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Partner Review SLA
            </div>
            <div className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              &lt; 24 Hours
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Direct review by VIZRA founders desk
            </p>
          </div>
        </div>
      </section>

      {/* 2. Flagship Running Collaboration Spotlight: VIZRA × ChatGPT */}
      <section
        id="chatgpt-collab"
        className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]"
      >
        {/* Flagship Header & Context */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-12">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">
                {flagship.statusLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{flagship.category}</span>
              <span aria-hidden="true">·</span>
              <span>{flagship.startedLabel}</span>
            </div>

            <h2 className="typo-section-title text-neutral-950 dark:text-white">
              {flagship.title}: Mutual Feature Breakdown
            </h2>

            <p className="typo-body-lg text-neutral-600 dark:text-neutral-400">
              {flagship.summary}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-white/[0.08] bg-neutral-900">
              {!workflowImgFailed ? (
                <img
                  src={chatgptWorkflowImg}
                  alt="Precision geometric optical glass prisms and aluminum modules illustrating ChatGPT to VIZRA workflow alignment"
                  width={1280}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setWorkflowImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-neutral-900 to-[#1a1214] flex items-center justify-center p-6">
                  <span className="font-display text-sm font-semibold text-white">
                    VIZRA × ChatGPT Workflow Engine
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-5">
                <div className="text-xs text-neutral-200">
                  Mutual Exchange Architecture · Users + VIZRA Platform
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Core Dual-Column Feature Breakdown: What Users Get vs What We Get */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-white/[0.08]">
            {/* Left Column: What Users Get */}
            <div className="p-6 sm:p-8 lg:p-10 space-y-6">
              <div className="pb-5 border-b border-neutral-200 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Users size={15} aria-hidden="true" />
                    <span>For Creators, Teams &amp; Builders</span>
                  </div>
                  <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                    {flagship.userFeatures.length} User Features
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white">
                  What Users Get
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Direct capabilities unlocked for anyone combining ChatGPT with VIZRA’s creative
                  workspace.
                </p>
              </div>

              <div className="divide-y divide-neutral-200/80 dark:divide-white/[0.06]">
                {flagship.userFeatures.map((feat) => (
                  <div key={feat.id} className="py-5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                        <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 mr-2 tabular-nums">
                          {feat.index}.
                        </span>
                        {feat.title}
                      </h4>
                    </div>
                    <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {feat.description}
                    </p>
                    <div className="pt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      Deliverable: <span className="text-neutral-800 dark:text-neutral-200 font-medium">{feat.deliverable}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: What We Get (VIZRA) */}
            <div className="p-6 sm:p-8 lg:p-10 space-y-6 bg-neutral-50/70 dark:bg-[#0D0D10]">
              <div className="pb-5 border-b border-neutral-200 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
                    <Building2 size={15} aria-hidden="true" />
                    <span>For VIZRA Studio &amp; Platform Growth</span>
                  </div>
                  <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                    {flagship.vizraFeatures.length} Platform Gains
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white">
                  What We Get (VIZRA)
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  How this running collaboration strengthens VIZRA’s product roadmap, distribution,
                  and studio ecosystem.
                </p>
              </div>

              <div className="divide-y divide-neutral-200/80 dark:divide-white/[0.06]">
                {flagship.vizraFeatures.map((feat) => (
                  <div key={feat.id} className="py-5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                        <span className="font-mono text-xs text-[#C81E1E] dark:text-[#FF6B5E] mr-2 tabular-nums">
                          {feat.index}.
                        </span>
                        {feat.title}
                      </h4>
                    </div>
                    <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {feat.description}
                    </p>
                    <div className="pt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      Strategic Outcome:{' '}
                      <span className="text-neutral-800 dark:text-neutral-200 font-medium">
                        {feat.deliverable}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Running Workflow Walkthrough */}
        {flagship.workflows && activeWorkflow && (
          <div className="mt-12 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
                  How the Running Collab Works in Practice
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white">
                  Interactive ChatGPT → VIZRA Workflow Handoff
                </h3>
              </div>

              {/* Functional Segmented Workflow Switcher */}
              <div
                role="tablist"
                aria-label="Select a ChatGPT to VIZRA workflow"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-[#141418] border border-neutral-200 dark:border-white/[0.08]"
              >
                {flagship.workflows.map((wf) => {
                  const isActive = wf.id === activeWorkflow.id;
                  return (
                    <button
                      key={wf.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveWorkflowId(wf.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                        isActive
                          ? 'bg-white dark:bg-[#23232A] text-neutral-950 dark:text-white shadow-sm'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                      }`}
                    >
                      {wf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-white/[0.06]">
                <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-2">
                  <span className="font-semibold text-neutral-950 dark:text-white">
                    {activeWorkflow.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeWorkflow.scenario}</span>
                </div>
                <Link
                  to={activeWorkflow.actionPath}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <span>{activeWorkflow.actionLabel}</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                    Step 01 · Inside ChatGPT
                  </div>
                  <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {activeWorkflow.partnerStageTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {activeWorkflow.partnerStageDetail}
                  </p>
                </div>

                <div className="space-y-2 md:border-l md:border-neutral-200 md:dark:border-white/[0.06] md:pl-8">
                  <div className="text-xs font-mono text-[#C81E1E] dark:text-[#FF6B5E]">
                    Step 02 · Inside VIZRA Omnia 1.0
                  </div>
                  <h4 className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {activeWorkflow.vizraStageTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {activeWorkflow.vizraStageDetail}
                  </p>
                </div>
              </div>

              <div className="pt-5 border-t border-neutral-200 dark:border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
                <div className="space-y-1">
                  <div className="font-display font-semibold text-emerald-700 dark:text-emerald-400">
                    Result for the User
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {activeWorkflow.userOutcome}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="font-display font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">
                    Result for VIZRA
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {activeWorkflow.vizraOutcome}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. All VIZRA Collaborations Interactive Directory */}
      <section
        id="collaboration-directory"
        className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-2.5">
            <div className="text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
              Collaboration Directory
            </div>
            <h2 className="typo-section-title text-neutral-950 dark:text-white">
              All VIZRA Collaborations &amp; Ecosystem Programs
            </h2>
            <p className="typo-body text-neutral-600 dark:text-neutral-400">
              Filter by collaboration status and select any partner to inspect the side-by-side
              breakdown of user features and VIZRA platform benefits.
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-[#141418] border border-neutral-200 dark:border-white/[0.08] self-start">
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                    active
                      ? 'bg-white dark:bg-[#23232A] text-neutral-950 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Master-Detail Collaboration Explorer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Selector Column */}
          <div className="lg:col-span-4 space-y-2.5">
            {filteredPrograms.map((program) => {
              const isSelected = activeDirectoryProgram.id === program.id;
              return (
                <button
                  key={program.id}
                  type="button"
                  onClick={() => setSelectedProgramId(program.id)}
                  className={`w-full text-left p-5 rounded-2xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                    isSelected
                      ? 'bg-white dark:bg-[#141418] border-neutral-900 dark:border-white/30'
                      : 'bg-white/60 dark:bg-[#101013] border-neutral-200 dark:border-white/[0.07] hover:border-neutral-400 dark:hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                    <span
                      className={
                        program.status === 'running'
                          ? 'font-semibold text-[#C81E1E] dark:text-[#FF6B5E]'
                          : 'font-medium text-neutral-700 dark:text-neutral-300'
                      }
                    >
                      {program.statusLabel}
                    </span>
                    <span className="font-mono tabular-nums">
                      {program.userFeatures.length} + {program.vizraFeatures.length}
                    </span>
                  </div>
                  <div className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                    {program.title}
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 line-clamp-2 leading-relaxed">
                    {program.category}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Detailed Mutual Value Inspector */}
          <div className="lg:col-span-8 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-6 sm:p-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-white/[0.06]">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="font-semibold text-[#C81E1E] dark:text-[#FF6B5E]">
                    {activeDirectoryProgram.statusLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDirectoryProgram.startedLabel}</span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                  {activeDirectoryProgram.title}
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
                  {activeDirectoryProgram.headline}
                </p>
              </div>

              {activeDirectoryProgram.accessPath.startsWith('#') ? (
                <a
                  href={activeDirectoryProgram.accessPath}
                  className="px-4 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
                >
                  <span>{activeDirectoryProgram.accessLabel}</span>
                  <ArrowRight size={13} />
                </a>
              ) : (
                <Link
                  to={activeDirectoryProgram.accessPath}
                  className="px-4 py-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
                >
                  <span>{activeDirectoryProgram.accessLabel}</span>
                  <ArrowUpRight size={13} />
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Selected Collab: User Features */}
              <div className="space-y-4">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  What Users Get
                </div>
                <ul className="space-y-4">
                  {activeDirectoryProgram.userFeatures.map((item) => (
                    <li
                      key={item.id}
                      className="pb-4 last:pb-0 border-b last:border-b-0 border-neutral-200/70 dark:border-white/[0.06] space-y-1"
                    >
                      <div className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                        {item.index}. {item.title}
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {item.description}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Selected Collab: VIZRA Platform Features */}
              <div className="space-y-4 md:border-l md:border-neutral-200 md:dark:border-white/[0.06] md:pl-8">
                <div className="text-xs font-semibold text-[#C81E1E] dark:text-[#FF6B5E] uppercase tracking-wider">
                  What We Get (VIZRA)
                </div>
                <ul className="space-y-4">
                  {activeDirectoryProgram.vizraFeatures.map((item) => (
                    <li
                      key={item.id}
                      className="pb-4 last:pb-0 border-b last:border-b-0 border-neutral-200/70 dark:border-white/[0.06] space-y-1"
                    >
                      <div className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                        {item.index}. {item.title}
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {item.description}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Side-by-Side Value Exchange Matrix Table */}
      <section className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-neutral-200 dark:border-white/[0.06]">
        <div className="max-w-2xl mb-8 space-y-2.5">
          <div className="text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
            At-a-Glance Summary
          </div>
          <h2 className="typo-section-title text-neutral-950 dark:text-white">
            Mutual Value Exchange Matrix
          </h2>
          <p className="typo-body text-neutral-600 dark:text-neutral-400">
            A direct comparison of what users gain and what VIZRA gains across every active and open
            collaboration program.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#0C0C0F] text-neutral-600 dark:text-neutral-400">
                  <th scope="col" className="py-3.5 px-5 font-display font-semibold">
                    Collaboration
                  </th>
                  <th scope="col" className="py-3.5 px-5 font-display font-semibold">
                    Status
                  </th>
                  <th scope="col" className="py-3.5 px-5 font-display font-semibold">
                    Key Features Users Get
                  </th>
                  <th scope="col" className="py-3.5 px-5 font-display font-semibold">
                    Key Features We Get (VIZRA)
                  </th>
                  <th scope="col" className="py-3.5 px-5 font-display font-semibold text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                {COLLABORATION_PROGRAMS.map((collab) => (
                  <tr
                    key={collab.id}
                    className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <th
                      scope="row"
                      className="py-4 px-5 font-display font-semibold text-neutral-950 dark:text-white whitespace-nowrap"
                    >
                      {collab.title}
                    </th>
                    <td className="py-4 px-5 text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                      {collab.statusLabel}
                    </td>
                    <td className="py-4 px-5 text-neutral-600 dark:text-neutral-400 max-w-xs leading-relaxed">
                      {collab.userFeatures
                        .slice(0, 2)
                        .map((f) => f.title)
                        .join(' · ')}
                    </td>
                    <td className="py-4 px-5 text-neutral-600 dark:text-neutral-400 max-w-xs leading-relaxed">
                      {collab.vizraFeatures
                        .slice(0, 2)
                        .map((f) => f.title)
                        .join(' · ')}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('all');
                          setSelectedProgramId(collab.id);
                          const target = document.getElementById(
                            collab.isFlagship ? 'chatgpt-collab' : 'collaboration-directory'
                          );
                          if (target) {
                            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }
                        }}
                        className="text-xs font-semibold text-[#C81E1E] dark:text-[#FF6B5E] hover:underline underline-offset-4 cursor-pointer"
                      >
                        {collab.isFlagship ? 'View Breakdown' : 'Inspect Details'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. Live Partnership & Collaboration Proposal Form */}
      <section
        id="propose-collaboration"
        className="py-16 md:py-24 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Guidance Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
                Start a Collaboration
              </div>
              <h2 className="typo-section-title text-neutral-950 dark:text-white">
                Build the next VIZRA collaboration with us.
              </h2>
              <p className="typo-body text-neutral-600 dark:text-neutral-400">
                Whether you represent an AI platform, model provider, developer tool, or independent
                creative studio, pitch a collaboration with clear mutual outcomes—what users will
                receive and how both platforms benefit.
              </p>
            </div>

            <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.06] space-y-4">
              <div className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
                How We Evaluate Proposals
              </div>
              <ol className="space-y-3 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                <li>
                  <span className="font-mono text-xs text-[#C81E1E] dark:text-[#FF6B5E] mr-2">
                    01.
                  </span>
                  <strong className="text-neutral-950 dark:text-white font-medium">
                    Clear User Value First:
                  </strong>{' '}
                  Every collaboration must deliver tangible features or smoother workflows for
                  creators.
                </li>
                <li>
                  <span className="font-mono text-xs text-[#C81E1E] dark:text-[#FF6B5E] mr-2">
                    02.
                  </span>
                  <strong className="text-neutral-950 dark:text-white font-medium">
                    Mutual Platform Synergy:
                  </strong>{' '}
                  Both VIZRA and the partner gain measurable reach, technical depth, or ecosystem
                  retention.
                </li>
                <li>
                  <span className="font-mono text-xs text-[#C81E1E] dark:text-[#FF6B5E] mr-2">
                    03.
                  </span>
                  <strong className="text-neutral-950 dark:text-white font-medium">
                    Transparent Public Scope:
                  </strong>{' '}
                  Running collaborations are documented openly on this page with zero hidden terms.
                </li>
              </ol>
            </div>

            <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.06] flex flex-wrap items-center gap-4 text-xs">
              <Link
                to="/contact?topic=partnership"
                className="inline-flex items-center gap-1.5 font-medium text-neutral-900 dark:text-white hover:text-[#C81E1E] dark:hover:text-[#FF6B5E] transition-colors"
              >
                <span>General Partnership Desk</span>
                <ArrowUpRight size={13} />
              </Link>
              <span aria-hidden="true" className="text-neutral-400">
                ·
              </span>
              <Link
                to="/knowledge"
                className="inline-flex items-center gap-1.5 font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
              >
                <Layers size={13} />
                <span>Technical Knowledge Base</span>
              </Link>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-6 sm:p-8">
            {submittedId ? (
              <div className="py-10 px-4 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={22} />
                </div>
                <h3 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
                  Collaboration Proposal Logged
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
                  Thank you, <span className="text-neutral-950 dark:text-white font-medium">{partnerName}</span>.
                  Your proposal for <span className="text-neutral-950 dark:text-white font-medium">{organization}</span>{' '}
                  has been routed to the VIZRA Partnerships Desk under reference{' '}
                  <span className="font-mono text-neutral-950 dark:text-white">{submittedId}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedId(null);
                    setUserValueProposal('');
                    setVizraValueProposal('');
                  }}
                  className="px-4 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#1A1A20] dark:hover:bg-[#23232B] text-xs font-medium text-neutral-900 dark:text-neutral-200 transition-colors cursor-pointer"
                >
                  Submit Another Proposal
                </button>
              </div>
            ) : (
              <form onSubmit={handleProposalSubmit} className="space-y-5" noValidate>
                <div className="space-y-1">
                  <h3 className="typo-card-title text-neutral-950 dark:text-white">
                    Collaboration Proposal Form
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Submissions are logged directly with the VIZRA founders &amp; partnerships team.
                  </p>
                </div>

                {/* Collaboration Track Selector */}
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Collaboration Track
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {COLLABORATION_TRACKS.map((track) => {
                      const active = selectedTrack === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => setSelectedTrack(track.id)}
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB3B2D] ${
                            active
                              ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-black dark:border-white font-semibold'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400 dark:bg-[#09090B] dark:text-neutral-300 dark:border-white/[0.08] dark:hover:border-white/[0.2]'
                          }`}
                        >
                          {track.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="collab-name"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Your Name *
                    </label>
                    <input
                      id="collab-name"
                      type="text"
                      required
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Maya Lin"
                      className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#09090B] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="collab-org"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Platform / Brand / Studio *
                    </label>
                    <input
                      id="collab-org"
                      type="text"
                      required
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Northstar AI Labs"
                      className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#09090B] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="collab-email"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Work Email *
                  </label>
                  <input
                    id="collab-email"
                    type="email"
                    required
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="maya@northstarlabs.ai"
                    className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#09090B] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="collab-user-value"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    What Features Will Users Get? *
                  </label>
                  <textarea
                    id="collab-user-value"
                    rows={3}
                    required
                    value={userValueProposal}
                    onChange={(e) => setUserValueProposal(e.target.value)}
                    placeholder="Describe the workflow improvements, templates, or capabilities users will receive..."
                    className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#09090B] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 resize-y"
                  />
                </div>

                <div>
                  <label
                    htmlFor="collab-vizra-value"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    What Features / Value Will VIZRA Get? *
                  </label>
                  <textarea
                    id="collab-vizra-value"
                    rows={3}
                    required
                    value={vizraValueProposal}
                    onChange={(e) => setVizraValueProposal(e.target.value)}
                    placeholder="Outline shared distribution, technical integration benefits, co-marketing, or mutual ecosystem goals..."
                    className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#09090B] border border-neutral-300 dark:border-white/[0.1] focus:border-[#DC2626] dark:focus:border-[#EB3B2D] focus:outline-none text-sm text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 resize-y"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-[#C81E1E] dark:text-[#FF6B5E]">
                    {formError}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    Direct review within 24 hours · studio@vizra.ai
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black font-display font-semibold text-xs sm:text-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Send size={14} className="text-[#EB3B2D] dark:text-[#DC2626]" />
                    <span>{submitting ? 'Submitting Proposal…' : 'Submit Collaboration Proposal'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </PageLayout>
  );
};
