import fs from 'fs';
import path from 'path';
import { SITE_HOST } from '../src/config/siteConfig';

interface DiagramSpec {
  articleNumber: number;
  figureNumber: string;
  filename: string;
  title: string;
  subtitle: string;
  footerCaption: string;
  bodySvg: string;
}

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapSvg(spec: DiagramSpec): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${esc(spec.title)}">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1a2030" stroke-width="0.8" opacity="0.55"/>
    </pattern>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b0e15"/>
      <stop offset="100%" stop-color="#07090e"/>
    </linearGradient>
    <marker id="arrCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8"/></marker>
    <marker id="arrRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#EB3B2D"/></marker>
    <marker id="arrAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#F59E0B"/></marker>
    <marker id="arrGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399"/></marker>
    <marker id="arrViolet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#A78BFA"/></marker>
    <marker id="arrMuted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8"/></marker>
  </defs>
  <rect width="1200" height="675" fill="url(#bgGrad)"/>
  <rect width="1200" height="675" fill="url(#grid)"/>
  <rect x="0" y="0" width="1200" height="3" fill="#EB3B2D"/>
  <text x="48" y="38" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="600" letter-spacing="2" fill="#EB3B2D">FIG ${esc(spec.figureNumber)}  ·  VIZRA TECHNICAL EDITORIAL</text>
  <text x="48" y="66" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="700" fill="#f1f5f9">${esc(spec.title)}</text>
  <text x="48" y="88" font-family="Inter,system-ui,sans-serif" font-size="14" fill="#94a3b8">${esc(spec.subtitle)}</text>
  <line x1="48" y1="104" x2="1152" y2="104" stroke="#242c3e" stroke-width="1"/>
  ${spec.bodySvg}
  <line x1="48" y1="636" x2="1152" y2="636" stroke="#242c3e" stroke-width="1"/>
  <text x="48" y="657" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#94a3b8">${esc(spec.footerCaption)}</text>
  <text x="1152" y="657" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#94a3b8">${esc(`${SITE_HOST}/blog`)}</text>
