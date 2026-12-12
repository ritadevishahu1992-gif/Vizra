import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import {
  STATIC_PAGE_OG_SPECS,
  sanitizeOgSlug,
  type OgCompositionVariant,
  type PageOgSpec,
} from '../src/seo/ogCatalog';
import { getPublishedBlogSummaries } from '../src/data/blogSummaries';
import { SITE_HOST } from '../src/config/siteConfig';
import type { BlogPostSummary } from '../src/data/blog/types';

const WIDTH = 1200;
const HEIGHT = 630;

const FONT_CANDIDATES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  '/usr/share/fonts/truetype/noto/NotoSerif-Italic.ttf',
  '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf',
  '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-SemiBold.ttf',
  '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf',
];

function getAvailableFontFiles(): string[] {
  return FONT_CANDIDATES.filter((p) => fs.existsSync(p));
}

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  // Collect any remaining words into the last line and truncate cleanly if needed
  const consumedCount = lines
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const remainingWords = words.slice(consumedCount);
  if (remainingWords.length > 0) {
    let lastLine = remainingWords.join(' ');
    if (lastLine.length > maxCharsPerLine + 2) {
      lastLine = `${lastLine.slice(0, maxCharsPerLine - 1).trimEnd()}…`;
    }
    lines.push(lastLine);
  }

  return lines.slice(0, maxLines);
}

/**
 * Official VIZRA Geometric Emblem (exact VizraLogo.tsx coordinate geometry)
 */
function renderVizraLogoSvg(x: number, y: number, size: number): string {
  const scale = size / 32;
  return `
    <g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">
      <polygon points="4,6 16,26 28,6 21.5,6 16,17.5 10.5,6" fill="#FFFFFF" />
      <polygon points="16,26 19,20 16,15 13,20" fill="#EB3B2D" />
      <circle cx="16" cy="7" r="1.5" fill="#EB3B2D" />
    </g>
  `;
}

/**
 * Distinct, restrained architectural SVG compositions for each route subject.
 * Strict palette: obsidian charcoal (#09090B - #18181D), hairline whites, and disciplined crimson (#EB3B2D).
 */
