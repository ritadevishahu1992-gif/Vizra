import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpRight,
  Sparkles,
  LockKeyhole,
  X,
  Camera,
  Music,
  Film,
  Users,
  Cpu,
  Sliders,
  Check,
  ChevronRight,
  Eye,
  Layers,
  Activity,
  Maximize2,
  Clock,
  Radio,
  SlidersHorizontal,
} from 'lucide-react';

export type RoadmapStatus = 'In Development' | 'Coming Soon' | 'Planned';

export interface RoadmapItem {
  id: number;
  title: string;
  codename: string;
  tagline: string;
  description: string;
  status: RoadmapStatus;
  category: string;
  previewBadge: string;
  details: string;
  technicalMilestones: string[];
  specs: { label: string; value: string }[];
  interactiveType: 'camera' | 'audio' | 'consistency' | 'canvas' | 'edge' | 'haptic';
}

export const roadmapData: RoadmapItem[] = [
  {
    id: 1,
    title: 'Omnia Spatial Director',
    codename: 'PROJECT AETHER',
    tagline: 'Multi-camera 3D virtual blocking & neural path synthesis',
    description:
      'Orchestrate multi-camera spatial blocking, lens focal depths, and subject trajectory curves inside a realtime 3D viewport before executing neural video generation.',
    status: 'In Development',
    category: 'Directing & 3D',
    previewBadge: '3D SPATIAL',
    details:
      'Omnia Spatial Director bridges pre-visualization with neural diffusion models. Instead of relying on text prompts alone for complex cinematography, directors can place virtual cameras, define Dolly-Zoom trajectories, block actor path splines, and lock focal lengths. Omnia compiles these 3D vectors directly into latent conditioning constraints, guaranteeing exact cinematic coverage.',
    technicalMilestones: [
      'Zero-latency 3D spline trajectory interpolation (Complete)',
      'Dual focal-depth frustum projection conditioning (Active)',
      'Latent tensor injection for camera motion parallax (Testing)',
    ],
    specs: [
      { label: 'Target Viewport', value: 'Realtime WebGL2 Preview' },
      { label: 'Camera Controls', value: 'Virtual Focal & Dolly Curves' },
      { label: 'Trajectory Model', value: 'Spline Path Conditioning' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'camera',
  },
  {
    id: 2,
    title: 'Neural Audio Stem Decomposer',
    codename: 'PROJECT HARMONIX',
    tagline: 'Dynamic multi-stem orchestral weaving synchronized to video beats',
    description:
      'Generate adaptive, multi-track orchestral and electronic score stems designed to align with visual pacing and narrative sentiment arcs.',
    status: 'In Development',
    category: 'Audio Intelligence',
    previewBadge: 'AUDIO STEMS',
    details:
      'Project Harmonix explores generating separated stem layers—orchestral strings, synthetic bass, Foley textures, and harmonic pads—so editors can mix and duck stems independently alongside visual timelines. This capability is an experimental concept not yet active in production.',
    technicalMilestones: [
      'Multi-track generative stem separation (Research)',
      'Video-to-audio transient synchronization (Concept Design)',
      'Multichannel studio stem export (Planned)',
    ],
    specs: [
      { label: 'Target Format', value: 'Uncompressed Stereo / Stem WAV' },
      { label: 'Layer Architecture', value: 'Multi-Stem Separation Goal' },
      { label: 'Sync Goal', value: 'Keyframe-Aligned Cueing' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'audio',
  },
  {
    id: 3,
    title: 'Kinetic Consistency Engine',
    codename: 'PROJECT CHRONOS',
    tagline: 'Cross-shot character, costume, and lighting persistence',
    description:
      'Conceptual architecture aimed at preserving subject identity, wardrobe structure, and ambient lighting cues across multi-scene sequences.',
    status: 'Coming Soon',
    category: 'Video Synthesis',
    previewBadge: 'CONTINUITY',
    details:
      'Maintaining visual continuity across generated scenes remains an open challenge in generative media. Project Chronos outlines a token-anchoring architecture for retaining subject appearance, wardrobe notes, and lighting direction across sequential takes.',
    technicalMilestones: [
      'Identity embedding persistence prototype (Research)',
      'Scene illumination vector transfer (Concept Design)',
      'Long-horizon continuity cache (Planned)',
    ],
    specs: [
      { label: 'Continuity Goal', value: 'Reduced Cross-Shot Drift' },
      { label: 'Scene Scope', value: 'Multi-Shot Sequence Memory' },
      { label: 'Wardrobe Goal', value: 'Reference-Guided Consistency' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'consistency',
  },
  {
    id: 4,
    title: 'Vizra Team Production Canvas',
    codename: 'PROJECT SYNDICATE',
    tagline: 'Real-time collaborative timeline with multi-seat branching takes',
    description:
      'A planned multiplayer creative canvas where directors, prompt engineers, and motion editors co-direct timelines with presence and version branching.',
    status: 'Coming Soon',
    category: 'Collaboration',
    previewBadge: 'MULTIPLAYER',
    details:
      'Designed to bring structured multi-seat collaboration to creative studio workflows—allowing teams to audition alternative prompt branches, pin review comments, and merge approved takes non-destructively.',
    technicalMilestones: [
      'Shared timeline state synchronization design (Research)',
      'Non-destructive take branching model (Concept Design)',
      'Role-based approval permissions pipeline (Planned)',
    ],
    specs: [
      { label: 'Collaboration Goal', value: 'Multi-Seat Studio Teams' },
      { label: 'Sync Architecture', value: 'Low-Latency Realtime Sync' },
      { label: 'Versioning', value: 'Non-Destructive Branching Takes' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'canvas',
  },
  {
    id: 5,
    title: 'Edge Omnia Local Runtime',
    codename: 'PROJECT SILICON',
    tagline: 'Autonomous on-device neural inference for offline studio workstations',
    description:
      'Planned local execution wrapper for running quantized open-weight models on local Apple Silicon or desktop GPU hardware.',
    status: 'Planned',
    category: 'Infrastructure',
    previewBadge: 'LOCAL EDGE',
    details:
      'For productions requiring strict local-only data residency, Edge Omnia is a planned workstation runtime targeting quantized open-weight inference without transmitting project assets over external networks.',
    technicalMilestones: [
      'Quantized model packaging evaluation (Research)',
      'Hardware-accelerated local runner design (Concept Design)',
      'Offline licensing & local workspace sync (Planned)',
    ],
    specs: [
      { label: 'Hardware Direction', value: 'Apple Silicon & Desktop GPUs' },
      { label: 'Execution Mode', value: 'Local Quantized Inference' },
      { label: 'Network Goal', value: 'Offline-Capable Workflows' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'edge',
  },
  {
    id: 6,
    title: 'Tactile Cinematic Jog Controller',
    codename: 'PROJECT TACTILE',
    tagline: 'Physical hardware precision wheel for scrubbing creative timelines',
    description:
      'Conceptual USB-C WebHID integration allowing creators to connect physical rotary jog controllers to scrub studio timelines.',
    status: 'Planned',
    category: 'Hardware & Tools',
    previewBadge: 'HAPTIC WHEEL',
    details:
      'Project Tactile explores driverless WebHID support so editors who prefer physical jog wheels and rotary dials can scrub motion previews and keyframes directly inside browser-based studio views.',
    technicalMilestones: [
      'WebHID rotary input mapping exploration (Research)',
      'Customizable keyframe detent profiles (Concept Design)',
      'Broad controller compatibility testing (Planned)',
    ],
    specs: [
      { label: 'Control Goal', value: 'Fine-Grained Frame Scrubbing' },
      { label: 'Protocol Target', value: 'USB-C WebHID Browser API' },
      { label: 'Feedback Goal', value: 'Configurable Keyframe Detents' },
      { label: 'Status', value: 'Planned R&D Concept' },
    ],
    interactiveType: 'haptic',
  },
];

const filters: ('All' | RoadmapStatus)[] = [
  'All',
  'In Development',
  'Coming Soon',
  'Planned',
];

export const VizraComingSoon: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<'All' | RoadmapStatus>('All');
  const [selectedItem, setSelectedItem] = useState<RoadmapItem | null>(null);
  const [emailNotification, setEmailNotification] = useState('');
  const [subscribedItemIds, setSubscribedItemIds] = useState<number[]>([]);
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [subscribeSuccess, setSubscribeSuccess] = useState(false);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Close modal on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedItem) {
        setSelectedItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (selectedItem) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      setSubscribeSuccess(false);
      setSubscribeError(null);
      setEmailNotification('');
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedItem]);

  const visibleItems = roadmapData.filter(
    (item) => activeFilter === 'All' || item.status === activeFilter
  );

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailNotification || !emailNotification.includes('@') || !selectedItem) return;

    setSubmittingEmail(true);
    setSubscribeError(null);
    try {
      const res = await fetch('/api/early-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailNotification.trim(),
          role: `Roadmap Interest: ${selectedItem.title}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setSubscribeError(
          err?.error?.message || 'Unable to register right now. Please try again shortly.'
        );
        return;
      }
      setSubscribeSuccess(true);
      setSubscribedItemIds((prev) =>
        prev.includes(selectedItem.id) ? prev : [...prev, selectedItem.id]
      );
    } catch {
      setSubscribeError('Network error while submitting waitlist request.');
    } finally {
      setSubmittingEmail(false);
    }
  };

  return (
    <section
      id="coming-soon"
      data-keep-dark="true"
      className="relative overflow-hidden bg-[#090909] px-5 py-20 text-white md:px-10 lg:px-16 selection:bg-[#DC2626] selection:text-white border-t border-white/5"
      aria-label="Coming Soon & Future Features"
    >
      {/* Background Ambience: Subtle crimson aura with CSS blur */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-red-700/[0.07] blur-[150px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 right-10 h-[400px] w-[450px] rounded-full bg-red-950/[0.12] blur-[140px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Section Header */}
        <div className="mb-12 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-red-400">
            <Sparkles size={14} className="text-red-400 animate-pulse" />
            <span>Upcoming Concepts · Experimental Roadmap</span>
          </div>

          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl text-white">
            What&apos;s on the
            <span className="text-red-500"> horizon?</span>
          </h2>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300 md:text-base">
            A transparent look at upcoming experimental features being researched and designed for future versions of VIZRA. These are concept previews, not active production tools yet.
          </p>
        </div>

        {/* 21st.dev Style Interactive Status Filter Tabs */}
        <div className="mb-10 flex flex-wrap items-center gap-2" role="tablist" aria-label="Roadmap status filters">
          {filters.map((filter) => {
            const count =
              filter === 'All'
                ? roadmapData.length
                : roadmapData.filter((i) => i.status === filter).length;
            const isActive = activeFilter === filter;

            return (
              <button
                key={filter}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(filter)}
                className={`relative rounded-full border px-4 py-2 text-xs font-medium transition-all duration-200 cursor-pointer flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                  isActive
                    ? 'border-red-500 bg-red-500 text-white shadow-[0_0_20px_rgba(220,38,38,0.3)]'
                    : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <span>{filter}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? 'bg-red-700/80 text-white'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 21st.dev Bento Grid with Spotlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {visibleItems.map((item, index) => {
            const isFeatured = index === 0 && activeFilter === 'All';

            return (
              <article
                key={item.id}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`);
                }}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#111111] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-red-500/40 flex flex-col justify-between shadow-lg col-span-1"
              >
                {/* 21st.dev Cursor Spotlight Effect */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background:
                      'radial-gradient(350px circle at var(--x, 50%) var(--y, 50%), rgba(220,38,38,0.18), transparent 65%)',
                  }}
                  aria-hidden="true"
                />

                {/* 21st.dev Border Beam on Featured Item */}
                {isFeatured && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-2xl border border-red-500/30 opacity-70"
                    aria-hidden="true"
                  >
                    <div className="absolute -top-[1px] left-1/4 h-[2px] w-1/2 bg-gradient-to-r from-transparent via-red-500 to-transparent animate-pulse" />
                  </div>
                )}

                <div>
                  {/* Custom Visual Prototype / Concept Mockup Preview */}
                  <div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-t-xl border border-b-0 border-white/[0.07] bg-[#171717]">
                    {/* Background Tech Grid */}
                    <div
                      className="absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }}
                    />

                    {/* Interactive Prototype Visualizations */}
                    {item.interactiveType === 'camera' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Camera size={11} /> 3D CAMERA PATH
                          </span>
                          <span>FOV: 32.5° · 50mm PRIME</span>
                        </div>
                        {/* 3D Wireframe Plane */}
                        <div className="relative w-full h-24 my-auto flex items-center justify-center">
                          <div className="absolute w-44 h-24 border border-red-500/30 rounded-lg transform -rotate-6 skew-x-12 bg-red-950/10 flex items-center justify-center">
                            <div className="w-16 h-12 border border-red-400/50 rounded flex items-center justify-center text-[10px] font-mono text-red-300">
                              FOCUS
                            </div>
                            {/* Motion Vector Lines */}
                            <div className="absolute -top-3 -right-4 w-12 h-0.5 bg-red-500/60 rotate-45" />
                            <div className="absolute -bottom-2 -left-4 w-14 h-0.5 bg-red-500/60 -rotate-12" />
                          </div>
                          <div className="w-8 h-8 rounded-full border border-red-500 bg-red-500/20 flex items-center justify-center text-white z-10 shadow-[0_0_20px_rgba(220,38,38,0.5)]">
                            <Eye size={14} className="text-red-400" />
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>Trajectory: Bezier Smooth</span>
                          <span className="text-emerald-400">60 FPS Locked</span>
                        </div>
                      </div>
                    )}

                    {item.interactiveType === 'audio' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Music size={11} /> 6-STEM WEAVER
                          </span>
                          <span>BPM: 124 · KEY: D MINOR</span>
                        </div>
                        {/* Waveform Bars */}
                        <div className="flex items-end justify-center gap-1.5 h-20 my-auto px-4">
                          {[35, 60, 85, 45, 95, 70, 50, 80, 65, 40, 90, 75, 55, 85, 60].map((h, i) => (
                            <div
                              key={i}
                              className="w-1.5 bg-gradient-to-t from-red-600 to-red-400/70 rounded-full transition-all duration-300 group-hover:scale-y-110"
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>Stems: Strings / Sub / Foley</span>
                          <span className="text-red-400">Dynamic Sidechain</span>
                        </div>
                      </div>
                    )}

                    {item.interactiveType === 'consistency' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Film size={11} /> CONTINUITY MATRIX
                          </span>
                          <span>LATENT DRIFT: 0.02</span>
                        </div>
                        {/* Frame strip */}
                        <div className="flex items-center justify-center gap-2 my-auto">
                          {[1, 2, 3, 4].map((f) => (
                            <div
                              key={f}
                              className={`w-12 h-16 rounded border ${
                                f === 1
                                  ? 'border-red-500 bg-red-950/40 text-red-300'
                                  : 'border-white/10 bg-neutral-900 text-neutral-500'
                              } flex flex-col items-center justify-center text-[10px] font-mono p-1`}
                            >
                              <span>SHOT {f}</span>
                              <span className="text-[8px] text-emerald-400 mt-1">99.8%</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>Identity Anchor: LOCKED</span>
                          <span className="text-emerald-400">Physics Coherent</span>
                        </div>
                      </div>
                    )}

                    {item.interactiveType === 'canvas' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Users size={11} /> TEAM PRESENCE
                          </span>
                          <span>3 ACTIVE DIRECTORS</span>
                        </div>
                        <div className="relative w-full h-20 my-auto flex items-center justify-center">
                          <div className="w-48 h-10 border border-white/10 rounded-lg bg-neutral-900/80 flex items-center px-3 justify-between">
                            <div className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                              <span className="text-[10px] font-mono text-white">Scene_04_Take3</span>
                            </div>
                            <span className="text-[9px] font-mono text-neutral-400 bg-neutral-800 px-1.5 py-0.5 rounded">
                              MERGED
                            </span>
                          </div>
                          {/* Floating cursor */}
                          <div className="absolute right-8 top-1 flex items-center gap-1 text-[9px] font-mono bg-red-500 text-white px-1.5 py-0.5 rounded shadow">
                            <span>Elena (Dir)</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>CRDT Sync: Active</span>
                          <span className="text-emerald-400">18ms Latency</span>
                        </div>
                      </div>
                    )}

                    {item.interactiveType === 'edge' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Cpu size={11} /> METAL / TENSOR-RT
                          </span>
                          <span>OFFLINE RUNTIME</span>
                        </div>
                        <div className="relative w-full h-20 my-auto flex flex-col items-center justify-center gap-1.5">
                          <div className="text-2xl font-bold font-mono text-white flex items-center gap-2">
                            <span>32.4</span>
                            <span className="text-xs font-normal text-red-400">TOKENS/SEC</span>
                          </div>
                          <div className="w-44 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                            <div className="h-full bg-red-500 rounded-full w-3/4" />
                          </div>
                          <span className="text-[9px] font-mono text-neutral-500">Unified Memory: 14.2 GB / 64 GB</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>Air-Gapped Privacy</span>
                          <span className="text-emerald-400">0 KB Upload</span>
                        </div>
                      </div>
                    )}

                    {item.interactiveType === 'haptic' && (
                      <div className="relative w-full h-full p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                          <span className="flex items-center gap-1.5 text-red-400">
                            <Sliders size={11} /> TACTILE WHEEL
                          </span>
                          <span>USB-C HID</span>
                        </div>
                        <div className="relative w-full h-20 my-auto flex items-center justify-center">
                          <div className="w-20 h-20 rounded-full border-2 border-dashed border-red-500/40 flex items-center justify-center bg-neutral-900 group-hover:rotate-45 transition-transform duration-700">
                            <div className="w-12 h-12 rounded-full border border-red-400 bg-red-950/40 flex items-center justify-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                          <span>Step: 0.01 Frame</span>
                          <span className="text-red-400">Magnetic Detents</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dedicated Concept Prototype Watermark Strip (Prevents overlap with bottom status labels) */}
                  <div className="mb-6 px-3.5 py-2 rounded-b-xl border border-white/[0.07] bg-[#0c0c0e] flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.16em] text-neutral-400 font-mono">
                      Concept Prototype · {item.previewBadge}
                    </span>
                    {isFeatured && (
                      <span className="rounded-full border border-red-500/50 bg-red-500/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-red-400 shrink-0">
                        FEATURED CONCEPT
                      </span>
                    )}
                  </div>

                  {/* Category and Status Bar */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-0.5 text-[10px] uppercase tracking-wider text-neutral-300 font-mono">
                      {item.category}
                    </span>

                    <span
                      className={`text-[10px] font-medium uppercase tracking-wider font-mono ${
                        item.status === 'In Development'
                          ? 'text-red-400'
                          : item.status === 'Coming Soon'
                          ? 'text-amber-400'
                          : 'text-neutral-400'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="text-xl font-semibold text-white tracking-tight group-hover:text-red-400 transition-colors">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-xs font-mono text-neutral-400 tracking-wide">
                    {item.tagline}
                  </p>

                  <p className="mt-2.5 text-sm leading-6 text-neutral-400 line-clamp-2">
                    {item.description}
                  </p>
                </div>

                {/* Explore Concept CTA */}
                <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-white transition-colors hover:text-red-400 cursor-pointer focus:outline-none focus-visible:underline"
                    aria-haspopup="dialog"
                  >
                    <span>Explore concept preview</span>
                    <ArrowUpRight size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>

                  <span className="text-[11px] font-mono text-neutral-600">
                    {item.codename}
                  </span>
                </div>

                {/* Hairline top crimson gradient accent on hover */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </article>
            );
          })}
        </div>

        {/* Section Footnote */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
          <p className="text-xs text-neutral-400 font-mono">
            Concept previews represent planned future capabilities and are subject to change during development.
          </p>

          <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
            <LockKeyhole size={13} className="text-red-500" />
            <span>Upcoming experimental roadmap</span>
          </div>
        </div>
      </div>

      {/* Interactive Concept Preview Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md"
            onClick={() => setSelectedItem(null)}
            role="presentation"
          >
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-title"
              aria-describedby="modal-desc"
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#141414] p-6 sm:p-8 shadow-2xl text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close preview modal"
                className="absolute right-5 top-5 p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              {/* Status and Category header */}
              <div className="flex items-center gap-2.5 mb-3">
                <span className="text-xs font-mono uppercase tracking-widest text-red-500">
                  {selectedItem.status}
                </span>
                <span className="text-neutral-600 font-mono">·</span>
                <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">
                  {selectedItem.category}
                </span>
                <span className="text-neutral-600 font-mono">·</span>
                <span className="text-[11px] font-mono text-neutral-500">
                  {selectedItem.codename}
                </span>
              </div>

              {/* Title & Tagline */}
              <h3 id="modal-title" className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                {selectedItem.title}
              </h3>
              <p className="mt-1 text-sm font-mono text-red-400/90">
                {selectedItem.tagline}
              </p>

              {/* Main Detailed Description */}
              <p id="modal-desc" className="mt-4 text-sm leading-relaxed text-neutral-300">
                {selectedItem.details}
              </p>

              {/* Conceptual Design Goals Bento Grid inside Modal */}
              <div className="mt-6 space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <Activity size={13} className="text-red-500" />
                  <span>Conceptual Design Goals (Not Production Benchmarks)</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  {selectedItem.specs.map((spec, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-neutral-900/80 border border-white/[0.07] flex flex-col justify-between"
                    >
                      <span className="text-[10px] text-neutral-500 uppercase">{spec.label}</span>
                      <span className="text-white font-medium mt-1">{spec.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical Milestones */}
              <div className="mt-6 space-y-2.5">
                <h4 className="text-xs font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <Clock size={13} className="text-red-500" />
                  <span>Development Roadmap Progress</span>
                </h4>
                <div className="space-y-1.5 text-xs font-mono">
                  {selectedItem.technicalMilestones.map((milestone, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-neutral-900/50 border border-white/[0.05] flex items-center gap-2 text-neutral-300"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                      <span>{milestone}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Interest Notification Form */}
              <div className="mt-8 rounded-xl border border-red-500/20 bg-red-950/15 p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Radio size={13} className="text-red-400 animate-pulse" />
                    <span>Early Access Waitlist · {selectedItem.title}</span>
                  </div>
                  {subscribedItemIds.includes(selectedItem.id) && (
                    <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                      <Check size={12} /> Registered
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-300 mb-4 leading-relaxed">
                  Leave your email to get notified when early preview testing opens for this concept.
                </p>

                {subscribeSuccess || subscribedItemIds.includes(selectedItem.id) ? (
                  <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-xs font-mono text-emerald-300 flex items-center gap-2">
                    <Check size={14} className="text-emerald-400" />
                    <span>You're on the list. We'll send the sandbox invitation to your email.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <form onSubmit={handleNotifySubmit} className="flex gap-2">
                      <input
                        type="email"
                        required
                        placeholder="Enter studio email..."
                        value={emailNotification}
                        onChange={(e) => setEmailNotification(e.target.value)}
                        className="flex-1 rounded-lg border border-white/10 bg-neutral-900/90 px-3.5 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-red-500 transition-colors font-mono"
                      />
                      <button
                        type="submit"
                        disabled={submittingEmail}
                        className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0 font-mono"
                      >
                        {submittingEmail ? 'Registering...' : 'Request Access'}
                      </button>
                    </form>
                    {subscribeError && (
                      <p className="text-[11px] font-mono text-red-400">{subscribeError}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer Note */}
              <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-neutral-500">
                <span>VIZRA Architecture Advisory</span>
                <span>Availability may evolve during R&D</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default VizraComingSoon;