</svg>
`;
}

function cardBox(
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  tag: string,
  heading: string,
  lines: string[]
): string {
  const lineSvg = lines
    .map(
      (line, idx) =>
        `<text x="${x + 18}" y="${y + 84 + idx * 21}" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">${esc(line)}</text>`
    )
    .join('\n      ');
  return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#111520" stroke="${accent}" stroke-width="1.4"/>
      <rect x="${x}" y="${y}" width="${w}" height="34" rx="12" fill="${accent}" fill-opacity="0.14"/>
      <text x="${x + 18}" y="${y + 22}" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="700" fill="${accent}">${esc(tag)}</text>
      <text x="${x + 18}" y="${y + 58}" font-family="Inter,system-ui,sans-serif" font-size="15.5" font-weight="700" fill="#f1f5f9">${esc(heading)}</text>
      ${lineSvg}`;
}

const DIAGRAMS: DiagramSpec[] = [
  // ARTICLE 01
  {
    articleNumber: 1,
    figureNumber: '1.1',
    filename: '01-ai-paradigm-timeline.svg',
    title: 'Seventy-Year Evolution of Artificial Intelligence Paradigms',
    subtitle: 'Architectural progression from handcrafted symbolic rules to foundation models and test-time reasoning agents',
    footerCaption: 'Fig. 1.1 — Six major AI paradigms across representation, learning mechanism, and primary bottleneck (1950–2026)',
    bodySvg: `
      <line x1="72" y1="364" x2="1128" y2="364" stroke="#334155" stroke-width="2.5" marker-end="url(#arrRed)"/>
      ${cardBox(48, 128, 344, 198, '#38BDF8', '1950–1969 · SYMBOLIC AI', 'Logic & Heuristic Search', [
        'Explicit rules & formal theorem provers',
        'Logic Theorist, SHRDLU, early game search',
        'Bottleneck: brittle outside micro-worlds',
      ])}
      ${cardBox(428, 128, 344, 198, '#F59E0B', '1970–1989 · EXPERT SYSTEMS', 'Handcrafted Knowledge Bases', [
        'IF–THEN inference engines (MYCIN, XCON)',
        'High maintenance & knowledge acquisition',
        'Triggered two funding winters on ceiling',
      ])}
      ${cardBox(808, 128, 344, 198, '#34D399', '1986–2011 · STATISTICAL ML', 'Probabilistic Pattern Learning', [
        'Backpropagation, SVMs, Random Forests',
        'Data-driven feature weighting & kernels',
        'Bottleneck: manual feature engineering',
      ])}
      <circle cx="220" cy="364" r="7" fill="#38BDF8"/><circle cx="600" cy="364" r="7" fill="#F59E0B"/><circle cx="980" cy="364" r="7" fill="#34D399"/>
      <line x1="220" y1="326" x2="220" y2="357" stroke="#38BDF8" stroke-width="1.5"/>
      <line x1="600" y1="326" x2="600" y2="357" stroke="#F59E0B" stroke-width="1.5"/>
      <line x1="980" y1="326" x2="980" y2="357" stroke="#34D399" stroke-width="1.5"/>
      ${cardBox(48, 404, 344, 198, '#A78BFA', '2012–2016 · DEEP LEARNING', 'GPU-Accelerated Hierarchies', [
        'AlexNet (2012), ResNets, Deep RL (AlphaGo)',
        'End-to-end representation learning on GPUs',
        'Task-specific labeled datasets required',
      ])}
      ${cardBox(428, 404, 344, 198, '#EB3B2D', '2017–2023 · TRANSFORMERS', 'Self-Attention & Scaling Laws', [
        'BERT, GPT, T5 & multimodal encoders',
        'Self-supervised pre-training at web scale',
        'RLHF alignment unlocks general assistants',
      ])}
      ${cardBox(808, 404, 344, 198, '#38BDF8', '2024–2026 · REASONING & AGENTS', 'Test-Time Compute & Tool Use', [
        'Verified reasoning chains & code execution',
        'Grounded retrieval, memory & tool orchestration',
        'Focus: reliability, provenance & governance',
      ])}
      <circle cx="220" cy="364" r="3" fill="#0b0e15"/><circle cx="600" cy="364" r="3" fill="#0b0e15"/><circle cx="980" cy="364" r="3" fill="#0b0e15"/>
      <line x1="220" y1="371" x2="220" y2="404" stroke="#A78BFA" stroke-width="1.5"/>
      <line x1="600" y1="371" x2="600" y2="404" stroke="#EB3B2D" stroke-width="1.5"/>
      <line x1="980" y1="371" x2="980" y2="404" stroke="#38BDF8" stroke-width="1.5"/>
    `,
  },
  {
    articleNumber: 1,
    figureNumber: '1.2',
    filename: '02-pretraining-vs-test-time-scaling.svg',
    title: 'Dual Scaling Axes: Pre-Training vs. Test-Time Compute',
    subtitle: 'How frontier systems combine static parameter knowledge with adaptive inference-time search and verification',
    footerCaption: 'Fig. 1.2 — Pre-training FLOPs scaling (Chinchilla regime) paired with test-time reasoning search & verification',
    bodySvg: `
      ${cardBox(48, 134, 526, 466, '#38BDF8', 'AXIS 01 · PRE-TRAINING COMPUTE', 'Scaling Parameters, Data & Training FLOPs', [
        'Learns broad world priors across trillions of tokens',
        'Follows predictable power-law loss reductions',
        'Fixed compute budget per output token at inference',
      ])}
      <rect x="74" y="308" width="474" height="202" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <line x1="110" y1="478" x2="520" y2="478" stroke="#475569" stroke-width="1.5"/>
      <line x1="110" y1="478" x2="110" y2="332" stroke="#475569" stroke-width="1.5"/>
      <path d="M 122 346 Q 210 426, 505 462" fill="none" stroke="#38BDF8" stroke-width="3"/>
      <text x="275" y="498" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#94a3b8">Training Compute (FLOPs, log scale)</text>
      <text x="126" y="340" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#38BDF8">Cross-Entropy Loss L(C)</text>
      <rect x="74" y="524" width="474" height="54" rx="8" fill="#161b28" stroke="#242c3e"/>
      <text x="92" y="556" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#cbd5e1">Constraint: High-quality public text exhaustion &amp; cluster power</text>

      ${cardBox(626, 134, 526, 466, '#EB3B2D', 'AXIS 02 · TEST-TIME REASONING COMPUTE', 'Adaptive Deliberation, Tools & Verifiers', [
        'Allocates variable thinking tokens by task hardness',
        'Executes code, tests hypotheses & checks citations',
        'Trained via RLVR on verifiable math & software tasks',
      ])}
      <rect x="652" y="308" width="474" height="202" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <rect x="676" y="352" width="110" height="58" rx="8" fill="#161b28" stroke="#F59E0B"/>
      <text x="731" y="386" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#F59E0B">Plan / Draft</text>
      <line x1="786" y1="381" x2="826" y2="381" stroke="#EB3B2D" stroke-width="2" marker-end="url(#arrRed)"/>
      <rect x="832" y="352" width="120" height="58" rx="8" fill="#161b28" stroke="#EB3B2D"/>
      <text x="892" y="386" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#EB3B2D">Tool / Verify</text>
      <line x1="952" y1="381" x2="992" y2="381" stroke="#34D399" stroke-width="2" marker-end="url(#arrGreen)"/>
      <rect x="998" y="352" width="106" height="58" rx="8" fill="#161b28" stroke="#34D399"/>
      <text x="1051" y="386" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#34D399">Answer</text>
      <path d="M 892 410 L 892 458 L 731 458 L 731 416" fill="none" stroke="#F59E0B" stroke-width="1.8" stroke-dasharray="6,4" marker-end="url(#arrAmber)"/>
      <text x="812" y="476" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#F59E0B">Iterative Self-Correction Loop</text>
      <rect x="652" y="524" width="474" height="54" rx="8" fill="#161b28" stroke="#242c3e"/>
      <text x="670" y="556" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#cbd5e1">Trade-off: Higher accuracy vs. latency &amp; per-query token cost</text>
    `,
  },

  // ARTICLE 02
  {
    articleNumber: 2,
    figureNumber: '2.1',
    filename: '01-ai-ml-dl-taxonomy.svg',
    title: 'Untangling the AI Stack: Concentric Scope & Architecture',
    subtitle: 'Precise technical boundaries separating Artificial Intelligence, Machine Learning, Deep Learning, and Generative AI',
    footerCaption: 'Fig. 2.1 — Nested hierarchy of AI subfields showing core mechanisms and production examples at each layer',
    bodySvg: `
      <rect x="48" y="128" width="660" height="480" rx="18" fill="#111520" stroke="#38BDF8" stroke-width="1.8"/>
      <text x="74" y="160" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#38BDF8">ARTIFICIAL INTELLIGENCE (Broad Discipline)</text>
      <text x="74" y="182" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">Rule engines, planning, search, robotics, logic &amp; statistical learning</text>

      <rect x="86" y="206" width="584" height="378" rx="16" fill="#0d1320" stroke="#34D399" stroke-width="1.8"/>
      <text x="112" y="238" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#34D399">MACHINE LEARNING (Data-Driven Generalization)</text>
      <text x="112" y="260" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">Linear models, GBDTs (XGBoost), SVMs, clustering, RL</text>

      <rect x="124" y="284" width="508" height="276" rx="14" fill="#121626" stroke="#A78BFA" stroke-width="1.8"/>
      <text x="150" y="316" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#A78BFA">DEEP LEARNING (Multi-Layer Neural Representations)</text>
      <text x="150" y="338" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">CNNs, RNNs, Transformers, Graph Neural Nets, Vision Encoders</text>

      <rect x="162" y="366" width="432" height="170" rx="12" fill="#1b1216" stroke="#EB3B2D" stroke-width="2"/>
      <text x="188" y="398" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#EB3B2D">GENERATIVE &amp; AGENTIC AI</text>
      <text x="188" y="424" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#f1f5f9">LLMs, Diffusion Models, Multimodal Foundation Models</text>
      <text x="188" y="448" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Synthesizes novel text, code, images, audio &amp; tool plans</text>
      <text x="188" y="476" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#fca5a5">Capability Horizon Today: Narrow-to-Broad ANI</text>
      <text x="188" y="500" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#94a3b8">(AGI &amp; ASI remain unachieved open research targets)</text>

      ${cardBox(740, 128, 412, 146, '#38BDF8', 'PARADIGM 01', 'Symbolic & Rule-Based', [
        'Deterministic logic & constraint solvers',
        'Auditable, zero hallucinations, rigid domain',
      ])}
      ${cardBox(740, 294, 412, 146, '#34D399', 'PARADIGM 02', 'Statistical & Classical ML', [
        'Dominates tabular finance, fraud & forecasting',
        'Fast inference, interpretable feature weights',
      ])}
      ${cardBox(740, 460, 412, 148, '#EB3B2D', 'PARADIGM 03', 'Neural Foundation & Agents', [
        'Unstructured text, vision, audio & code',
        'High generality; requires grounding & guardrails',
      ])}
    `,
  },
  {
    articleNumber: 2,
    figureNumber: '2.2',
    filename: '02-six-building-blocks-agent-loop.svg',
    title: 'Six Core Technical Building Blocks of a Rational AI System',
    subtitle: 'Closed-loop perception, internal representation, reasoning, planning, actuation, and continuous learning',
    footerCaption: 'Fig. 2.2 — How modern AI systems sense environment state, plan actions, execute outputs, and update from feedback',
    bodySvg: `
      ${cardBox(48, 138, 336, 178, '#38BDF8', '01 · PERCEPTION', 'Sensing & Tokenization', [
        'Ingests text, vision, audio, or telemetry',
        'Normalizes noisy inputs into structured tensors',
      ])}
      ${cardBox(432, 138, 336, 178, '#A78BFA', '02 · REPRESENTATION', 'Latent World & Vector State', [
        'Encodes entities, geometry & semantic relations',
        'Maintains context window & external memory',
      ])}
      ${cardBox(816, 138, 336, 178, '#F59E0B', '03 · REASONING', 'Inference & Verification', [
        'Combines probabilistic beliefs & constraints',
        'Evaluates hypotheses & checks source evidence',
      ])}
      <line x1="384" y1="227" x2="428" y2="227" stroke="#38BDF8" stroke-width="2.2" marker-end="url(#arrCyan)"/>
      <line x1="768" y1="227" x2="812" y2="227" stroke="#A78BFA" stroke-width="2.2" marker-end="url(#arrViolet)"/>
      <line x1="984" y1="316" x2="984" y2="394" stroke="#F59E0B" stroke-width="2.2" marker-end="url(#arrAmber)"/>

      ${cardBox(816, 398, 336, 178, '#EB3B2D', '04 · PLANNING', 'Multi-Step Goal Decomposition', [
        'Orders sub-tasks, tool calls & fallback paths',
        'Balances latency, cost & safety policies',
      ])}
      ${cardBox(432, 398, 336, 178, '#34D399', '05 · ACTUATION', 'Response & Tool Execution', [
        'Emits structured text, code, API calls or controls',
        'Produces measurable state change in world',
      ])}
      ${cardBox(48, 398, 336, 178, '#38BDF8', '06 · LEARNING', 'Evaluation & Feedback Update', [
        'Measures error, reward or human preference',
        'Updates weights, prompts or retrieval indexes',
      ])}
      <line x1="816" y1="487" x2="772" y2="487" stroke="#EB3B2D" stroke-width="2.2" marker-end="url(#arrRed)"/>
      <line x1="432" y1="487" x2="388" y2="487" stroke="#34D399" stroke-width="2.2" marker-end="url(#arrGreen)"/>
      <line x1="216" y1="398" x2="216" y2="320" stroke="#38BDF8" stroke-width="2.2" stroke-dasharray="6,4" marker-end="url(#arrCyan)"/>
    `,
  },

  // ARTICLE 03
  {
    articleNumber: 3,
    figureNumber: '3.1',
    filename: '01-ml-training-lifecycle.svg',
    title: 'End-to-End Machine Learning Lifecycle & MLOps Loop',
    subtitle: 'From raw operational data and disciplined train/validation/test splits to production drift monitoring',
    footerCaption: 'Fig. 3.1 — Production machine learning workflow emphasizing leak-free validation and continuous drift detection',
    bodySvg: `
      ${cardBox(48, 152, 200, 210, '#38BDF8', 'STAGE 01', 'Data & Splits', [
        'Clean & label',
        'Train / Val / Test',
        'Zero leakage',
      ])}
      ${cardBox(274, 152, 200, 210, '#A78BFA', 'STAGE 02', 'Feature Pipeline', [
        'Scaling & encoding',
        'Fit on train only',
        'Reproducible transforms',
      ])}
      ${cardBox(500, 152, 200, 210, '#EB3B2D', 'STAGE 03', 'Optimization', [
        'Minimize loss L(θ)',
        'Gradient descent',
        'L1/L2 regularization',
      ])}
      ${cardBox(726, 152, 200, 210, '#F59E0B', 'STAGE 04', 'Cross-Validation', [
        'k-fold evaluation',
        'PR-AUC / F1 / RMSE',
        'Holdout test audit',
      ])}
      ${cardBox(952, 152, 200, 210, '#34D399', 'STAGE 05', 'Serve & Monitor', [
        'Latency SLA',
        'Data & concept drift',
        'Triggered retraining',
      ])}
      <line x1="248" y1="257" x2="270" y2="257" stroke="#38BDF8" stroke-width="2" marker-end="url(#arrCyan)"/>
      <line x1="474" y1="257" x2="496" y2="257" stroke="#A78BFA" stroke-width="2" marker-end="url(#arrViolet)"/>
      <line x1="700" y1="257" x2="722" y2="257" stroke="#EB3B2D" stroke-width="2" marker-end="url(#arrRed)"/>
      <line x1="926" y1="257" x2="948" y2="257" stroke="#F59E0B" stroke-width="2" marker-end="url(#arrAmber)"/>
      <path d="M 1052 362 L 1052 436 L 148 436 L 148 366" fill="none" stroke="#34D399" stroke-width="2" stroke-dasharray="7,5" marker-end="url(#arrGreen)"/>
      <text x="600" y="425" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#34D399">Production Telemetry, Drift Alerts &amp; Scheduled Retraining Feedback Loop</text>
      <rect x="48" y="472" width="1104" height="126" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="72" y="504" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#EB3B2D">EMPIRICAL RISK MINIMIZATION OBJECTIVE</text>
      <text x="72" y="534" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" fill="#f1f5f9">θ* = arg min  (1 / N) Σ L( f_θ(x_i), y_i )  +  λ · Ω(θ)</text>
      <text x="72" y="566" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">Balances training accuracy against regularization penalty Ω(θ) so learned rules generalize reliably to unseen production data.</text>
    `,
  },
  {
    articleNumber: 3,
    figureNumber: '3.2',
    filename: '02-bias-variance-tradeoff.svg',
    title: 'Generalization Error: The Bias–Variance Trade-Off',
    subtitle: 'Balancing model capacity between systematic underfitting and noise-memorizing overfitting',
    footerCaption: 'Fig. 3.2 — Training error decreases monotonically with capacity while validation error reaches a U-shaped optimum',
    bodySvg: `
      <rect x="48" y="128" width="740" height="474" rx="12" fill="#111520" stroke="#242c3e" stroke-width="1.4"/>
      <line x1="112" y1="530" x2="740" y2="530" stroke="#64748b" stroke-width="1.8"/>
      <line x1="112" y1="530" x2="112" y2="174" stroke="#64748b" stroke-width="1.8"/>
      <rect x="366" y="174" width="128" height="356" fill="#34D399" fill-opacity="0.08"/>
      <line x1="430" y1="174" x2="430" y2="530" stroke="#34D399" stroke-width="1.8" stroke-dasharray="6,5"/>
      <text x="430" y="164" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" font-weight="700" fill="#34D399">OPTIMAL CAPACITY</text>
      <path d="M 134 228 Q 280 410, 430 456 T 720 502" fill="none" stroke="#38BDF8" stroke-width="3"/>
      <path d="M 134 210 Q 280 390, 430 356 T 720 222" fill="none" stroke="#EB3B2D" stroke-width="3"/>
      <line x1="112" y1="484" x2="740" y2="484" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,4"/>
      <text x="698" y="476" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" fill="#94a3b8">Irreducible Noise σ²</text>
      <text x="585" y="246" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#EB3B2D">Validation / Test Error</text>
      <text x="585" y="514" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#38BDF8">Training Error</text>
      <text x="230" y="564" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#F59E0B">← UNDERFITTING (High Bias)</text>
      <text x="615" y="564" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#EB3B2D">OVERFITTING (High Variance) →</text>
      <text x="426" y="588" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Model Complexity / Capacity</text>

      ${cardBox(814, 128, 338, 146, '#F59E0B', 'UNDERFITTING', 'High Bias Regime', [
        'Model too rigid for true signal',
        'Fix: richer features, higher capacity',
      ])}
      ${cardBox(814, 292, 338, 146, '#34D399', 'SWEET SPOT', 'Strong Generalization', [
        'Captures true signal, ignores noise',
        'Verified via k-fold cross-validation',
      ])}
      ${cardBox(814, 456, 338, 146, '#EB3B2D', 'OVERFITTING', 'High Variance Regime', [
        'Memorizes training quirks & noise',
        'Fix: more data, L1/L2, early stopping',
      ])}
    `,
  },

  // ARTICLE 04
  {
    articleNumber: 4,
    figureNumber: '4.1',
    filename: '01-hierarchical-feature-learning.svg',
    title: 'Hierarchical Representation Learning in Deep Networks',
    subtitle: 'Replacing brittle handcrafted feature extractors with end-to-end compositional abstraction layers',
    footerCaption: 'Fig. 4.1 — Each hidden layer composes lower-level primitives into progressively more abstract semantic representations',
    bodySvg: `
      ${cardBox(48, 168, 240, 296, '#94a3b8', 'INPUT TENSOR', 'Raw Observations', [
        'Pixels (H × W × 3)',
        'Audio waveforms',
        'Subword token IDs',
        'Unstructured signals',
      ])}
      ${cardBox(336, 168, 240, 296, '#38BDF8', 'EARLY LAYERS', 'Local Primitives', [
        'Oriented edges & color',
        'Phonetic frequencies',
        'Lexical syntax patterns',
        'Shared across domains',
      ])}
      ${cardBox(624, 168, 240, 296, '#A78BFA', 'MIDDLE LAYERS', 'Compositional Motifs', [
        'Textures & object parts',
        'Phrases & entity roles',
        'Multi-scale structure',
        'Residual skip pathways',
      ])}
      ${cardBox(912, 168, 240, 296, '#EB3B2D', 'DEEP LAYERS', 'Semantic Concepts', [
        'Objects, intent & logic',
        'Cross-modal embeddings',
        'Task logits / generation',
        'Linear separability',
      ])}
      <line x1="288" y1="316" x2="332" y2="316" stroke="#38BDF8" stroke-width="2.4" marker-end="url(#arrCyan)"/>
      <line x1="576" y1="316" x2="620" y2="316" stroke="#A78BFA" stroke-width="2.4" marker-end="url(#arrViolet)"/>
      <line x1="864" y1="316" x2="908" y2="316" stroke="#EB3B2D" stroke-width="2.4" marker-end="url(#arrRed)"/>
      <path d="M 1032 464 L 1032 528 L 168 528 L 168 468" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-dasharray="7,5" marker-end="url(#arrAmber)"/>
      <text x="600" y="556" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#F59E0B">End-to-End Backpropagation Updates All Layer Filters Jointly via Mixed Precision (BF16 / FP8)</text>
    `,
  },
  {
    articleNumber: 4,
    figureNumber: '4.2',
    filename: '02-deep-learning-architectures.svg',
    title: 'Four Core Architectural Families of Modern Deep Learning',
    subtitle: 'Inductive biases, parallelization profiles, and primary production workloads across neural families',
    footerCaption: 'Fig. 4.2 — Comparing spatial convolution, sequential state spaces, iterative diffusion, and attention/MoE scaling',
    bodySvg: `
      ${cardBox(48, 132, 532, 224, '#38BDF8', 'FAMILY 01 · SPATIAL', 'CNNs & Residual Networks', [
        'Inductive bias: local translation equivariance',
        'Skip connections (y = F(x) + x) enable 100+ layers',
        'Workloads: edge vision, medical imaging, detection',
        'Cost: linear in spatial pixels; highly cache-friendly',
      ])}
      ${cardBox(620, 132, 532, 224, '#F59E0B', 'FAMILY 02 · SEQUENTIAL', 'RNNs, LSTMs & State Space Models', [
        'Inductive bias: compressed recurrent hidden state',
        'Modern SSMs (Mamba) achieve O(N) sequence scaling',
        'Workloads: streaming audio, long telemetry, genomics',
        'Trade-off: finite state compression vs. exact recall',
      ])}
      ${cardBox(48, 382, 532, 224, '#A78BFA', 'FAMILY 03 · LATENT GENERATIVE', 'VAEs, GANs & Latent Diffusion', [
        'Inductive bias: progressive denoising in latent space',
        'Matches complex continuous distributions stably',
        'Workloads: image, video, audio & 3D protein design',
        'Trade-off: multi-step sampling latency at inference',
      ])}
      ${cardBox(620, 382, 532, 224, '#EB3B2D', 'FAMILY 04 · ATTENTION & SPARSE', 'Transformers & Mixture-of-Experts', [
        'Inductive bias: global content-based self-attention',
        'MoE activates sparse expert FFNs per token',
        'Workloads: frontier LLMs, multimodal & code models',
        'Scaling: highest GPU tensor-core utilization',
      ])}
    `,
  },

  // ARTICLE 05
  {
    articleNumber: 5,
    figureNumber: '5.1',
    filename: '01-artificial-neuron-forward-backprop.svg',
    title: 'Inside the Artificial Neuron: Forward Pass & Backpropagation',
    subtitle: 'Linear dot-product aggregation, nonlinear activation, loss evaluation, and chain-rule gradient credit assignment',
    footerCaption: 'Fig. 5.1 — Forward signal computation z = w·x + b → a = σ(z) paired with reverse-mode automatic differentiation',
    bodySvg: `
      <rect x="48" y="136" width="1104" height="328" rx="14" fill="#111520" stroke="#242c3e" stroke-width="1.4"/>
      <text x="74" y="168" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#38BDF8">FORWARD PROPAGATION (Inference &amp; Loss Evaluation)</text>
      <circle cx="148" cy="232" r="24" fill="#161b28" stroke="#38BDF8" stroke-width="1.8"/><text x="148" y="237" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" fill="#f1f5f9">x₁</text>
      <circle cx="148" cy="306" r="24" fill="#161b28" stroke="#38BDF8" stroke-width="1.8"/><text x="148" y="311" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" fill="#f1f5f9">x₂</text>
      <circle cx="148" cy="380" r="24" fill="#161b28" stroke="#38BDF8" stroke-width="1.8"/><text x="148" y="385" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" fill="#f1f5f9">x₃</text>

      <line x1="172" y1="232" x2="342" y2="294" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <line x1="172" y1="306" x2="340" y2="306" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <line x1="172" y1="380" x2="342" y2="318" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <text x="255" y="246" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#94a3b8">w₁</text>
      <text x="255" y="299" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#94a3b8">w₂</text>
      <text x="255" y="370" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#94a3b8">w₃</text>

      <rect x="346" y="256" width="188" height="100" rx="12" fill="#0b0e15" stroke="#A78BFA" stroke-width="1.8"/>
      <text x="440" y="294" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#A78BFA">LINEAR AGGREGATION</text>
      <text x="440" y="324" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" fill="#f1f5f9">z = Σ wᵢxᵢ + b</text>

      <line x1="534" y1="306" x2="588" y2="306" stroke="#A78BFA" stroke-width="2.2" marker-end="url(#arrViolet)"/>

      <rect x="594" y="256" width="192" height="100" rx="12" fill="#0b0e15" stroke="#34D399" stroke-width="1.8"/>
      <text x="690" y="294" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#34D399">NONLINEAR ACTIVATION</text>
      <text x="690" y="324" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" fill="#f1f5f9">a = GELU(z)</text>

      <line x1="786" y1="306" x2="844" y2="306" stroke="#34D399" stroke-width="2.2" marker-end="url(#arrGreen)"/>

      <rect x="850" y="256" width="268" height="100" rx="12" fill="#0b0e15" stroke="#EB3B2D" stroke-width="1.8"/>
      <text x="984" y="294" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="700" fill="#EB3B2D">PREDICTION &amp; LOSS</text>
      <text x="984" y="324" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13.5" fill="#f1f5f9">L(ŷ, y) = -log p(y)</text>

      <path d="M 984 356 L 984 422 L 440 422 L 440 362" fill="none" stroke="#EB3B2D" stroke-width="2.2" stroke-dasharray="7,5" marker-end="url(#arrRed)"/>
      <text x="712" y="446" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#EB3B2D">BACKPROPAGATION: ∂L/∂w = (∂L/∂a) · (∂a/∂z) · x</text>

      <rect x="48" y="490" width="1104" height="114" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="74" y="524" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#F59E0B">WHY NONLINEARITY IS ESSENTIAL</text>
      <text x="74" y="554" font-family="Inter,system-ui,sans-serif" font-size="13.5" fill="#cbd5e1">Without a nonlinear activation σ(z), stacking 100 linear layers collapses algebraically into a single matrix multiplication W_total · x.</text>
      <text x="74" y="580" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">Residual connections, LayerNorm/RMSNorm, and careful initialization keep ∂L/∂w from vanishing or exploding across depth.</text>
    `,
  },
  {
    articleNumber: 5,
    figureNumber: '5.2',
    filename: '02-activation-functions-calibration.svg',
    title: 'Modern Activation Functions & Confidence Calibration',
    subtitle: 'How smooth activations (ReLU, GELU, SiLU) shape gradient flow and temperature scaling (T > 1) calibrates probabilities',
    footerCaption: 'Fig. 5.2 — Comparison of modern nonlinear activation curves and post-hoc temperature scaling for calibrated logits',
    bodySvg: `
      <rect x="48" y="130" width="540" height="474" rx="12" fill="#111520" stroke="#38BDF8" stroke-width="1.4"/>
      <text x="72" y="162" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#38BDF8">ACTIVATION SIGNAL CURVES</text>
      <rect x="74" y="182" width="488" height="278" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <line x1="104" y1="382" x2="536" y2="382" stroke="#475569" stroke-width="1.4"/>
      <line x1="318" y1="202" x2="318" y2="442" stroke="#475569" stroke-width="1.4"/>
      <polyline points="116,382 318,382 512,216" fill="none" stroke="#F59E0B" stroke-width="2.5"/>
      <path d="M 116 382 Q 250 385, 290 396 Q 318 386, 354 348 L 512 224" fill="none" stroke="#38BDF8" stroke-width="2.8"/>
      <path d="M 116 382 Q 240 394, 286 402 Q 318 390, 360 356 L 512 232" fill="none" stroke="#A78BFA" stroke-width="2.2" stroke-dasharray="5,4"/>
      <text x="415" y="216" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#F59E0B">ReLU: max(0, x)</text>
      <text x="415" y="238" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#38BDF8">GELU: x · Φ(x)</text>
      <text x="415" y="260" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#A78BFA">SiLU: x · σ(x)</text>
      <text x="74" y="492" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">Smooth non-monotonic curves (GELU/SiLU) preserve</text>
      <text x="74" y="516" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">small negative gradients and eliminate dead ReLU units</text>
      <text x="74" y="540" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">in deep Transformer feed-forward blocks (SwiGLU).</text>

      <rect x="612" y="130" width="540" height="474" rx="12" fill="#111520" stroke="#EB3B2D" stroke-width="1.4"/>
      <text x="636" y="162" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#EB3B2D">CONFIDENCE CALIBRATION · TEMPERATURE SCALING</text>
      <rect x="638" y="182" width="488" height="278" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <line x1="686" y1="426" x2="1086" y2="426" stroke="#475569" stroke-width="1.4"/>
      <line x1="686" y1="426" x2="686" y2="206" stroke="#475569" stroke-width="1.4"/>
      <line x1="686" y1="426" x2="1066" y2="216" stroke="#34D399" stroke-width="2" stroke-dasharray="6,4"/>
      <path d="M 686 426 Q 890 412, 1066 254" fill="none" stroke="#EB3B2D" stroke-width="3"/>
      <text x="875" y="256" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#34D399">Ideal Calibration (T &gt; 1)</text>
      <text x="905" y="378" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#EB3B2D">Overconfident Deep Net</text>
      <text x="886" y="450" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#94a3b8">Predicted Confidence vs. Empirical Accuracy</text>
      <rect x="638" y="476" width="488" height="106" rx="8" fill="#161b28" stroke="#242c3e"/>
      <text x="658" y="508" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="13" fill="#34D399">p_cal = softmax( z / T )   where T &gt; 1</text>
      <text x="658" y="538" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Dividing output logits by a learned scalar T softens overconfident</text>
      <text x="658" y="560" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">probability spikes without changing top-1 class accuracy.</text>
    `,
  },

  // ARTICLE 06
  {
    articleNumber: 6,
    figureNumber: '6.1',
    filename: '01-ai-hardware-evolution.svg',
    title: 'Eight Decades of Computing Hardware Driving AI',
    subtitle: 'From sequential von Neumann vacuum-tube machines to systolic tensor accelerators and rack-scale AI fabrics',
    footerCaption: 'Fig. 6.1 — Hardware transitions that unlocked successive orders of magnitude in matrix compute density (1946–2026)',
    bodySvg: `
      ${cardBox(48, 138, 256, 444, '#94a3b8', '1946–1985', 'Scalar Von Neumann', [
        'Vacuum tubes → CMOS',
        'Single-thread CPUs',
        'Lisp workstations',
        'Memory: KB to MB',
        'Suited to symbolic logic',
        'Failed dense matrix scale',
      ])}
      ${cardBox(332, 138, 256, 444, '#38BDF8', '2006–2016', 'General-Purpose GPUs', [
        'CUDA programmable SIMT',
        'Thousands of ALU cores',
        'AlexNet on 2× GTX 580',
        'FP32 matrix throughput',
        '10×–50× speedup over CPU',
        'Launched deep learning',
      ])}
      ${cardBox(616, 138, 256, 444, '#A78BFA', '2016–2023', 'Tensor & Systolic Silicon', [
        'Google TPUs & Tensor Cores',
        'Dedicated GEMM pipelines',
        'BF16 & FP8 low precision',
        'HBM2e / HBM3 stacks',
        'High-speed NVLink / ICI',
        'Enabled LLM scaling laws',
      ])}
      ${cardBox(900, 138, 252, 444, '#EB3B2D', '2024–2026', 'Rack-Scale & Edge NPUs', [
        '72-GPU coherent domains',
        'HBM3e / HBM4 bandwidth',
        'FP4 / FP8 inference engines',
        'Liquid-cooled megawatt pods',
        'On-device NPUs (40+ TOPS)',
        'Co-designed silicon + software',
      ])}
      <line x1="304" y1="360" x2="328" y2="360" stroke="#38BDF8" stroke-width="2.2" marker-end="url(#arrCyan)"/>
      <line x1="588" y1="360" x2="612" y2="360" stroke="#A78BFA" stroke-width="2.2" marker-end="url(#arrViolet)"/>
      <line x1="872" y1="360" x2="896" y2="360" stroke="#EB3B2D" stroke-width="2.2" marker-end="url(#arrRed)"/>
    `,
  },
  {
    articleNumber: 6,
    figureNumber: '6.2',
    filename: '02-memory-wall-hbm-bottleneck.svg',
    title: 'The Memory Wall: Compute FLOPs vs. Memory Bandwidth',
    subtitle: 'Why autoregressive LLM decoding and KV-cache reads are bottlenecked by HBM bandwidth rather than ALU speed',
    footerCaption: 'Fig. 6.2 — Hardware roofline asymmetry between tensor compute throughput and off-chip HBM data movement',
    bodySvg: `
      ${cardBox(48, 134, 536, 466, '#EB3B2D', 'THE STRUCTURAL BOTTLENECK', 'Arithmetic Intensity & Roofline Limit', [
        'Tensor FLOPs grew ~3× every 2 years',
        'DRAM bandwidth grew only ~1.6× every 2 years',
        'Result: silicon stalls waiting for weights & KV cache',
      ])}
      <rect x="74" y="308" width="484" height="264" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <line x1="114" y1="530" x2="532" y2="530" stroke="#64748b" stroke-width="1.6"/>
      <line x1="114" y1="530" x2="114" y2="334" stroke="#64748b" stroke-width="1.6"/>
      <polyline points="122,520 310,368 522,368" fill="none" stroke="#EB3B2D" stroke-width="3"/>
      <line x1="310" y1="368" x2="310" y2="530" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="5,4"/>
      <text x="206" y="424" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#F59E0B">Memory-Bound</text>
      <text x="196" y="442" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" fill="#94a3b8">(Token Decode)</text>
      <text x="415" y="356" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#34D399">Compute-Bound (Prefill / Train)</text>
      <text x="322" y="556" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#94a3b8">Arithmetic Intensity (FLOPs / Byte)</text>

      ${cardBox(616, 134, 536, 142, '#38BDF8', 'MITIGATION 01 · PACKAGING', 'HBM3e / HBM4 & CoWoS Interposers', [
        'Wide 1024–2048-bit stacked memory interfaces directly next to compute die.',
      ])}
      ${cardBox(616, 296, 536, 142, '#34D399', 'MITIGATION 02 · ALGORITHMIC', 'FlashAttention, GQA & Quantization', [
        'Fuses SRAM tiles and shrinks KV cache via FP8/INT4 weights & grouped queries.',
      ])}
      ${cardBox(616, 458, 536, 142, '#A78BFA', 'MITIGATION 03 · SYSTEMS', 'Optical Interconnects & Disaggregated Serving', [
        'Separates compute-heavy prefill nodes from bandwidth-optimized decode pods.',
      ])}
    `,
  },

  // ARTICLE 07
  {
    articleNumber: 7,
    figureNumber: '7.1',
    filename: '01-three-learning-paradigms.svg',
    title: 'Supervised, Unsupervised & Reinforcement Learning Compared',
    subtitle: 'Distinguishing feedback signals, optimization objectives, and real-world engineering trade-offs',
    footerCaption: 'Fig. 7.1 — Core mathematical signals and operational roles across the three foundational machine learning paradigms',
    bodySvg: `
      ${cardBox(48, 134, 344, 468, '#38BDF8', 'PARADIGM 01 · SUPERVISED', 'Labeled Input–Target Pairs', [
        'Data: {(xᵢ, yᵢ)} curated ground truth',
        'Signal: exact per-sample error loss',
        'Tasks: classification & regression',
        'Examples: clinical imaging, fraud',
        'Strength: highest sample efficiency',
        'Limit: costly human annotation',
      ])}
      <rect x="70" y="514" width="300" height="64" rx="8" fill="#0b0e15" stroke="#38BDF8" stroke-opacity="0.5"/>
      <text x="220" y="542" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#38BDF8">min E[ L(f(x), y) ]</text>
      <text x="220" y="564" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11.5" fill="#94a3b8">Direct Teacher Supervision</text>

      ${cardBox(428, 134, 344, 468, '#A78BFA', 'PARADIGM 02 · UNSUPERVISED', 'Structure Without Labels', [
        'Data: {xᵢ} raw unlabeled observations',
        'Signal: compression, density or clusters',
        'Tasks: PCA/UMAP, clustering, anomaly',
        'Self-supervised bridge: next-token mask',
        'Strength: scales to petabytes of data',
        'Limit: harder objective evaluation',
      ])}
      <rect x="450" y="514" width="300" height="64" rx="8" fill="#0b0e15" stroke="#A78BFA" stroke-opacity="0.5"/>
      <text x="600" y="542" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#A78BFA">max log p_θ(x)</text>
      <text x="600" y="564" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11.5" fill="#94a3b8">Intrinsic Manifold Discovery</text>

      ${cardBox(808, 134, 344, 468, '#EB3B2D', 'PARADIGM 03 · REINFORCEMENT', 'Sequential Trial & Reward', [
        'Data: trajectories (sₜ, aₜ, rₜ, sₜ₊₁)',
        'Signal: delayed scalar reward feedback',
        'Tasks: robotics, control, LLM alignment',
        'Methods: PPO, GRPO, Q-learning, MCTS',
        'Strength: optimizes long-horizon goals',
        'Limit: reward hacking & sample cost',
      ])}
      <rect x="830" y="514" width="300" height="64" rx="8" fill="#0b0e15" stroke="#EB3B2D" stroke-opacity="0.5"/>
      <text x="980" y="542" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" fill="#EB3B2D">max E[ Σ γᵗ rₜ ]</text>
      <text x="980" y="564" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11.5" fill="#94a3b8">Cumulative Discounted Return</text>
    `,
  },
  {
    articleNumber: 7,
    figureNumber: '7.2',
    filename: '02-mdp-and-llm-post-training.svg',
    title: 'Modern Hybrid Pipeline: Self-Supervision to Alignment',
    subtitle: 'How frontier models combine unsupervised pre-training, supervised fine-tuning, and reinforcement alignment (RLHF/DPO/RLVR)',
    footerCaption: 'Fig. 7.2 — Three-stage hybrid training stack uniting self-supervised, supervised, and reinforcement learning',
    bodySvg: `
      ${cardBox(48, 152, 336, 260, '#A78BFA', 'STAGE 01 · SELF-SUPERVISED', 'Web-Scale Pre-Training', [
        'Predicts masked or next tokens',
        'Data creates its own supervision',
        'Builds broad language & world priors',
        'Output: Base Foundation Model',
      ])}
      ${cardBox(432, 152, 336, 260, '#38BDF8', 'STAGE 02 · SUPERVISED (SFT)', 'Instruction & Format Tuning', [
        'Curated prompt–response examples',
        'Teaches dialogue, code & tool format',
        'High-signal quality > sheer volume',
        'Output: Instruction-Tuned Policy',
      ])}
      ${cardBox(816, 152, 336, 260, '#EB3B2D', 'STAGE 03 · RL ALIGNMENT', 'RLHF, DPO & Verifiable RLVR', [
        'Optimizes human preference & safety',
        'RLVR checks exact math/code tests',
        'KL penalty prevents policy collapse',
        'Output: Aligned Reasoning Assistant',
      ])}
      <line x1="384" y1="282" x2="428" y2="282" stroke="#A78BFA" stroke-width="2.4" marker-end="url(#arrViolet)"/>
      <line x1="768" y1="282" x2="812" y2="282" stroke="#38BDF8" stroke-width="2.4" marker-end="url(#arrCyan)"/>

      <rect x="48" y="454" width="1104" height="146" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="74" y="486" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#34D399">POST-TRAINING ALIGNMENT MECHANISMS</text>
      <text x="74" y="518" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">• RLHF (PPO): Trains a separate reward model on ranked human comparisons, then optimizes policy with KL regularization.</text>
      <text x="74" y="544" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">• DPO (Direct Preference Optimization): Re-parameterizes preference optimization into a closed-form supervised loss without an explicit RM.</text>
      <text x="74" y="570" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">• RLVR (Verifiable Rewards): Grades reasoning chains against deterministic unit tests, math verifiers, or compiler checks.</text>
    `,
  },

  // ARTICLE 08
  {
    articleNumber: 8,
    figureNumber: '8.1',
    filename: '01-ai-data-engineering-pipeline.svg',
    title: 'Inside the Modern AI Data Engineering Pipeline',
    subtitle: 'How raw web crawls, code, and domain corpora are filtered, deduplicated, tokenized, and balanced for training',
    footerCaption: 'Fig. 8.1 — Multi-stage data curation pipeline transforming noisy raw dumps into high-signal model training mixtures',
    bodySvg: `
      ${cardBox(48, 152, 200, 270, '#94a3b8', 'STEP 01', 'Ingestion', [
        'Web crawls, books',
        'Code & papers',
        'Multimodal media',
        'License metadata',
      ])}
      ${cardBox(274, 152, 200, 270, '#38BDF8', 'STEP 02', 'Filtering', [
        'Language ID',
        'Heuristic cleaning',
        'Quality classifiers',
        'PII & toxic scrub',
      ])}
      ${cardBox(500, 152, 200, 270, '#F59E0B', 'STEP 03', 'Deduplication', [
        'Exact URL/hash',
        'MinHash LSH fuzzy',
        'Semantic clustering',
        'Cuts memorization',
      ])}
      ${cardBox(726, 152, 200, 270, '#A78BFA', 'STEP 04', 'Tokenization', [
        'BPE / SentencePiece',
        'Document packing',
        'Domain upweighting',
        'Sharded Parquet/Bin',
      ])}
      ${cardBox(952, 152, 200, 270, '#34D399', 'STEP 05', 'Mixture Audit', [
        'Decontamination',
        'Bias & balance check',
        'Lineage manifest',
        'Cluster streaming',
      ])}
      <line x1="248" y1="287" x2="270" y2="287" stroke="#94a3b8" stroke-width="2" marker-end="url(#arrMuted)"/>
      <line x1="474" y1="287" x2="496" y2="287" stroke="#38BDF8" stroke-width="2" marker-end="url(#arrCyan)"/>
      <line x1="700" y1="287" x2="722" y2="287" stroke="#F59E0B" stroke-width="2" marker-end="url(#arrAmber)"/>
      <line x1="926" y1="287" x2="948" y2="287" stroke="#A78BFA" stroke-width="2" marker-end="url(#arrViolet)"/>

      <rect x="48" y="462" width="1104" height="138" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="74" y="494" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#EB3B2D">DATA-CENTRIC AI PRINCIPLE</text>
      <text x="74" y="526" font-family="Inter,system-ui,sans-serif" font-size="13.5" fill="#cbd5e1">Removing near-duplicate documents and low-quality boilerplate often improves downstream accuracy more than doubling parameter count.</text>
      <text x="74" y="556" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">Benchmark decontamination removes evaluation questions from training corpora so test metrics reflect genuine generalization.</text>
    `,
  },
  {
    articleNumber: 8,
    figureNumber: '8.2',
    filename: '02-data-scaling-and-governance.svg',
    title: 'Data Scaling Limits, Synthetic Curation & Governance',
    subtitle: 'Preventing model collapse in synthetic data loops while meeting GDPR, EU AI Act, and provenance requirements',
    footerCaption: 'Fig. 8.2 — Balancing verified synthetic data augmentation with regulatory provenance and privacy safeguards',
    bodySvg: `
      ${cardBox(48, 134, 532, 466, '#F59E0B', 'SYNTHETIC DATA DISCIPLINE', 'Avoiding Recursive Model Collapse', [
        'Naive recursion on unverified AI output shrinks tails',
        'Verified synthetic data filters via compilers & solvers',
        'Anchor every training mix with authentic human data',
      ])}
      <rect x="74" y="308" width="480" height="262" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <rect x="96" y="336" width="198" height="72" rx="8" fill="#161b28" stroke="#34D399"/>
      <text x="195" y="366" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#34D399">VERIFIED SYNTHETIC</text>
      <text x="195" y="390" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12" fill="#cbd5e1">Unit tests · Math proof</text>
      <rect x="334" y="336" width="198" height="72" rx="8" fill="#161b28" stroke="#EB3B2D"/>
      <text x="433" y="366" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#EB3B2D">UNFILTERED LOOP</text>
      <text x="433" y="390" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12" fill="#cbd5e1">Tail loss · Hallucination</text>
      <rect x="96" y="438" width="436" height="106" rx="8" fill="#161b28" stroke="#242c3e"/>
      <text x="116" y="468" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#F59E0B">VERIFICATION RULE</text>
      <text x="116" y="496" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Synthetic data adds information only when filtered by an</text>
      <text x="116" y="518" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">external oracle (execution, formal checker, or stronger judge).</text>

      ${cardBox(620, 134, 532, 466, '#38BDF8', 'PRIVACY & PROVENANCE STACK', 'Regulatory & Technical Safeguards', [
        'GDPR & DPDP: lawful basis, minimization & erasure',
        'EU AI Act: training-data summaries & copyright opt-outs',
        'NIST AI RMF: dataset cards & bias measurement',
      ])}
      <rect x="646" y="308" width="480" height="80" rx="8" fill="#0b0e15" stroke="#38BDF8" stroke-opacity="0.5"/>
      <text x="668" y="340" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#38BDF8">DIFFERENTIAL PRIVACY (DP-SGD)</text>
      <text x="668" y="366" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Clips per-example gradients &amp; injects calibrated noise</text>
      <rect x="646" y="404" width="480" height="80" rx="8" fill="#0b0e15" stroke="#A78BFA" stroke-opacity="0.5"/>
      <text x="668" y="436" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#A78BFA">CONTENT PROVENANCE (C2PA)</text>
      <text x="668" y="462" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Cryptographic manifests recording asset origin &amp; edits</text>
      <rect x="646" y="500" width="480" height="70" rx="8" fill="#0b0e15" stroke="#34D399" stroke-opacity="0.5"/>
      <text x="668" y="530" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" fill="#34D399">MACHINE-READABLE OPT-OUTS</text>
      <text x="668" y="554" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#cbd5e1">Respects robots.txt, TDM reservations &amp; licensing terms</text>
    `,
  },

  // ARTICLE 09
  {
    articleNumber: 9,
    figureNumber: '9.1',
    filename: '01-nlp-pipeline-token-to-attention.svg',
    title: 'Inside Modern NLP: Tokenization, RoPE & Self-Attention',
    subtitle: 'How language models map raw text strings into contextualized vectors and next-token probability distributions',
    footerCaption: 'Fig. 9.1 — Core Transformer language processing pipeline from BPE subwords to scaled dot-product self-attention',
    bodySvg: `
      ${cardBox(48, 146, 250, 286, '#38BDF8', '01 · SUBWORD BPE', 'Tokenization', [
        'Splits text into frequent',
        'subword units (32k–200k)',
        'Handles rare words & code',
        'Maps text → integer IDs',
      ])}
      ${cardBox(334, 146, 250, 286, '#A78BFA', '02 · VECTORS + RoPE', 'Embeddings & Position', [
        'Lookup dense vectors ℝᵈ',
        'Rotary Position Encoding',
        'rotates Q, K by offset θ',
        'Preserves relative distance',
      ])}
      ${cardBox(620, 146, 250, 286, '#EB3B2D', '03 · SELF-ATTENTION', 'Contextual Mixing', [
        'Projects X → Q, K, V',
        'Scores QKᵀ / √d_k',
        'Causal mask hides future',
        'Routes meaning across span',
      ])}
      ${cardBox(906, 146, 246, 286, '#34D399', '04 · FFN & LOGITS', 'Next-Token Head', [
        'MLP transforms features',
        'Residual + RMSNorm',
        'LM head projects vocab V',
        'Softmax emits P(tₙ | t<ₙ)',
      ])}
      <line x1="298" y1="289" x2="330" y2="289" stroke="#38BDF8" stroke-width="2.2" marker-end="url(#arrCyan)"/>
      <line x1="584" y1="289" x2="616" y2="289" stroke="#A78BFA" stroke-width="2.2" marker-end="url(#arrViolet)"/>
      <line x1="870" y1="289" x2="902" y2="289" stroke="#EB3B2D" stroke-width="2.2" marker-end="url(#arrRed)"/>

      <rect x="48" y="468" width="1104" height="134" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="74" y="502" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#EB3B2D">SCALED DOT-PRODUCT ATTENTION EQUATION</text>
      <text x="74" y="536" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="15" fill="#f1f5f9">Attention(Q, K, V) = softmax( (Q · Kᵀ) / √d_k  +  M_causal ) · V</text>
      <text x="74" y="568" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">Dividing by √d_k keeps dot products from saturating softmax gradients; multi-head projections attend to syntax, coreference, and facts in parallel.</text>
    `,
  },
  {
    articleNumber: 9,
    figureNumber: '9.2',
    filename: '02-rag-and-decoding-pipeline.svg',
    title: 'Grounded RAG & Controlled Decoding Architecture',
    subtitle: 'Mitigating parametric hallucination with external evidence retrieval and calibrated sampling strategies',
    footerCaption: 'Fig. 9.2 — Retrieval-Augmented Generation (RAG) paired with temperature, top-p, and citation verification',
    bodySvg: `
      ${cardBox(48, 138, 336, 206, '#38BDF8', 'STEP 01 · QUERY', 'User Prompt & Intent', [
        'Decomposes factual questions',
        'Generates dense & lexical queries',
        'Isolates untrusted input context',
      ])}
      ${cardBox(432, 138, 336, 206, '#F59E0B', 'STEP 02 · HYBRID RETRIEVAL', 'BM25 + Vector Reranking', [
        'Fetches fresh external documents',
        'Cross-encoder reranks top passages',
        'Attaches verifiable HTTPS source IDs',
      ])}
      ${cardBox(816, 138, 336, 206, '#34D399', 'STEP 03 · GROUNDED SYNTHESIS', 'Context-Conditioned Decoding', [
        'Injects retrieved evidence into prompt',
        'Calibrated decoding (T, top-p / min-p)',
        'Cites primary sources & flags gaps',
      ])}
      <line x1="384" y1="241" x2="428" y2="241" stroke="#38BDF8" stroke-width="2.2" marker-end="url(#arrCyan)"/>
      <line x1="768" y1="241" x2="812" y2="241" stroke="#F59E0B" stroke-width="2.2" marker-end="url(#arrAmber)"/>

      ${cardBox(48, 384, 536, 214, '#A78BFA', 'DECODING CONTROLS', 'Deterministic vs. Creative Sampling', [
        'Greedy / Low T (0.0–0.2): factual QA & structured code',
        'Top-p (Nucleus) / Min-p: trims low-probability tail noise',
        'Structured JSON decoding enforces schema grammars',
      ])}
      ${cardBox(616, 384, 536, 214, '#EB3B2D', 'SECURITY & RELIABILITY', 'Defending Agentic NLP Pipelines', [
        'Prompt injection defense separates instructions from data',
        'Strict grounding refuses unverified URL fabrication',
        'Abstention policy states uncertainty when retrieval fails',
      ])}
    `,
  },

  // ARTICLE 10
  {
    articleNumber: 10,
    figureNumber: '10.1',
    filename: '01-cnn-vs-vit-visual-encoding.svg',
    title: 'Visual Encoding Architectures: CNN Pyramid vs. Vision Transformer',
    subtitle: 'Comparing local sliding-window convolutional hierarchies with global patch-token self-attention',
    footerCaption: 'Fig. 10.1 — Architectural contrast between spatial CNN feature pyramids and patchified Vision Transformer (ViT) encoders',
    bodySvg: `
      ${cardBox(48, 132, 532, 470, '#38BDF8', 'ARCHITECTURE 01 · CNN', 'Hierarchical Local Feature Pyramid', [
        'Applies shared k×k convolutional kernels across pixels',
        'Strong built-in locality & translation equivariance',
        'Receptive field expands gradually via striding/pooling',
      ])}
      <rect x="74" y="308" width="480" height="266" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <rect x="96" y="346" width="84" height="140" rx="6" fill="#38BDF8" fill-opacity="0.18" stroke="#38BDF8"/>
      <text x="138" y="422" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#f1f5f9">224×224</text>
      <line x1="180" y1="416" x2="212" y2="416" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <rect x="218" y="366" width="76" height="100" rx="6" fill="#38BDF8" fill-opacity="0.24" stroke="#38BDF8"/>
      <text x="256" y="422" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#f1f5f9">56×56</text>
      <line x1="294" y1="416" x2="326" y2="416" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <rect x="332" y="384" width="68" height="64" rx="6" fill="#38BDF8" fill-opacity="0.32" stroke="#38BDF8"/>
      <text x="366" y="421" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#f1f5f9">14×14</text>
      <line x1="400" y1="416" x2="432" y2="416" stroke="#38BDF8" stroke-width="1.8" marker-end="url(#arrCyan)"/>
      <rect x="438" y="394" width="96" height="44" rx="6" fill="#161b28" stroke="#34D399"/>
      <text x="486" y="421" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#34D399">Head / Map</text>
      <text x="314" y="544" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">Data-efficient &amp; ultra-fast on edge / mobile hardware</text>

      ${cardBox(620, 132, 532, 470, '#EB3B2D', 'ARCHITECTURE 02 · ViT', 'Global Patch-Token Self-Attention', [
        'Splits image into 14×14 or 16×16 non-overlapping patches',
        'Projects patches linearly into sequence tokens + 2D pos',
        'Global self-attention links distant regions from layer 1',
      ])}
      <rect x="646" y="308" width="480" height="266" rx="10" fill="#0b0e15" stroke="#242c3e"/>
      <rect x="668" y="360" width="96" height="96" rx="6" fill="#161b28" stroke="#EB3B2D"/>
      <line x1="700" y1="360" x2="700" y2="456" stroke="#EB3B2D" stroke-opacity="0.6"/>
      <line x1="732" y1="360" x2="732" y2="456" stroke="#EB3B2D" stroke-opacity="0.6"/>
      <line x1="668" y1="392" x2="764" y2="392" stroke="#EB3B2D" stroke-opacity="0.6"/>
      <line x1="668" y1="424" x2="764" y2="424" stroke="#EB3B2D" stroke-opacity="0.6"/>
      <text x="716" y="478" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" fill="#94a3b8">Patch Grid</text>
      <line x1="764" y1="408" x2="800" y2="408" stroke="#EB3B2D" stroke-width="1.8" marker-end="url(#arrRed)"/>
      <rect x="806" y="366" width="128" height="84" rx="8" fill="#161b28" stroke="#A78BFA"/>
      <text x="870" y="402" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#A78BFA">Patch Tokens</text>
      <text x="870" y="424" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" fill="#cbd5e1">+ 2D Position</text>
      <line x1="934" y1="408" x2="968" y2="408" stroke="#A78BFA" stroke-width="1.8" marker-end="url(#arrViolet)"/>
      <rect x="974" y="366" width="132" height="84" rx="8" fill="#161b28" stroke="#34D399"/>
      <text x="1040" y="402" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11" fill="#34D399">Transformer</text>
      <text x="1040" y="424" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" fill="#cbd5e1">Global / VLM</text>
      <text x="886" y="544" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12.5" fill="#94a3b8">Backbone of CLIP, DINOv2, SAM &amp; Multimodal VLMs</text>
    `,
  },
  {
    articleNumber: 10,
    figureNumber: '10.2',
    filename: '02-core-cv-tasks-and-3d-perception.svg',
    title: 'Core Computer Vision Tasks: 2D Semantics to 3D Reality',
    subtitle: 'Task granularity, primary evaluation metrics, and spatial-temporal scene understanding',
    footerCaption: 'Fig. 10.2 — Progression from whole-image classification to pixel-accurate segmentation and 3D Gaussian/NeRF reconstruction',
    bodySvg: `
      ${cardBox(48, 134, 256, 290, '#38BDF8', 'TASK 01 · IMAGE-LEVEL', 'Classification', [
        'Assigns global label(s)',
        'Metric: Top-1 / Top-5 Acc',
        'Outputs class probability',
        'No spatial localization',
      ])}
      ${cardBox(332, 134, 256, 290, '#F59E0B', 'TASK 02 · BOX-LEVEL', 'Object Detection', [
        'Predicts class + [x,y,w,h]',
        'Metric: mAP @ IoU 0.5:0.95',
        'Detectors: YOLO, DETR',
        'Real-time robotics & traffic',
      ])}
      ${cardBox(616, 134, 256, 290, '#A78BFA', 'TASK 03 · PIXEL-LEVEL', 'Promptable Segmentation', [
        'Per-pixel semantic/instance',
        'Metric: mIoU & Dice score',
        'Models: SAM, Mask2Former',
        'Clinical & VFX compositing',
      ])}
      ${cardBox(900, 134, 252, 290, '#EB3B2D', 'TASK 04 · 3D & VIDEO', '3D & Temporal Scenes', [
        'Depth, optical flow & pose',
        'NeRF & 3D Gaussian Splat',
        'Metric: PSNR / SSIM / ATE',
        'Spatial AI & autonomous nav',
      ])}
      <line x1="304" y1="279" x2="328" y2="279" stroke="#38BDF8" stroke-width="2" marker-end="url(#arrCyan)"/>
      <line x1="588" y1="279" x2="612" y2="279" stroke="#F59E0B" stroke-width="2" marker-end="url(#arrAmber)"/>
      <line x1="872" y1="279" x2="896" y2="279" stroke="#A78BFA" stroke-width="2" marker-end="url(#arrViolet)"/>

      <rect x="48" y="460" width="1104" height="140" rx="12" fill="#111520" stroke="#242c3e"/>
      <text x="74" y="492" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="11.5" font-weight="700" fill="#34D399">MULTIMODAL ALIGNMENT &amp; PRODUCTION RELIABILITY</text>
      <text x="74" y="524" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#cbd5e1">Vision-Language Models (VLMs) align visual patch tokens with text embeddings for open-vocabulary OCR, chart reading, and reasoning.</text>
      <text x="74" y="554" font-family="Inter,system-ui,sans-serif" font-size="13" fill="#94a3b8">Safety-critical deployments require subgroup bias audits, distribution-shift monitoring, and adversarial robustness testing.</text>
    `,
  },
];

function main(): void {
  const baseDir = path.resolve(process.cwd(), 'public', 'images', 'blog', 'diagrams');
  let generated = 0;
  for (const spec of DIAGRAMS) {
    const dir = path.join(baseDir, `article${String(spec.articleNumber).padStart(2, '0')}`);
    fs.mkdirSync(dir, { recursive: true });
    const outPath = path.join(dir, spec.filename);
    fs.writeFileSync(outPath, wrapSvg(spec), 'utf8');
    generated++;
  }
  console.log(`[generateBatch1Diagrams] Generated ${generated} bespoke SVG diagrams for Articles 01–10.`);
}

main();