function renderCompositionArtwork(
  composition: OgCompositionVariant,
  seed: number
): string {
  const shift = ((seed * 17) % 36) - 18;
  switch (composition) {
    case 'home-workspace':
      return `
        <g opacity="0.95">
          <!-- Architectural obsidian coordinate frame -->
          <rect x="772" y="96" width="356" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.11)" stroke-width="1.2" />
          <line x1="772" y1="168" x2="1128" y2="168" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
          <line x1="890" y1="168" x2="890" y2="534" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
          <line x1="1010" y1="168" x2="1010" y2="534" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
          <!-- Interlocking precision workspace monoliths -->
          <polygon points="950,210 1072,276 950,342 828,276" fill="#17171D" stroke="rgba(255,255,255,0.16)" stroke-width="1.2" />
          <polygon points="828,276 950,342 950,468 828,402" fill="#121217" stroke="rgba(255,255,255,0.1)" stroke-width="1.2" />
          <polygon points="1072,276 950,342 950,468 1072,402" fill="#15151B" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
          <!-- Restrained crimson core prism -->
          <polygon points="950,256 998,282 950,308 902,282" fill="rgba(235,59,45,0.22)" stroke="#EB3B2D" stroke-width="1.5" />
          <line x1="950" y1="308" x2="950" y2="468" stroke="#EB3B2D" stroke-width="1.6" stroke-opacity="0.85" />
          <circle cx="950" cy="282" r="4" fill="#EB3B2D" />
          <text x="800" y="138" font-family="JetBrains Mono" font-size="12" font-weight="600" fill="#A1A1AA" letter-spacing="2">OMNIA 1.0 WORKSPACE</text>
          <rect x="800" y="492" width="110" height="4" rx="2" fill="#EB3B2D" />
          <rect x="920" y="492" width="176" height="4" rx="2" fill="rgba(255,255,255,0.12)" />
        </g>
      `;

    case 'features-pipeline':
      return `
        <g>
          <!-- 5-Stage architectural workflow spine -->
          <rect x="780" y="92" width="348" height="446" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <line x1="836" y1="152" x2="836" y2="482" stroke="rgba(255,255,255,0.16)" stroke-width="1.5" />
          <line x1="836" y1="152" x2="836" y2="316" stroke="#EB3B2D" stroke-width="2" />
          ${[
            { y: 152, n: '01', label: 'IDEATION & CONTEXT', active: true },
            { y: 234, n: '02', label: 'GROUNDED RESEARCH', active: true },
            { y: 316, n: '03', label: 'MULTIMODAL EXECUTION', active: true },
            { y: 398, n: '04', label: 'PERSISTENT MEMORY', active: false },
            { y: 480, n: '05', label: 'STUDIO EXPORT', active: false },
          ]
            .map(
              (stage) => `
            <circle cx="836" cy="${stage.y}" r="8" fill="${stage.active ? '#EB3B2D' : '#18181F'}" stroke="${stage.active ? '#FF8B80' : 'rgba(255,255,255,0.28)'}" stroke-width="1.5" />
            <rect x="864" y="${stage.y - 24}" width="236" height="48" rx="10" fill="${stage.active ? '#16161C' : '#121216'}" stroke="${stage.active ? 'rgba(235,59,45,0.45)' : 'rgba(255,255,255,0.08)'}" stroke-width="1" />
            <text x="882" y="${stage.y + 4}" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="${stage.active ? '#FF6B5E' : '#71717A'}">${stage.n}</text>
            <text x="912" y="${stage.y + 4}" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="${stage.active ? '#F4F4F5' : '#A1A1AA'}" letter-spacing="1">${esc(stage.label)}</text>
          `
            )
            .join('')}
        </g>
      `;

    case 'tools-matrix': {
      const cells = [
        'WRITE',
        'DESIGN',
        'IMAGE',
        'CODE',
        'DECKS',
        'RESEARCH',
        'ANALYZE',
        'AUDIO',
      ];
      return `
        <g>
          <rect x="774" y="102" width="354" height="426" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <text x="802" y="142" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="2">8 CREATIVE DISCIPLINES</text>
          ${cells
            .map((label, i) => {
              const col = i % 2;
              const row = Math.floor(i / 2);
              const cx = 802 + col * 156;
              const cy = 166 + row * 84;
              const highlight = i === (seed % 8);
              return `
                <rect x="${cx}" y="${cy}" width="142" height="68" rx="10" fill="${highlight ? '#1B1315' : '#141419'}" stroke="${highlight ? '#EB3B2D' : 'rgba(255,255,255,0.09)'}" stroke-width="${highlight ? '1.4' : '1'}" />
                <text x="${cx + 16}" y="${cy + 27}" font-family="JetBrains Mono" font-size="10" font-weight="600" fill="${highlight ? '#FF6B5E' : '#71717A'}">0${i + 1}</text>
                <text x="${cx + 16}" y="${cy + 49}" font-family="Noto Sans" font-size="13" font-weight="700" fill="${highlight ? '#FFFFFF' : '#D4D4D8'}" letter-spacing="0.8">${esc(label)}</text>
              `;
            })
            .join('')}
        </g>
      `;
    }

    case 'studio-frame':
      return `
        <g>
          <!-- Optical studio viewfinder & cinema rule frame -->
          <rect x="776" y="104" width="352" height="422" rx="18" fill="#101014" stroke="rgba(255,255,255,0.11)" stroke-width="1.2" />
          <!-- Inner 16:9 precision viewport -->
          <rect x="804" y="160" width="296" height="196" rx="8" fill="#0B0B0E" stroke="rgba(255,255,255,0.16)" stroke-width="1.2" />
          <!-- Rule-of-thirds hairlines -->
          <line x1="902" y1="160" x2="902" y2="356" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
          <line x1="1002" y1="160" x2="1002" y2="356" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
          <line x1="804" y1="225" x2="1100" y2="225" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
          <line x1="804" y1="291" x2="1100" y2="291" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
          <!-- Viewfinder corner brackets in crimson -->
          <path d="M816 184 L816 172 L828 172 M1088 184 L1088 172 L1076 172 M816 332 L816 344 L828 344 M1088 332 L1088 344 L1076 344" fill="none" stroke="#EB3B2D" stroke-width="2" />
          <!-- Precision bezier waveform curve -->
          <path d="M824 298 C876 298, 896 202, 952 258 C1006 312, 1028 214, 1080 228" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-opacity="0.85" />
          <circle cx="952" cy="258" r="5" fill="#EB3B2D" />
          <!-- Bottom calibrated timeline ticks -->
          <line x1="804" y1="418" x2="1100" y2="418" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
          <rect x="804" y="408" width="136" height="20" rx="4" fill="rgba(235,59,45,0.22)" stroke="#EB3B2D" stroke-width="1" />
          <rect x="948" y="408" width="96" height="20" rx="4" fill="#18181F" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
          <text x="804" y="138" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="2">GLSL · MOTION · AUDIO</text>
          <text x="804" y="478" font-family="JetBrains Mono" font-size="11" fill="#71717A" letter-spacing="1.5">60 FPS · BROWSER ENGINE</text>
        </g>
      `;

    case 'explore-perspective':
      return `
        <g>
          <!-- 3D spatial perspective gallery planes -->
          <rect x="774" y="96" width="354" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <polygon points="814,174 964,144 964,394 814,430" fill="#14141A" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" />
          <polygon points="878,196 1028,166 1028,416 878,452" fill="#181820" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />
          <polygon points="942,218 1092,188 1092,438 942,474" fill="#131318" stroke="#EB3B2D" stroke-width="1.6" />
          <line x1="942" y1="346" x2="1092" y2="316" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
          <circle cx="1017" cy="272" r="24" fill="none" stroke="#EB3B2D" stroke-width="1.5" />
          <circle cx="1017" cy="272" r="5" fill="#EB3B2D" />
          <text x="802" y="506" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="2">CURATED 3D SHOWCASE</text>
        </g>
      `;

    case 'pricing-tiers':
      return `
        <g>
          <rect x="774" y="100" width="354" height="430" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- 3 Calibrated Tier Columns -->
          <rect x="802" y="252" width="90" height="236" rx="10" fill="#141419" stroke="rgba(255,255,255,0.10)" stroke-width="1" />
          <text x="820" y="284" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA">FREE</text>
          <rect x="818" y="302" width="58" height="3" fill="rgba(255,255,255,0.2)" />
          <rect x="818" y="318" width="44" height="3" fill="rgba(255,255,255,0.12)" />

          <rect x="906" y="182" width="90" height="306" rx="10" fill="#1B1315" stroke="#EB3B2D" stroke-width="1.5" />
          <text x="928" y="216" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FF6B5E">PRO</text>
          <rect x="922" y="234" width="58" height="3" fill="#EB3B2D" />
          <rect x="922" y="250" width="48" height="3" fill="rgba(255,255,255,0.22)" />
          <rect x="922" y="266" width="54" height="3" fill="rgba(255,255,255,0.16)" />

          <rect x="1010" y="140" width="90" height="348" rx="10" fill="#16161C" stroke="rgba(255,255,255,0.16)" stroke-width="1.2" />
          <text x="1024" y="174" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FFFFFF">STUDIO</text>
          <rect x="1026" y="192" width="58" height="3" fill="#FFFFFF" fill-opacity="0.65" />
          <rect x="1026" y="208" width="48" height="3" fill="rgba(255,255,255,0.25)" />
          <rect x="1026" y="224" width="54" height="3" fill="rgba(255,255,255,0.16)" />
        </g>
      `;

    case 'docs-index':
      return `
        <g>
          <rect x="776" y="96" width="352" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <rect x="776" y="96" width="102" height="438" rx="18" fill="#131318" />
          <line x1="878" y1="96" x2="878" y2="534" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
          ${[146, 186, 226, 266, 306, 346].map((y, idx) => `
            <rect x="798" y="${y}" width="${idx === 1 ? 58 : 48}" height="6" rx="3" fill="${idx === 1 ? '#EB3B2D' : 'rgba(255,255,255,0.14)'}" />
          `).join('')}
          <text x="904" y="148" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FF6B5E" letter-spacing="1.5">REFERENCE A–Z</text>
          <rect x="904" y="172" width="194" height="10" rx="4" fill="rgba(255,255,255,0.24)" />
          <rect x="904" y="198" width="154" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
          <rect x="904" y="216" width="178" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
          <rect x="904" y="256" width="194" height="102" rx="10" fill="#0B0B0E" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
          <rect x="922" y="280" width="96" height="5" rx="2.5" fill="#EB3B2D" />
          <rect x="922" y="298" width="144" height="5" rx="2.5" fill="rgba(255,255,255,0.18)" />
          <rect x="922" y="316" width="122" height="5" rx="2.5" fill="rgba(255,255,255,0.12)" />
          <rect x="904" y="388" width="186" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
          <rect x="904" y="408" width="152" height="6" rx="3" fill="rgba(255,255,255,0.10)" />
        </g>
      `;

    case 'about-creed':
      return `
        <g>
          <!-- Monumental architectural V emblem framing -->
          <rect x="782" y="96" width="346" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <circle cx="955" cy="296" r="134" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1.2" />
          <circle cx="955" cy="296" r="98" fill="none" stroke="rgba(235,59,45,0.25)" stroke-width="1" stroke-dasharray="4 6" />
          ${renderVizraLogoSvg(865, 206, 180)}
          <line x1="822" y1="468" x2="1088" y2="468" stroke="rgba(255,255,255,0.10)" stroke-width="1" />
          <text x="854" y="498" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="2">CRAFT · CLARITY · RIGOR</text>
        </g>
      `;

    case 'blog-masthead':
      return `
        <g>
          <!-- Broadsheet editorial monograph column system -->
          <rect x="776" y="96" width="352" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <line x1="806" y1="148" x2="1098" y2="148" stroke="#EB3B2D" stroke-width="2" />
          <text x="806" y="134" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FFFFFF" letter-spacing="2.2">TECHNICAL MONOGRAPHS</text>
          ${[
            { y: 174, num: '01–10', title: 'AI FOUNDATIONS' },
            { y: 274, num: '11–20', title: 'ML & TRANSFORMERS' },
            { y: 374, num: '21–30', title: 'GENERATIVE AI & LLMS' },
          ]
            .map(
              (batch, idx) => `
            <rect x="806" y="${batch.y}" width="292" height="78" rx="10" fill="${idx === 2 ? '#191315' : '#141419'}" stroke="${idx === 2 ? 'rgba(235,59,45,0.45)' : 'rgba(255,255,255,0.08)'}" stroke-width="1" />
            <text x="826" y="${batch.y + 30}" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="${idx === 2 ? '#FF6B5E' : '#71717A'}">ARTICLES ${esc(batch.num)}</text>
            <text x="826" y="${batch.y + 56}" font-family="Noto Sans" font-size="15" font-weight="700" fill="#F4F4F5">${esc(batch.title)}</text>
          `
            )
            .join('')}
          <text x="806" y="498" font-family="JetBrains Mono" font-size="11" fill="#71717A" letter-spacing="1.5">30 FACT-CHECKED ARTICLES</text>
        </g>
      `;

    case 'contact-bridge':
      return `
        <g>
          <rect x="776" y="96" width="352" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- Architectural communication grid -->
          <circle cx="852" cy="240" r="34" fill="#16161C" stroke="rgba(255,255,255,0.18)" stroke-width="1.4" />
          <circle cx="1052" cy="240" r="34" fill="#1B1315" stroke="#EB3B2D" stroke-width="1.6" />
          <line x1="886" y1="240" x2="1018" y2="240" stroke="#EB3B2D" stroke-width="1.6" stroke-dasharray="6 5" />
          <circle cx="952" cy="240" r="6" fill="#EB3B2D" />
          <rect x="812" y="328" width="280" height="58" rx="10" fill="#141419" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
          <text x="832" y="362" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#F4F4F5">studio@vizra.ai</text>
          <rect x="812" y="404" width="280" height="58" rx="10" fill="#141419" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
          <text x="832" y="438" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="1.2">RESPONSE SLA · &lt; 24 HOURS</text>
        </g>
      `;

    case 'collab-bridge':
      return `
        <g>
          <rect x="774" y="96" width="354" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- Twin interlocking collaboration modules -->
          <rect x="802" y="148" width="136" height="196" rx="12" fill="#15151B" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
          <text x="822" y="182" font-family="JetBrains Mono" font-size="10" font-weight="600" fill="#10B981" letter-spacing="1.2">USERS GET</text>
          <rect x="822" y="204" width="94" height="5" rx="2.5" fill="rgba(255,255,255,0.28)" />
          <rect x="822" y="222" width="76" height="5" rx="2.5" fill="rgba(255,255,255,0.16)" />
          <rect x="822" y="240" width="88" height="5" rx="2.5" fill="rgba(255,255,255,0.16)" />
          <rect x="822" y="258" width="68" height="5" rx="2.5" fill="rgba(255,255,255,0.12)" />

          <rect x="966" y="148" width="136" height="196" rx="12" fill="#1A1315" stroke="#EB3B2D" stroke-width="1.4" />
          <text x="986" y="182" font-family="JetBrains Mono" font-size="10" font-weight="600" fill="#FF6B5E" letter-spacing="1.2">VIZRA GETS</text>
          <rect x="986" y="204" width="94" height="5" rx="2.5" fill="#EB3B2D" fill-opacity="0.85" />
          <rect x="986" y="222" width="78" height="5" rx="2.5" fill="rgba(255,255,255,0.22)" />
          <rect x="986" y="240" width="88" height="5" rx="2.5" fill="rgba(255,255,255,0.16)" />
          <rect x="986" y="258" width="72" height="5" rx="2.5" fill="rgba(255,255,255,0.12)" />

          <!-- Precision bridge bar -->
          <line x1="938" y1="246" x2="966" y2="246" stroke="#EB3B2D" stroke-width="2" />
          <rect x="802" y="378" width="300" height="114" rx="12" fill="#131318" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
          <text x="824" y="414" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FF6B5E" letter-spacing="1.5">RUNNING FLAGSHIP</text>
          <text x="824" y="448" font-family="Noto Sans" font-size="22" font-weight="700" fill="#FFFFFF">VIZRA × ChatGPT</text>
          <text x="824" y="474" font-family="JetBrains Mono" font-size="10" fill="#A1A1AA">MUTUAL FEATURE ARCHITECTURE</text>
        </g>
      `;

    case 'legal-seal':
      return `
        <g>
          <rect x="782" y="96" width="346" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- Calm geometric governance shield & ledger lines -->
          <path d="M955 152 L1034 182 L1034 256 C1034 310 998 348 955 368 C912 348 876 310 876 256 L876 182 Z" fill="#14141A" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
          <path d="M955 182 L1006 202 L1006 254 C1006 292 982 318 955 334 C928 318 904 292 904 254 L904 202 Z" fill="none" stroke="#EB3B2D" stroke-width="1.4" stroke-opacity="0.75" />
          <line x1="826" y1="414" x2="1084" y2="414" stroke="rgba(255,255,255,0.10)" stroke-width="1" />
          <rect x="826" y="438" width="180" height="6" rx="3" fill="rgba(255,255,255,0.18)" />
          <rect x="826" y="458" width="232" height="5" rx="2.5" fill="rgba(255,255,255,0.10)" />
          <rect x="826" y="476" width="144" height="5" rx="2.5" fill="rgba(235,59,45,0.65)" />
        </g>
      `;

    case 'compare-axis':
      return `
        <g>
          <rect x="774" y="96" width="354" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <line x1="951" y1="138" x2="951" y2="492" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" />
          <text x="812" y="156" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FF6B5E" letter-spacing="1.5">VIZRA</text>
          <text x="978" y="156" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#71717A" letter-spacing="1.5">ALTERNATIVES</text>
          ${[204, 266, 328, 390, 452].map((y, idx) => `
            <line x1="802" y1="${y - 22}" x2="1100" y2="${y - 22}" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
            <rect x="812" y="${y}" width="${98 + ((idx * 13 + seed * 7) % 24)}" height="12" rx="4" fill="#EB3B2D" fill-opacity="${0.85 - idx * 0.1}" />
            <rect x="978" y="${y}" width="${58 + ((idx * 19 + seed * 5) % 44)}" height="12" rx="4" fill="rgba(255,255,255,0.16)" />
          `).join('')}
        </g>
      `;

    case 'knowledge-graph':
      return `
        <g>
          <rect x="774" y="96" width="354" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- Structured semantic node graph -->
          <line x1="952" y1="296" x2="848" y2="196" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
          <line x1="952" y1="296" x2="1056" y2="196" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
          <line x1="952" y1="296" x2="844" y2="404" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
          <line x1="952" y1="296" x2="1062" y2="398" stroke="#EB3B2D" stroke-width="1.5" />
          <line x1="848" y1="196" x2="1056" y2="196" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
          <circle cx="848" cy="196" r="16" fill="#16161C" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
          <circle cx="1056" cy="196" r="16" fill="#16161C" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
          <circle cx="844" cy="404" r="16" fill="#16161C" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
          <circle cx="1062" cy="398" r="18" fill="#1C1315" stroke="#EB3B2D" stroke-width="1.5" />
          <circle cx="952" cy="296" r="32" fill="#181820" stroke="#FFFFFF" stroke-width="1.5" />
          <circle cx="952" cy="296" r="8" fill="#EB3B2D" />
          <text x="812" y="492" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#A1A1AA" letter-spacing="1.8">VERIFIED KNOWLEDGE BASE</text>
        </g>
      `;

    case 'roadmap-horizon':
      return `
        <g>
          <rect x="774" y="96" width="354" height="438" rx="18" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <!-- Architectural timeline horizon -->
          <line x1="812" y1="316" x2="1090" y2="316" stroke="rgba(255,255,255,0.14)" stroke-width="1.5" />
          <line x1="812" y1="316" x2="964" y2="316" stroke="#EB3B2D" stroke-width="2.2" />
          <circle cx="836" cy="316" r="7" fill="#EB3B2D" />
          <circle cx="952" cy="316" r="9" fill="#09090B" stroke="#EB3B2D" stroke-width="2.5" />
          <circle cx="1064" cy="316" r="7" fill="#18181F" stroke="rgba(255,255,255,0.3)" stroke-width="1.5" />
          <rect x="812" y="180" width="124" height="84" rx="10" fill="#16161C" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
          <text x="828" y="212" font-family="JetBrains Mono" font-size="10" font-weight="600" fill="#10B981">LIVE NOW</text>
          <text x="828" y="238" font-family="Noto Sans" font-size="14" font-weight="700" fill="#FFFFFF">Omnia 1.0</text>
          <rect x="966" y="368" width="124" height="84" rx="10" fill="#191315" stroke="rgba(235,59,45,0.45)" stroke-width="1" />
          <text x="982" y="400" font-family="JetBrains Mono" font-size="10" font-weight="600" fill="#FF6B5E">NEXT R&amp;D</text>
          <text x="982" y="426" font-family="Noto Sans" font-size="14" font-weight="700" fill="#FFFFFF">Studio Gen-2</text>
        </g>
      `;

    case 'article-editorial':
    default: {
      // Deterministic per-article architectural geometry (varies cleanly by article number/seed)
      const motifIndex = Math.abs(seed) % 4;
      if (motifIndex === 0) {
        return `
          <g>
            <rect x="836" y="96" width="292" height="438" rx="16" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
            <circle cx="982" cy="${290 + shift}" r="96" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
            <circle cx="982" cy="${290 + shift}" r="58" fill="none" stroke="#EB3B2D" stroke-width="1.4" stroke-opacity="0.75" />
            <line x1="870" y1="${290 + shift}" x2="1094" y2="${290 + shift}" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
            <line x1="982" y1="164" x2="982" y2="416" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
            <circle cx="982" cy="${290 + shift}" r="7" fill="#EB3B2D" />
          </g>
        `;
      }
      if (motifIndex === 1) {
        return `
          <g>
            <rect x="836" y="96" width="292" height="438" rx="16" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
            <polygon points="982,${168 + shift} 1074,${258 + shift} 982,${348 + shift} 890,${258 + shift}" fill="#16161C" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
            <polygon points="982,${242 + shift} 1074,${332 + shift} 982,${422 + shift} 890,${332 + shift}" fill="none" stroke="#EB3B2D" stroke-width="1.5" stroke-opacity="0.8" />
            <circle cx="982" cy="${295 + shift}" r="5" fill="#EB3B2D" />
          </g>
        `;
      }
      if (motifIndex === 2) {
        return `
          <g>
            <rect x="836" y="96" width="292" height="438" rx="16" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
            ${[0, 1, 2, 3, 4].map((row) => `
              <rect x="872" y="${164 + row * 64}" width="${220 - row * 20}" height="34" rx="7" fill="${row === 2 ? '#1D1315' : '#15151B'}" stroke="${row === 2 ? '#EB3B2D' : 'rgba(255,255,255,0.10)'}" stroke-width="1.2" />
            `).join('')}
          </g>
        `;
      }
      return `
        <g>
          <rect x="836" y="96" width="292" height="438" rx="16" fill="#101014" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
          <path d="M874 ${392 + shift} Q 928 ${194 + shift}, 982 ${296 + shift} T 1090 ${202 + shift}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-opacity="0.8" />
          <path d="M874 ${424 + shift} Q 934 ${258 + shift}, 982 ${336 + shift} T 1090 ${252 + shift}" fill="none" stroke="#EB3B2D" stroke-width="1.6" stroke-opacity="0.85" />
          <circle cx="982" cy="${296 + shift}" r="6" fill="#EB3B2D" />
        </g>
      `;
    }
  }
}

