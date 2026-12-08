import fs from 'fs';
import path from 'path';
import {
  GEO_BENCHMARK_PLATFORMS,
  GEO_BENCHMARK_QUERIES,
  createEmptyBenchmarkLedger,
  type GeoBenchmarkResultRecord,
} from '../src/config/geoBenchmark';
import { SITE_ORIGIN } from '../src/config/siteConfig';

interface GeoBenchmarkLedgerFile {
  schemaVersion: string;
  generatedAt: string;
  targetOrigin: string;
  platforms: string[];
  queries: typeof GEO_BENCHMARK_QUERIES;
  records: GeoBenchmarkResultRecord[];
}

function buildMarkdownReport(ledger: GeoBenchmarkLedgerFile): string {
  const lines: string[] = [
    '# VIZRA AI Visibility & GEO Benchmarking Ledger',
    '',
    `- **Target Origin**: ${ledger.targetOrigin}`,
    `- **Generated / Updated**: ${ledger.generatedAt}`,
    `- **Platforms**: ${ledger.platforms.join(', ')}`,
    `- **Standard Queries**: ${ledger.queries.length}`,
    '',
    '> **Integrity Rule**: Unobserved rows remain `pending_manual_or_api_run` (`null`) until genuinely tested across each live AI answer engine. Never fabricate visibility scores or citation confirmations.',
    '',
    '## Query Reference & Expected Grounding Facts',
    '',
  ];

  for (const q of ledger.queries) {
    lines.push(`### ${q.exactQuery}`);
    lines.push(`- **Expected Official URLs**: ${q.expectedOfficialUrls.join(', ')}`);
    lines.push(`- **Expected Core Facts**: ${q.expectedFacts.join(' | ')}`);
    lines.push(`- **Inaccuracies to Flag**: ${q.forbiddenInaccuracies.join(' | ')}`);
    lines.push('');
  }

  lines.push('## Evaluation Results Matrix');
  lines.push('');
  lines.push(
    '| Date Tested | Platform | Exact Query | VIZRA Mentioned | Info Accurate | Official Site Cited | Status | Incorrect / Missing Info |'
  );
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const row of ledger.records) {
    const fmtBool = (v: boolean | null) =>
      v === null ? 'Pending' : v ? 'Yes' : 'No';
    lines.push(
      `| ${row.dateTested} | ${row.platform} | ${row.exactQuery} | ${fmtBool(row.vizraMentioned)} | ${fmtBool(row.informationAccurate)} | ${fmtBool(row.officialWebsiteCited)} | ${row.evaluationStatus} | ${row.incorrectOrMissingInfo || '—'} |`
    );
  }

  lines.push('');
  return lines.join('\n');
}

function main() {
  const args = new Set(process.argv.slice(2));
  const resetLedger = args.has('--reset');
  const exportOnly = args.has('--export-only');

  const outDir = path.resolve(process.cwd(), 'data', 'geo_benchmarks');
  fs.mkdirSync(outDir, { recursive: true });

  const jsonPath = path.join(outDir, 'latest-benchmark.json');
  const mdPath = path.join(outDir, 'BENCHMARK_REPORT.md');

  const today = new Date().toISOString().slice(0, 10);
  let records = createEmptyBenchmarkLedger(today);

  if (!resetLedger && fs.existsSync(jsonPath)) {
    try {
      const existing = JSON.parse(
        fs.readFileSync(jsonPath, 'utf-8')
      ) as Partial<GeoBenchmarkLedgerFile>;
      if (Array.isArray(existing.records) && existing.records.length > 0) {
        const byKey = new Map<string, GeoBenchmarkResultRecord>();
        for (const r of existing.records) {
          byKey.set(`${r.platform}::${r.exactQuery}`, r);
        }
        records = records.map((blank) => {
          const prev = byKey.get(`${blank.platform}::${blank.exactQuery}`);
          return prev && prev.evaluationStatus === 'evaluated' ? prev : blank;
        });
      }
    } catch {
      // Regenerate clean ledger if existing JSON was malformed
    }
  }

  const ledger: GeoBenchmarkLedgerFile = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    targetOrigin: SITE_ORIGIN,
    platforms: [...GEO_BENCHMARK_PLATFORMS],
    queries: GEO_BENCHMARK_QUERIES,
    records,
  };

  fs.writeFileSync(jsonPath, JSON.stringify(ledger, null, 2), 'utf-8');
  fs.writeFileSync(mdPath, buildMarkdownReport(ledger), 'utf-8');

  const evaluatedCount = records.filter(
    (r) => r.evaluationStatus === 'evaluated'
  ).length;

  console.log(
    `[GEO Benchmark] Exported ${records.length} benchmark checks (${GEO_BENCHMARK_PLATFORMS.length} platforms x ${GEO_BENCHMARK_QUERIES.length} queries).`
  );
  console.log(`[GEO Benchmark] Evaluated: ${evaluatedCount}/${records.length}`);
  console.log(`[GEO Benchmark] JSON ledger: ${path.relative(process.cwd(), jsonPath)}`);
  console.log(`[GEO Benchmark] Markdown report: ${path.relative(process.cwd(), mdPath)}`);

  if (!exportOnly) {
    console.log('\nNext step for manual or scheduled platform verification:');
    console.log(
      'Run each exactQuery on ChatGPT, Gemini, Perplexity, and Google AI Mode, then record verified observations in data/geo_benchmarks/latest-benchmark.json and re-run `npm run geo:benchmark -- --export-only`.'
    );
  }
}

main();
