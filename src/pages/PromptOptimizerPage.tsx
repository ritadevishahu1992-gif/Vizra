import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  RotateCcw,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PageLayout } from '../components/PageLayout';
import { resolveRouteSeoPayload } from '../seo/routeMetadata';
import {
  MAX_PROMPT_IDEA_LENGTH,
  OptimizePromptInput,
  OptimizedPromptResult,
  PROMPT_PRESETS,
  PromptDetailLevel,
  PromptPresetId,
  getPresetById,
  optimizeCreativePrompt,
} from '../utils/promptOptimizerEngine';
import { trackConversionEvent } from '../services/conversionTracking';
import { OPTIMIZER_DRAFT_STORAGE_KEY } from '../components/studio/StudioQuickActionsMenu';
import {
  PROMPT_OPTIMIZER_COMMON_MISTAKES,
  PROMPT_OPTIMIZER_EXAMPLES,
  PROMPT_OPTIMIZER_FAQS,
  PROMPT_OPTIMIZER_PRESET_GUIDES,
  PROMPT_OPTIMIZER_RUBRIC_GUIDE,
} from '../data/promptOptimizerGuide';

export const PromptOptimizerPage: React.FC = () => {
  const navigate = useNavigate();
  const routeSeo = resolveRouteSeoPayload('/free-ai-prompt-optimizer');

  const [presetId, setPresetId] = useState<PromptPresetId>('motion-design');
  const [rawIdea, setRawIdea] = useState<string>(PROMPT_PRESETS[0].sampleIdea);
  const [targetFormat, setTargetFormat] = useState<string>(PROMPT_PRESETS[0].defaultFormat);
  const [tone, setTone] = useState<string>(PROMPT_PRESETS[0].defaultTone);
  const [audience, setAudience] = useState<string>('');
  const [exclusions, setExclusions] = useState<string>(PROMPT_PRESETS[0].sampleExclusions);
  const [detailLevel, setDetailLevel] = useState<PromptDetailLevel>('production');

  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [result, setResult] = useState<OptimizedPromptResult>(() =>
    optimizeCreativePrompt({
      rawIdea: PROMPT_PRESETS[0].sampleIdea,
      presetId: 'motion-design',
      targetFormat: PROMPT_PRESETS[0].defaultFormat,
      tone: PROMPT_PRESETS[0].defaultTone,
      detailLevel: 'production',
      audience: '',
      exclusions: PROMPT_PRESETS[0].sampleExclusions,
    })
  );

  const activePreset = useMemo(() => getPresetById(presetId), [presetId]);

  useEffect(() => {
    trackConversionEvent('organic_landing_visit', {
      page: '/free-ai-prompt-optimizer',
      category: 'Free Utility Tool',
    });

    try {
      const queuedDraft = sessionStorage.getItem(OPTIMIZER_DRAFT_STORAGE_KEY);
      if (queuedDraft && queuedDraft.trim().length > 0) {
        sessionStorage.removeItem(OPTIMIZER_DRAFT_STORAGE_KEY);
        const trimmedDraft = queuedDraft.trim().slice(0, MAX_PROMPT_IDEA_LENGTH);
        setRawIdea(trimmedDraft);
        setError(null);
        setResult(
          optimizeCreativePrompt({
            rawIdea: trimmedDraft,
            presetId: 'motion-design',
            targetFormat: PROMPT_PRESETS[0].defaultFormat,
            tone: PROMPT_PRESETS[0].defaultTone,
            detailLevel: 'production',
            audience: '',
            exclusions: PROMPT_PRESETS[0].sampleExclusions,
          })
        );
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const runOptimization = (overrides?: Partial<OptimizePromptInput>) => {
    const nextInput: OptimizePromptInput = {
      rawIdea: overrides?.rawIdea ?? rawIdea,
      presetId: overrides?.presetId ?? presetId,
      targetFormat: overrides?.targetFormat ?? targetFormat,
      tone: overrides?.tone ?? tone,
      detailLevel: overrides?.detailLevel ?? detailLevel,
      audience: overrides?.audience ?? audience,
      exclusions: overrides?.exclusions ?? exclusions,
    };

    const trimmed = nextInput.rawIdea.trim();
    if (!trimmed) {
      setError('Enter a creative idea or rough prompt (at least a few words) to optimize.');
      return;
    }
    if (trimmed.length > MAX_PROMPT_IDEA_LENGTH) {
      setError(
        `Your input exceeds the ${MAX_PROMPT_IDEA_LENGTH.toLocaleString()} character limit. Shorten it slightly and try again.`
      );
      return;
    }

    setError(null);
    const optimized = optimizeCreativePrompt(nextInput);
    setResult(optimized);
    setCopied(false);

    trackConversionEvent('free_tool_used', {
      tool: 'prompt_optimizer',
      action: 'optimize',
      preset: nextInput.presetId,
    });
  };

  const handleSelectPreset = (nextId: PromptPresetId) => {
    const nextPreset = getPresetById(nextId);
    setPresetId(nextId);
    setTargetFormat(nextPreset.defaultFormat);
    setTone(nextPreset.defaultTone);
    setExclusions(nextPreset.sampleExclusions);

    // If current input is empty or matches another preset's sample, update to the new preset's sample
    const isUsingSampleOrEmpty =
      !rawIdea.trim() || PROMPT_PRESETS.some((p) => p.sampleIdea === rawIdea.trim());
    const nextIdea = isUsingSampleOrEmpty ? nextPreset.sampleIdea : rawIdea;
    if (isUsingSampleOrEmpty) {
      setRawIdea(nextIdea);
    }

    setError(null);
    setCopied(false);
    setResult(
      optimizeCreativePrompt({
        rawIdea: nextIdea,
        presetId: nextId,
        targetFormat: nextPreset.defaultFormat,
        tone: nextPreset.defaultTone,
        detailLevel,
        audience,
        exclusions: nextPreset.sampleExclusions,
      })
    );

    trackConversionEvent('free_tool_used', {
      tool: 'prompt_optimizer',
      action: 'preset_selected',
      preset: nextId,
    });
  };

  const handleCopyPrompt = async () => {
    if (!result.optimizedPrompt) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(result.optimizedPrompt);
      } else {
        const temp = document.createElement('textarea');
        temp.value = result.optimizedPrompt;
        temp.setAttribute('readonly', 'true');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopied(true);
      trackConversionEvent('free_tool_used', {
        tool: 'prompt_optimizer',
        action: 'copy',
        preset: presetId,
      });
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setError('Clipboard access was blocked by your browser. Select and copy the prompt text manually.');
    }
  };

  const handleRunInOmnia = () => {
    if (!result.optimizedPrompt) return;
    try {
      sessionStorage.setItem('vizra_initial_prompt', result.optimizedPrompt);
    } catch {
      // Proceed even if storage is restricted
    }
    trackConversionEvent('free_tool_used', {
      tool: 'prompt_optimizer',
      action: 'launch_omnia',
      preset: presetId,
    });
    navigate('/ai');
  };

  const handleReset = () => {
    setRawIdea('');
    setAudience('');
    setExclusions('');
    setTargetFormat(activePreset.defaultFormat);
    setTone(activePreset.defaultTone);
    setError(null);
    setCopied(false);
  };

  const presentCount = result.audit.filter((d) => d.presentInRaw).length;

  return (
    <PageLayout
      title={routeSeo.title}
      description={routeSeo.description}
      canonicalPath="/free-ai-prompt-optimizer"
    >
      {/* Header */}
      <section className="pt-28 md:pt-32 pb-10 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-neutral-400 mb-5"
        >
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <ChevronRight size={13} className="text-neutral-600" aria-hidden="true" />
          <Link to="/tools" className="hover:text-white transition-colors">
            Tools
          </Link>
          <ChevronRight size={13} className="text-neutral-600" aria-hidden="true" />
          <span className="text-neutral-200">Free AI Prompt Optimizer</span>
        </nav>

        <div className="max-w-3xl space-y-3">
          <div className="typo-eyebrow">Free Creative Utility · No Registration Required</div>
          <h1 className="typo-page-title">Free AI Prompt Optimizer for Creative Workflows</h1>
          <p className="typo-body-lg text-neutral-300">
            Transform rough ideas into structured, production-ready prompts for motion design, visual art direction, WebGL/GLSL shaders, storyboards, research briefs, and AI music — instantly in your browser.
          </p>
        </div>
      </section>

      {/* Interactive Workbench */}
      <section className="py-10 md:py-14 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        {/* Preset Selector Strip */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <label className="text-xs font-mono uppercase tracking-wider text-neutral-400">
              1. Choose Creative Discipline
            </label>
            <span className="text-xs text-neutral-400 hidden sm:inline">
              {activePreset.description}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PROMPT_PRESETS.map((preset) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-[#111111] text-neutral-300 border-white/[0.08] hover:border-white/[0.2] hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Column Input / Output Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Builder Form */}
          <div className="lg:col-span-6 rounded-2xl border border-white/[0.08] bg-[#111111] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sliders size={15} className="text-[#EB3B2D]" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-white">
                  2. Input Your Rough Idea &amp; Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs text-neutral-400 hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="prompt-raw-idea"
                  className="text-xs font-medium text-neutral-300"
                >
                  Raw Creative Idea or Prompt *
                </label>
                <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                  {rawIdea.length}/{MAX_PROMPT_IDEA_LENGTH}
                </span>
              </div>
              <textarea
                id="prompt-raw-idea"
                rows={4}
                value={rawIdea}
                onChange={(e) => {
                  setRawIdea(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Describe what you want to create, code, direct, or research..."
                className="w-full px-4 py-3 rounded-xl bg-[#090909] border border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-sm text-white placeholder-neutral-500 resize-y leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prompt-format"
                  className="block text-xs font-medium text-neutral-300 mb-1.5"
                >
                  Target Deliverable Format
                </label>
                <div className="relative">
                  <input
                    id="prompt-format"
                    type="text"
                    list="prompt-format-options"
                    value={targetFormat}
                    title={targetFormat}
                    onChange={(e) => setTargetFormat(e.target.value)}
                    className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-[#090909] border border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-xs sm:text-sm text-white placeholder-neutral-500 truncate"
                  />
                  <span
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-neutral-400 text-xs"
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                  <datalist id="prompt-format-options">
                    <option value="Structured production specification with deliverables" />
                    <option value="Step-by-step technical implementation blueprint" />
                    <option value="JSON schema with typed parameters & constraints" />
                    <option value="Shot-by-shot camera, lighting, and motion sheet" />
                  </datalist>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prompt-tone"
                  className="block text-xs font-medium text-neutral-300 mb-1.5"
                >
                  Tone &amp; Craft Style
                </label>
                <div className="relative">
                  <input
                    id="prompt-tone"
                    type="text"
                    list="prompt-tone-options"
                    value={tone}
                    title={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-[#090909] border border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-xs sm:text-sm text-white placeholder-neutral-500 truncate"
                  />
                  <span
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-neutral-400 text-xs"
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                  <datalist id="prompt-tone-options">
                    <option value="Precise, executive-grade, technically rigorous" />
                    <option value="Direct, authoritative, zero-fluff" />
                    <option value="Cinematic director, evocative, high-contrast" />
                    <option value="Analytical, first-principles, pedagogical" />
                  </datalist>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prompt-audience"
                  className="block text-xs font-medium text-neutral-300 mb-1.5"
                >
                  Target Audience / Context (Optional)
                </label>
                <input
                  id="prompt-audience"
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="e.g., Creative directors, indie game studio..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090909] border border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-xs sm:text-sm text-white placeholder-neutral-500"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Detail Depth
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'concise', label: 'Concise' },
                      { id: 'production', label: 'Production' },
                      { id: 'exhaustive', label: 'Exhaustive' },
                    ] as Array<{ id: PromptDetailLevel; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDetailLevel(opt.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        detailLevel === opt.id
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-[#090909] text-neutral-400 border-white/[0.08] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="prompt-exclusions"
                className="block text-xs font-medium text-neutral-300 mb-1.5"
              >
                Negative Constraints / What to Avoid (Optional)
              </label>
              <input
                id="prompt-exclusions"
                type="text"
                value={exclusions}
                onChange={(e) => setExclusions(e.target.value)}
                placeholder="e.g., No buzzwords, no cliché neon lighting, no fabricated stats..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090909] border border-white/[0.1] focus:border-[#EB3B2D] focus:outline-none text-xs sm:text-sm text-white placeholder-neutral-500"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#EB3B2D]/40 bg-[#EB3B2D]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-[#FCA5A5]"
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-[#EB3B2D]" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRawIdea(activePreset.sampleIdea);
                  setExclusions(activePreset.sampleExclusions);
                  runOptimization({
                    rawIdea: activePreset.sampleIdea,
                    exclusions: activePreset.sampleExclusions,
                  });
                }}
                className="text-xs text-neutral-400 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Load sample for {activePreset.shortLabel}
              </button>

              <button
                type="button"
                onClick={() => runOptimization()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-black font-display font-semibold text-sm hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                <Wand2 size={15} className="text-[#DC2626]" aria-hidden="true" />
                <span>Optimize Prompt</span>
              </button>
            </div>
          </div>

          {/* Right: Structured Output & Rubric Audit */}
          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-2xl border border-white/[0.1] bg-[#111111] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    3. Production-Ready Optimized Prompt
                  </h2>
                  <p className="text-xs font-mono text-neutral-400 mt-0.5 tabular-nums">
                    {result.wordCountBefore} words → {result.wordCountAfter} words · Suggested Omnia Mode: {result.recommendedOmniaMode}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090909] border border-white/[0.14] hover:border-white/[0.3] text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check size={13} className="text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        <span>Copy Prompt</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRunInOmnia}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EB3B2D] hover:bg-[#DC2626] text-xs font-display font-semibold text-white transition-colors cursor-pointer"
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    <span>Run in Omnia 1.0</span>
                  </button>
                </div>
              </div>

              <pre className="w-full rounded-xl bg-[#090909] border border-white/[0.08] p-4 text-xs sm:text-sm text-neutral-100 font-mono whitespace-pre-wrap leading-relaxed max-h-[380px] overflow-y-auto">
                {result.optimizedPrompt}
              </pre>

              {/* What Changed Checklist */}
              <div className="pt-2 border-t border-white/[0.06] space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                  Structural Improvements Applied
                </div>
                <ul className="space-y-1.5">
                  {result.improvements.map((imp) => (
                    <li
                      key={imp}
                      className="flex items-start gap-2 text-xs text-neutral-300 leading-relaxed"
                    >
                      <CheckCircle2
                        size={13}
                        className="text-[#EB3B2D] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Deterministic 6-Point Rubric Panel */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-sm font-semibold text-white">
                  Input Structural Rubric Audit
                </h3>
                <span className="text-xs font-mono text-neutral-400 tabular-nums">
                  {presentCount}/6 detected in raw draft · 6/6 covered in output
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {result.audit.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#090909] border border-white/[0.06] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-neutral-100">{item.label}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          item.presentInRaw ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {item.presentInRaw ? 'In Draft' : 'Added'}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      {item.guidance}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Educational Guide 1: How the 6-Point Rubric Works */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl mb-10 space-y-2">
          <div className="typo-eyebrow">Deterministic Prompt Audit · 6-Point Rubric</div>
          <h2 className="typo-section-title">
            How the 6-Point Structural Rubric Works
          </h2>
          <p className="text-sm sm:text-base text-neutral-400 leading-relaxed">
            Vague one-line prompts force AI models to guess your aesthetic, engineering constraints, and deliverable structure. Every time you click Optimize Prompt, VIZRA inspects your raw draft locally across six verifiable dimensions and automatically fills in any missing blocks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PROMPT_OPTIMIZER_RUBRIC_GUIDE.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-white/[0.08] bg-[#111111] p-6 space-y-3"
            >
              <div className="text-xs font-mono text-[#EB3B2D]">
                {item.step} · Structural Check
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                {item.title}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                <strong className="text-white">What it checks:</strong> {item.whatItChecks}
              </p>
              <p className="text-xs text-neutral-400 leading-relaxed">
                <strong className="text-neutral-200">Why it matters:</strong> {item.whyItMatters}
              </p>
              <p className="text-xs text-neutral-400 leading-relaxed pt-2 border-t border-white/[0.06]">
                <strong className="text-neutral-200">Automatic fill:</strong> {item.autoFillBehavior}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Educational Guide 2: When to Use Each of the 7 Creative Presets */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl mb-10 space-y-2">
          <div className="typo-eyebrow">Discipline Presets · Studio Reference</div>
          <h2 className="typo-section-title">
            When to Use Each of the 7 Creative Presets
          </h2>
          <p className="text-sm sm:text-base text-neutral-400 leading-relaxed">
            Each preset injects domain-accurate role framing, technical directives, and a structured output checklist tailored to a distinct stage of creative production.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PROMPT_OPTIMIZER_PRESET_GUIDES.map((guide, index) => (
            <article
              key={guide.presetId}
              className="rounded-2xl border border-white/[0.08] bg-[#111111] p-6 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-[#EB3B2D] tabular-nums">
                  Preset 0{index + 1}
                </span>
                <span className="text-[11px] font-mono text-neutral-400">
                  {guide.recommendedMode}
                </span>
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                {guide.name}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                <strong className="text-white">Best for:</strong> {guide.bestFor}
              </p>
              <p className="text-xs text-neutral-400 leading-relaxed">
                <strong className="text-neutral-200">Deliverable shape:</strong> {guide.deliverableShape}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Educational Guide 3: 3 Concrete Before/After Prompt Optimization Examples */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl mb-10 space-y-2">
          <div className="typo-eyebrow">Practical Walkthroughs · Before &amp; After</div>
          <h2 className="typo-section-title">
            Three Concrete Prompt Optimization Examples
          </h2>
          <p className="text-sm sm:text-base text-neutral-400 leading-relaxed">
            Compare typical single-line inputs against structured studio prompts across Motion Design, WebGL/GLSL Shader engineering, and Grounded Technical Research.
          </p>
        </div>

        <div className="space-y-8">
          {PROMPT_OPTIMIZER_EXAMPLES.map((example, idx) => (
            <article
              key={example.id}
              className="rounded-2xl border border-white/[0.08] bg-[#111111] p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-[#EB3B2D] mb-1">
                    Example 0{idx + 1} · {example.discipline}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {example.presetName}
                  </h3>
                </div>
                <p className="text-xs text-neutral-400 max-w-xl leading-relaxed">
                  {example.afterSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-4 rounded-xl bg-[#090909] border border-white/[0.08] p-4 space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                    Before (Rough One-Liner)
                  </div>
                  <p className="text-xs sm:text-sm font-mono text-neutral-200 leading-relaxed">
                    “{example.beforePrompt}”
                  </p>
                  <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                      Key Upgrades Applied
                    </div>
                    <ul className="space-y-1.5">
                      {example.keyUpgrades.map((upg) => (
                        <li
                          key={upg}
                          className="flex items-start gap-2 text-xs text-neutral-300 leading-relaxed"
                        >
                          <CheckCircle2
                            size={12}
                            className="text-[#EB3B2D] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{upg}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="lg:col-span-8 rounded-xl bg-[#090909] border border-white/[0.08] p-4 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                    After (Structured Production Prompt)
                  </div>
                  <pre className="text-xs font-mono text-neutral-200 whitespace-pre-wrap leading-relaxed">
                    {example.afterPrompt}
                  </pre>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Common Prompting Mistakes */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl mb-10 space-y-2">
          <div className="typo-eyebrow">Prompt Engineering Pitfalls</div>
          <h2 className="typo-section-title">
            5 Common Prompting Mistakes (And How to Fix Them)
          </h2>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Most disappointing AI outputs come from structural omissions in the brief rather than model limitations. Eliminating these five recurring patterns immediately raises first-pass accuracy across text, design, code, and research workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {PROMPT_OPTIMIZER_COMMON_MISTAKES.map((item, idx) => (
            <article
              key={item.id}
              className="rounded-2xl border border-white/[0.08] bg-[#111111] p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="text-xs font-mono text-[#FF6B5E] tabular-nums">
                  MISTAKE {String(idx + 1).padStart(2, '0')}
                </div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-white leading-snug">
                  {item.mistake}
                </h3>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  <strong className="text-neutral-200">Why it fails:</strong> {item.whyItFails}
                </p>
              </div>
              <div className="pt-3 border-t border-white/[0.06]">
                <p className="text-xs text-emerald-300 leading-relaxed">
                  <strong className="text-emerald-200">Better pattern:</strong> {item.betterPattern}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="py-16 px-6 sm:px-10 lg:px-16 max-w-4xl mx-auto border-b border-white/[0.06]">
        <div className="mb-8 space-y-2">
          <div className="typo-eyebrow">Tool FAQs</div>
          <h2 className="typo-section-title">Questions About the AI Prompt Optimizer</h2>
        </div>

        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {PROMPT_OPTIMIZER_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={faq.question} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer group"
                >
                  <span className="font-display text-sm sm:text-base font-semibold text-white group-hover:text-[#EB3B2D] transition-colors">
                    {faq.question}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-neutral-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-white' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="pt-3 pr-8 text-sm text-neutral-300 leading-relaxed">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Internal Links & Studio CTA */}
      <section className="py-16 md:py-20 px-6 sm:px-10 lg:px-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
          <Link
            to="/ai-creative-studio"
            className="rounded-2xl border border-white/[0.08] bg-[#111111] hover:border-white/[0.2] p-5 transition-colors group"
          >
            <div className="font-display text-sm font-semibold text-white group-hover:text-[#EB3B2D] flex items-center justify-between mb-1.5">
              <span>VIZRA AI Creative Studio</span>
              <ArrowUpRight size={14} className="text-neutral-500" aria-hidden="true" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Run optimized prompts inside Omnia 1.0 alongside code, visual synthesis, and Lyria 3 audio.
            </p>
          </Link>

          <Link
            to="/ai-tools-for-motion-designers"
            className="rounded-2xl border border-white/[0.08] bg-[#111111] hover:border-white/[0.2] p-5 transition-colors group"
          >
            <div className="font-display text-sm font-semibold text-white group-hover:text-[#EB3B2D] flex items-center justify-between mb-1.5">
              <span>AI Tools for Motion Designers</span>
              <ArrowUpRight size={14} className="text-neutral-500" aria-hidden="true" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              See how motion designers combine GLSL shaders, storyboards, and WAV audio in VIZRA.
            </p>
          </Link>

          <Link
            to="/alternatives"
            className="rounded-2xl border border-white/[0.08] bg-[#111111] hover:border-white/[0.2] p-5 transition-colors group"
          >
            <div className="font-display text-sm font-semibold text-white group-hover:text-[#EB3B2D] flex items-center justify-between mb-1.5">
              <span>Compare Creative AI Platforms</span>
              <ArrowUpRight size={14} className="text-neutral-500" aria-hidden="true" />
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Read honest side-by-side comparisons against Canva, Runway, Krea AI, and Adobe Express.
            </p>
          </Link>
        </div>

        <div className="rounded-2xl border border-white/[0.1] bg-[#111111] p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-semibold text-white">
              Ready to run your optimized prompt?
            </h2>
            <p className="text-sm text-neutral-300">
              Open Omnia 1.0 directly with your prompt loaded, or explore VIZRA’s 10-stage creative workspace on the Creator Free tier.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunInOmnia}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-black font-display font-semibold text-sm hover:bg-neutral-200 transition-colors cursor-pointer shrink-0"
          >
            <span>Open in Omnia 1.0</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
    </PageLayout>
  );
};