function buildStaticPageOgSvg(spec: PageOgSpec): string {
  const headlineLines = wrapText(spec.headline, 24, 3);
  const subLines = wrapText(spec.subheadline, 54, 2);
  const headlineFontSize = headlineLines.length >= 3 ? 46 : 54;
  const headlineLineHeight = headlineLines.length >= 3 ? 58 : 66;
  const headlineStartY = headlineLines.length >= 3 ? 252 : 268;
  const subStartY = headlineStartY + headlineLines.length * headlineLineHeight + 22;

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
      <defs>
        <radialGradient id="subtleWarm" cx="84%" cy="22%" r="55%">
          <stop offset="0%" stop-color="#EB3B2D" stop-opacity="0.14" />
          <stop offset="55%" stop-color="#EB3B2D" stop-opacity="0.03" />
          <stop offset="100%" stop-color="#09090B" stop-opacity="0" />
        </radialGradient>
        <pattern id="archGrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.032)" stroke-width="1" />
        </pattern>
      </defs>

      <!-- Obsidian charcoal canvas -->
      <rect width="${WIDTH}" height="${HEIGHT}" fill="#09090B" />
      <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#archGrid)" />
      <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#subtleWarm)" />

      <!-- Outer architectural hairline border -->
      <rect x="36" y="36" width="${WIDTH - 72}" height="${HEIGHT - 72}" rx="20" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
      <!-- Disciplined top-left crimson accent stroke -->
      <rect x="76" y="36" width="164" height="3" fill="#EB3B2D" />

      <!-- Consistent Top-Left Brand Lockup -->
      ${renderVizraLogoSvg(76, 84, 34)}
      <text x="122" y="108" font-family="Noto Sans" font-size="22" font-weight="700" fill="#FFFFFF" letter-spacing="1.6">VIZRA</text>

      <!-- Page-Specific Eyebrow -->
      <text x="76" y="182" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#FF6B5E" letter-spacing="2.4">${esc(spec.eyebrow)}</text>

      <!-- Page-Specific Headline -->
      ${headlineLines
        .map(
          (line, idx) =>
            `<text x="76" y="${headlineStartY + idx * headlineLineHeight}" font-family="Noto Sans" font-size="${headlineFontSize}" font-weight="700" fill="#FFFFFF" letter-spacing="-1.2">${esc(line)}</text>`
        )
        .join('\n      ')}

      <!-- Page-Specific Supporting Description -->
      ${subLines
        .map(
          (line, idx) =>
            `<text x="76" y="${subStartY + idx * 30}" font-family="Noto Sans" font-size="20" font-weight="400" fill="#A1A1AA">${esc(line)}</text>`
        )
        .join('\n      ')}

      <!-- Right-Side Route-Specific Architectural Composition -->
      ${renderCompositionArtwork(spec.composition, spec.variantSeed || 1)}

      <!-- Bottom Divider & Canonical Domain Stamp -->
      <line x1="76" y1="528" x2="728" y2="528" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
      <text x="76" y="562" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#D4D4D8" letter-spacing="0.8">${esc(spec.footerPath)}</text>
      <text x="530" y="562" font-family="JetBrains Mono" font-size="12" fill="#71717A" letter-spacing="1.2">AI CREATIVE STUDIO</text>
    </svg>
  `;
}

function buildBlogArticleOgSvg(post: BlogPostSummary): string {
  const headlineLines = wrapText(post.title, 28, 3);
  const descLines = wrapText(post.excerpt || post.description, 58, 2);
  const headlineFontSize = headlineLines.length >= 3 ? 40 : 46;
  const headlineLineHeight = headlineLines.length >= 3 ? 52 : 58;
  const headlineStartY = 238;
  const descStartY = headlineStartY + headlineLines.length * headlineLineHeight + 22;
  const articleNum = String(post.number || 1).padStart(2, '0');
  const authorLabel = post.author || 'VIZRA Editorial Research';
  const metaLine = `${post.publishedAt}  ·  ${authorLabel}`;

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
      <defs>
        <radialGradient id="blogWarm" cx="88%" cy="76%" r="55%">
          <stop offset="0%" stop-color="#EB3B2D" stop-opacity="0.13" />
          <stop offset="60%" stop-color="#EB3B2D" stop-opacity="0.02" />
          <stop offset="100%" stop-color="#09090B" stop-opacity="0" />
        </radialGradient>
        <pattern id="blogGrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.028)" stroke-width="1" />
        </pattern>
      </defs>

      <rect width="${WIDTH}" height="${HEIGHT}" fill="#09090B" />
      <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#blogGrid)" />
      <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#blogWarm)" />

      <rect x="36" y="36" width="${WIDTH - 72}" height="${HEIGHT - 72}" rx="20" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1.2" />
      <rect x="76" y="36" width="210" height="3" fill="#EB3B2D" />

      <!-- Top-Left VIZRA Blog Lockup -->
      ${renderVizraLogoSvg(76, 84, 34)}
      <text x="122" y="108" font-family="Noto Sans" font-size="22" font-weight="700" fill="#FFFFFF" letter-spacing="1.6">VIZRA</text>
      <text x="220" y="107" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#71717A" letter-spacing="2">JOURNAL · MONOGRAPH ${esc(articleNum)}</text>

      <!-- Article Topic / Category Eyebrow -->
      <text x="76" y="176" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#FF6B5E" letter-spacing="2">${esc(post.category.toUpperCase())}</text>

      <!-- Article Headline -->
      ${headlineLines
        .map(
          (line, idx) =>
            `<text x="76" y="${headlineStartY + idx * headlineLineHeight}" font-family="Noto Sans" font-size="${headlineFontSize}" font-weight="700" fill="#FFFFFF" letter-spacing="-0.9">${esc(line)}</text>`
        )
        .join('\n      ')}

      <!-- Article Description -->
      ${descLines
        .map(
          (line, idx) =>
            `<text x="76" y="${descStartY + idx * 28}" font-family="Noto Sans" font-size="18" font-weight="400" fill="#A1A1AA">${esc(line)}</text>`
        )
        .join('\n      ')}

      <!-- Right-Side Deterministic Article Architectural Motif -->
      ${renderCompositionArtwork('article-editorial', post.number || 1)}
      <text x="866" y="138" font-family="JetBrains Mono" font-size="11" font-weight="600" fill="#FF6B5E" letter-spacing="2">ARTICLE ${esc(articleNum)}</text>
      <text x="866" y="504" font-family="JetBrains Mono" font-size="11" fill="#A1A1AA" letter-spacing="1">${esc(`${post.readTimeMinutes || 12} MIN READ`)}</text>

      <!-- Bottom Divider & Metadata -->
      <line x1="76" y1="528" x2="796" y2="528" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
      <text x="76" y="562" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#D4D4D8">${esc(metaLine)}</text>
      <text x="588" y="562" font-family="JetBrains Mono" font-size="12" fill="#71717A">${esc(`${SITE_HOST}/blog`)}</text>
    </svg>
  `;
}

