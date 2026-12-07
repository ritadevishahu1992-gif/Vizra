import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Cpu, Film, Sparkles, Layers, Sliders, Play, Code } from 'lucide-react';

interface EngineItem {
  id: string;
  number: string;
  title: string;
  category: string;
  description: string;
  metrics: string;
  codeSnippet: string;
}

const engines: EngineItem[] = [
  {
    id: 'motion',
    number: '01',
    title: 'Motion & Animation Concepts',
    category: 'Motion Design',
    description:
      'Describe smooth motion paths, camera movement, and interactive transitions in plain language to generate animation timing and motion code.',
    metrics: 'Smooth Motion · Animation Code · Reusable Presets',
    codeSnippet: 'omnia.synthesize({\n  trajectory: "procedural_spiral",\n  damping: 0.18,\n  fps: 60\n});',
  },
  {
    id: 'director',
    number: '02',
    title: 'Omnia Art Direction',
    category: 'Creative Control',
    description:
      'Explore lighting mood, focal depth, and color palettes with structured creative briefs and visual direction prompts.',
    metrics: 'Lighting Briefs · Color Palettes · Art Direction',
    codeSnippet: 'omnia.setLighting({\n  lumens: 1200,\n  tint: "#EB3B2D",\n  falloff: "cinematic_soft"\n});',
  },
  {
    id: 'shader',
    number: '03',
    title: 'Interactive Visual Shaders',
    category: 'Code & WebGL',
    description:
      'Create custom WebGL and Three.js visual effects, background gradients, and interactive graphics you can copy straight into web projects.',
    metrics: 'GLSL · WebGL2 · Three.js Ready',
    codeSnippet: 'vec3 color = mix(obsidian, crimson, smoothstep(0.2, 0.8, wave));',
  },
  {
    id: 'typography',
    number: '04',
    title: 'Expressive Editorial Typography',
    category: 'Editorial Motion',
    description:
      'Pair serif headlines, display weights, and animated typography layouts tailored for brand sites, posters, and title sequences.',
    metrics: 'Variable Fonts · Editorial Layouts · SVG/CSS',
    codeSnippet: 'omnia.animateType({\n  font: "Instrument Serif",\n  weight: [400, 700],\n  velocity: 1.4\n});',
  },
];

export const StudioEngines: React.FC<{ onLaunch: () => void }> = ({ onLaunch }) => {
  const [activeEngine, setActiveEngine] = useState<string>('motion');

  const current = engines.find((e) => e.id === activeEngine) || engines[0];

  return (
    <section
      id="studio"
      className="py-20 md:py-28 px-6 sm:px-10 md:px-20 lg:px-28 bg-[#F8F8FA] dark:bg-black border-t border-neutral-200 dark:border-neutral-900 selection:bg-[#eb3b2d] selection:text-white"
    >
      <div className="max-w-6xl mx-auto">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 md:mb-16 gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-600 dark:text-neutral-400 mb-3 tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#eb3b2d]" />
              <span>Studio Modules</span>
              <span>·</span>
              <span>Available in Omnia</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-medium tracking-tight text-neutral-950 dark:text-white leading-tight">
              Four Creative Modules.
              <br />
              <span className="text-neutral-500">One Unified Workspace.</span>
            </h2>
          </div>

          <p className="text-neutral-600 dark:text-neutral-400 text-sm md:text-base max-w-md leading-relaxed">
            Built for designers, creators, and developers who want fast visual exploration without losing typographic or creative control.
          </p>
        </div>

        {/* Asymmetric Interactive Showcase Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Numbered Service List */}
          <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
            {engines.map((engine) => {
              const isSelected = engine.id === activeEngine;
              return (
                <motion.button
                  key={engine.id}
                  type="button"
                  onClick={() => setActiveEngine(engine.id)}
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={`w-full text-left p-5 sm:p-6 rounded-xl border transition-colors duration-200 cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-neutral-950 border-[#DC2626]/60 dark:border-neutral-700 shadow-md'
                      : 'bg-white/60 dark:bg-transparent border-neutral-200 dark:border-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-800 hover:bg-white dark:hover:bg-neutral-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-mono font-medium ${
                          isSelected ? 'text-[#DC2626] dark:text-[#eb3b2d]' : 'text-neutral-500'
                        }`}
                      >
                        {engine.number}.
                      </span>
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">
                        {engine.category}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#eb3b2d] animate-pulse" />
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-neutral-950 dark:text-white tracking-tight">
                    {engine.title}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed line-clamp-2">
                    {engine.description}
                  </p>
                </motion.button>
              );
            })}
          </div>

          {/* Right Column: Live Module Inspector */}
          <div className="lg:col-span-7 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950/90 p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-sm dark:shadow-none">
            <div
              className="absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-10 blur-[90px] pointer-events-none"
              style={{ background: 'radial-gradient(circle, #eb3b2d 0%, transparent 80%)' }}
            />

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-6 border-b border-neutral-200 dark:border-neutral-900 text-xs text-neutral-600 dark:text-neutral-400">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[#DC2626] dark:text-[#eb3b2d]">
                    {current.number}
                  </span>
                  <span className="text-neutral-950 dark:text-white font-medium">
                    {current.title}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-neutral-500">
                  {current.metrics}
                </div>
              </div>

              <div className="my-7">
                <p className="text-base md:text-lg text-neutral-800 dark:text-neutral-200 leading-relaxed">
                  {current.description}
                </p>
              </div>

              {/* Code Snippet Preview (intentionally dark code terminal) */}
              <div
                data-keep-dark="true"
                className="rounded-xl bg-[#0B0B0E] border border-neutral-800 p-4 font-mono text-xs text-neutral-300"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-800 text-[11px] text-neutral-400">
                  <span>example_preset.ts</span>
                  <span className="text-[#eb3b2d]">PREVIEW SNIPPET</span>
                </div>
                <pre className="overflow-x-auto text-neutral-200 text-xs leading-5">
                  <code>{current.codeSnippet}</code>
                </pre>
              </div>
            </div>

            <div className="pt-7 mt-6 border-t border-neutral-200 dark:border-neutral-900 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-neutral-600 dark:text-neutral-400">
                Available inside Omnia Workspace
              </div>
              <button
                type="button"
                onClick={onLaunch}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-950 dark:bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Try in Omnia</span>
                <ArrowUpRight size={13} className="text-[#eb3b2d]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
