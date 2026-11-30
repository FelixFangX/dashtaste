import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { domOnlyNote, domRuleIds, review } from '../src/engine.js';
import { extractPage } from '../src/extract.js';
import type { PageFacts } from '../src/types.js';

let browserAvailable = false;
try {
  const { chromium } = await import('playwright-core');
  const path =
    process.env.CHROME_PATH ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : chromium.executablePath());
  browserAvailable = existsSync(path);
} catch {}

/** Synthetic non-ECharts dashboard envelope (e.g., React / Recharts / Tailwind). */
function nonEchartsPageFacts(): PageFacts {
  return {
    charts: [],
    page: { background: '#ffffff' },
    texts: [
      {
        selector: '.subtitle',
        text: 'Active users',
        color: '#cccccc',
        background: '#ffffff',
        fontSize: 13,
        fontWeight: 400,
      },
      {
        selector: '.cn-label',
        text: '总销售额',
        color: '#111111',
        background: '#ffffff',
        fontSize: 10,
        fontWeight: 400,
      },
    ],
    kpis: [
      { selector: '#kpi-1', text: '$42,100', color: '#e11d48', fontSize: 28 },
      { selector: '#kpi-2', text: '1,240', color: '#2563eb', fontSize: 28 },
      { selector: '#kpi-3', text: '98.4%', color: '#16a34a', fontSize: 28 },
      { selector: '#kpi-4', text: '312ms', color: '#111111', fontSize: 28 },
      { selector: '#kpi-5', text: '99.9%', color: '#111111', fontSize: 28 },
      { selector: '#kpi-6', text: '4.2k', color: '#111111', fontSize: 28 },
      { selector: '#kpi-7', text: '18', color: '#111111', fontSize: 28 },
    ],
    emojis: [{ selector: 'h1', text: '🚀 Revenue Overview' }],
    helpers: [{ selector: '.kpi-help', text: 'Trending up this month compared to last month.' }],
  };
}

describe('DOM-only universal dashboard check mode', () => {
  it('runs rendered DOM rules cleanly on non-ECharts page facts and reports dom-only metadata', () => {
    const facts = nonEchartsPageFacts();
    const report = review(facts, { taste: 'saas-dense', domOnly: true });

    expect(report.checkMode).toBe('dom-only');
    expect(report.echartsCount).toBe(0);
    expect(report.chartsReviewed).toBe(0);
    expect(report.note).toBe(domOnlyNote);

    // Only DOM rules should execute
    expect(report.ran.every((id) => domRuleIds.has(id))).toBe(true);
    expect(report.ran).not.toContain('DT001');
    expect(report.ran).not.toContain('DT003');
    expect(report.ran).not.toContain('DT033');

    const ids = new Set(report.findings.map((f) => f.ruleId));
    expect(ids.has('DT015')).toBe(true); // low contrast text
    expect(ids.has('DT019')).toBe(true); // KPI overload (7 > 6)
    expect(ids.has('DT020')).toBe(true); // KPI rainbow (3 accent colors)
    expect(ids.has('DT021')).toBe(true); // emoji in heading
    expect(ids.has('DT027')).toBe(true); // missing tabular numerals
    expect(ids.has('DT028')).toBe(true); // missing hero metric hierarchy
    expect(ids.has('DT029')).toBe(true); // helper caption
    expect(report.score).toBeLessThan(100);
  });

  it('checks DT035 ground luminance and DT022 CJK min size without ECharts', () => {
    const facts = nonEchartsPageFacts();

    // ops-wall requires dark ground, so #ffffff triggers DT035 error on page
    const opsReport = review(facts, { taste: 'ops-wall', domOnly: true });
    expect(opsReport.findings.some((f) => f.ruleId === 'DT035' && f.severity === 'error')).toBe(
      true,
    );
    expect(opsReport.findings.find((f) => f.ruleId === 'DT035')?.path).toBe('page');

    // cn-ecommerce runs DT022 CJK min size
    const cnReport = review(facts, { taste: 'cn-ecommerce', domOnly: true });
    expect(cnReport.findings.some((f) => f.ruleId === 'DT022')).toBe(true);
  });

  it('never claims ECharts charts were checked even when input contains charts under domOnly', () => {
    const cleanDomWithChart: PageFacts = {
      charts: [
        {
          id: 'ignored',
          option: {
            animation: true,
            yAxis: { type: 'value', min: 100 },
            series: [{ type: 'bar', data: [10, 20] }],
          },
        },
      ],
      page: { background: '#F4F2EE' },
      texts: [
        {
          selector: 'h1',
          text: 'Operations',
          color: '#1A1A18',
          background: '#F4F2EE',
          fontSize: 24,
          fontWeight: 600,
        },
      ],
      kpis: [
        {
          selector: '#kpi-1',
          text: '$12.4k',
          color: '#1A1A18',
          fontSize: 32,
          fontVariantNumeric: 'tabular-nums',
        },
      ],
    };

    const report = review(cleanDomWithChart, { taste: 'saas-dense', domOnly: true });
    expect(report.checkMode).toBe('dom-only');
    expect(report.echartsCount).toBe(0);
    expect(report.chartsReviewed).toBe(0);
    expect(report.note).toBe(domOnlyNote);
    expect(report.findings).toEqual([]);
    expect(report.score).toBe(100);
  });

  it.skipIf(!browserAvailable)(
    'extracts a pure non-ECharts HTML page with zero ECharts instances and catches DOM findings',
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'dashtaste-dom-only-'));
      try {
        const htmlPath = join(dir, 'react-like.html');
        writeFileSync(
          htmlPath,
          `<!doctype html>
          <html>
            <body style="background:#ffffff;color:#111111;font-family:sans-serif">
              <h1>🔥 Sales Overview</h1>
              <p style="color:#cccccc;font-size:13px">Low contrast caption</p>
              <div class="kpi">
                <div data-kpi style="font-size:28px;color:#111111">$42,100</div>
                <p>Trending up this month compared to last month.</p>
              </div>
              <svg width="200" height="80"><rect width="40" height="60" fill="#3b82f6"/></svg>
            </body>
          </html>`,
        );
        const facts = await extractPage(htmlPath, { domOnly: true });
        expect(facts.charts).toEqual([]);
        const report = review(facts, { taste: 'ops-wall', domOnly: true });
        expect(report.checkMode).toBe('dom-only');
        expect(report.echartsCount).toBe(0);
        const ids = new Set(report.findings.map((f) => f.ruleId));
        expect(ids.has('DT015')).toBe(true);
        expect(ids.has('DT021')).toBe(true);
        expect(ids.has('DT027')).toBe(true);
        expect(ids.has('DT029')).toBe(true);
        expect(ids.has('DT035')).toBe(true);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
    30000,
  );
});