function renderSvgToPng(svg: string, fontFiles: string[]): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: WIDTH,
    },
    font: {
      fontFiles,
      loadSystemFonts: true,
      defaultFontFamily: 'Noto Sans',
    },
  });
  const pngData = resvg.render();
  return Buffer.from(pngData.asPng());
}

export interface GeneratedOgSummary {
  staticCount: number;
  articleCount: number;
  totalCount: number;
  outputFiles: string[];
}

export function generateAllPageSpecificOgImages(
  rootDir: string,
  distDir?: string
): GeneratedOgSummary {
  const fontFiles = getAvailableFontFiles();
  const publicOgDir = path.resolve(rootDir, 'public', 'og');
  const publicArticlesDir = path.join(publicOgDir, 'articles');
  fs.mkdirSync(publicArticlesDir, { recursive: true });

  const distOgDir = distDir ? path.join(distDir, 'og') : null;
  const distArticlesDir = distOgDir ? path.join(distOgDir, 'articles') : null;
  if (distArticlesDir) {
    fs.mkdirSync(distArticlesDir, { recursive: true });
  }

  const outputFiles: string[] = [];

  // 1. Generate unique 1200x630 PNG for every static public page + knowledge subpage
  for (const spec of STATIC_PAGE_OG_SPECS) {
    const svg = buildStaticPageOgSvg(spec);
    const pngBuffer = renderSvgToPng(svg, fontFiles);
    const relFromPublic = spec.ogPath.replace(/^\/+/, '');
    const publicTarget = path.resolve(rootDir, 'public', relFromPublic);
    fs.mkdirSync(path.dirname(publicTarget), { recursive: true });
    fs.writeFileSync(publicTarget, pngBuffer);
    outputFiles.push(spec.ogPath);

    if (distDir && fs.existsSync(distDir)) {
      const distTarget = path.join(distDir, relFromPublic);
      fs.mkdirSync(path.dirname(distTarget), { recursive: true });
      fs.writeFileSync(distTarget, pngBuffer);
    }

    // Sync legacy /og-image.png with /og/home.png so older external shares stay crisp & identical to Home
    if (spec.routePath === '/') {
      fs.writeFileSync(path.resolve(rootDir, 'public', 'og-image.png'), pngBuffer);
      if (distDir && fs.existsSync(distDir)) {
        fs.writeFileSync(path.join(distDir, 'og-image.png'), pngBuffer);
      }
    }
  }

  // 2. Generate unique 1200x630 PNG for every published blog article
  const publishedPosts = getPublishedBlogSummaries();
  for (const post of publishedPosts) {
    const safeSlug = sanitizeOgSlug(post.slug);
    const ogPath = `/og/articles/${safeSlug}.png`;
    const svg = buildBlogArticleOgSvg(post);
    const pngBuffer = renderSvgToPng(svg, fontFiles);

    const publicTarget = path.join(publicArticlesDir, `${safeSlug}.png`);
    fs.writeFileSync(publicTarget, pngBuffer);
    outputFiles.push(ogPath);

    if (distArticlesDir && fs.existsSync(distArticlesDir)) {
      fs.writeFileSync(path.join(distArticlesDir, `${safeSlug}.png`), pngBuffer);
    }
  }

  return {
    staticCount: STATIC_PAGE_OG_SPECS.length,
    articleCount: publishedPosts.length,
    totalCount: STATIC_PAGE_OG_SPECS.length + publishedPosts.length,
    outputFiles,
  };
}

// Allow direct CLI execution via `tsx scripts/generateOgImages.ts`
const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'generateOgImages.ts'));

if (isDirectExecution) {
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, 'dist');
  const summary = generateAllPageSpecificOgImages(
    rootDir,
    fs.existsSync(distDir) ? distDir : undefined
  );
  console.log(
    `[OG Images] Generated ${summary.totalCount} unique 1200x630 PNG social cards (${summary.staticCount} static/knowledge pages + ${summary.articleCount} blog articles) in public/og/.`
  );
}
