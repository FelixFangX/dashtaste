import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { callTool, mcpTools } from '../src/mcp/tools.js';
import { tasteSpecimen } from '../src/specimens.js';
import { tasteNames } from '../src/tastes.js';

describe('MCP tools', () => {
  it('registers list, tokens, example, check, check_recharts, fix, and apply', () => {
    expect(mcpTools.map((tool) => tool.name)).toEqual([
      'list_tastes',
      'taste_tokens',
      'taste_example',
      'check_taste',
      'check_recharts',
      'fix_taste',
      'apply_taste',
    ]);
  });

  it('lists every named taste', async () => {
    const catalog = (await callTool('list_tastes')) as { id: string }[];
    expect(catalog.map((taste) => taste.id)).toEqual([...tasteNames]);
  });

  it('fails a rainbow option and accepts the saas-dense fixture', async () => {
    const rainbow = (await callTool('check_taste', {
      taste: 'saas-dense',
      option: tasteSpecimen('rainbow'),
    })) as {
      taste: string;
      score: number;
      findings: { ruleId: string; severity: string }[];
    };
    expect(rainbow.taste).toBe('saas-dense');
    expect(
      rainbow.findings.some(
        (finding) => finding.ruleId === 'DT030' && finding.severity === 'error',
      ),
    ).toBe(true);
    expect(rainbow.score).toBeLessThan(90);

    const passing = (await callTool('check_taste', {
      optionJson: JSON.stringify(tasteSpecimen('saas-dense')),
    })) as { taste: string; score: number; findings: unknown[] };
    expect(passing.taste).toBe('saas-dense');
    expect(passing.findings).toEqual([]);
    expect(passing.score).toBe(100);
  });

  it('returns tokens and an example that scores 100', async () => {
    const tokens = (await callTool('taste_tokens', { taste: 'editorial-data' })) as {
      id: string;
      rules: string;
    };
    expect(tokens.id).toBe('editorial-data');
    expect(tokens.rules).toContain('story annotations');
    const example = await callTool('taste_example', { taste: 'ops-wall' });
    const checked = (await callTool('check_taste', { taste: 'ops-wall', option: example })) as {
      score: number;
    };
    expect(checked.score).toBe(100);
  });

  it('apply returns the bundle and can write it', async () => {
    const bundle = (await callTool('apply_taste', { taste: 'cn-ecommerce' })) as {
      taste: string;
      example: unknown;
      wrote?: string[];
    };
    expect(bundle.taste).toBe('cn-ecommerce');
    expect(bundle.wrote).toBeUndefined();
    expect(
      (
        (await callTool('check_taste', { taste: 'cn-ecommerce', option: bundle.example })) as {
          score: number;
        }
      ).score,
    ).toBe(100);

    const dir = mkdtempSync(join(tmpdir(), 'dashtaste-mcp-'));
    try {
      const written = (await callTool('apply_taste', { taste: 'cn-ecommerce', out: dir })) as {
        wrote: string[];
      };
      expect(written.wrote).toEqual([join(dir, 'tokens.json'), join(dir, 'example.json')]);
      expect(JSON.parse(readFileSync(join(dir, 'tokens.json'), 'utf8')).id).toBe('cn-ecommerce');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('filters check_taste the same way as the CLI and names the basis', async () => {
    const smooth = {
      animation: true,
      backgroundColor: '#ffffff',
      legend: { show: false },
      yAxis: { type: 'value', min: 0, scale: false, name: 'Orders' },
      xAxis: { type: 'category', data: ['Mon', 'Tue'] },
      series: [
        {
          type: 'line',
          data: [1, 2],
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2, color: '#243635' },
          itemStyle: { color: '#243635' },
        },
      ],
    };
    const report = (await callTool('check_taste', {
      taste: 'saas-dense',
      option: smooth,
    })) as {
      ruleset: string;
      ran: string[];
      findings: { ruleId: string; basis: string; name: string; path: string; severity: string }[];
    };
    expect(report.ruleset).toBe('dt-2026.2');
    expect(report.ran).not.toContain('DT022');
    expect(report.findings.find((finding) => finding.ruleId === 'DT003')).toMatchObject({
      name: 'smooth-line',
      basis: 'heuristic',
      severity: 'warn',
      path: 'charts[0].series[0]',
    });
    expect(report.findings.find((finding) => finding.ruleId === 'DT034')?.basis).toBe('taste');
    const disabled = (await callTool('check_taste', {
      taste: 'saas-dense',
      option: smooth,
      disable: ['DT003', 'DT034'],
    })) as { findings: { ruleId: string }[] };
    expect(disabled.findings.map((finding) => finding.ruleId)).not.toEqual(
      expect.arrayContaining(['DT003', 'DT034']),
    );
    const only = (await callTool('check_taste', {
      taste: 'saas-dense',
      option: smooth,
      only: ['DT003'],
    })) as { ran: string[] };
    expect(only.ran).toEqual(['DT003']);
    await expect(callTool('check_taste', { option: smooth, only: ['DT099'] })).rejects.toThrow(
      'unknown rule in only: DT099',
    );
    await expect(callTool('check_taste', { option: smooth, disable: 'DT003' })).rejects.toThrow(
      /disable must be an array/,
    );
  });

  it('fixes mechanical violations via fix_taste and reports before/after scores', async () => {
    const messy = {
      animation: true,
      color: ['#5470c6', '#91cc75'],
      yAxis: { type: 'value', min: 50, scale: true },
      xAxis: { type: 'category', data: ['Mon', 'Tue'] },
      series: [
        { type: 'bar', data: [120, 180], barMaxWidth: 40 },
        { type: 'line', smooth: true, data: [100, 140] },
      ],
    };
    const result = (await callTool('fix_taste', {
      taste: 'saas-dense',
      optionJson: JSON.stringify(messy),
    })) as {
      fixed: Record<string, unknown>;
      changes: { ruleId: string; path: string; summary: string }[];
      before: { score: number; summary: { errors: number } };
      after: { score: number; summary: { errors: number }; findings: { ruleId: string }[] };
    };
    expect(result.before.summary.errors).toBeGreaterThan(0);
    expect(result.after.summary.errors).toBe(0);
    expect(result.after.score).toBeGreaterThan(result.before.score);
    expect(result.changes.map((c) => c.ruleId)).toEqual(
      expect.arrayContaining(['DT001', 'DT003', 'DT004', 'DT010', 'DT024', 'DT034']),
    );
    // Semantic issue DT009 (missing unit) remains honestly reported
    expect(result.after.findings.some((f) => f.ruleId === 'DT009')).toBe(true);
  });

  it('supports domOnly on check_taste for non-ECharts page-facts envelopes', async () => {
    const report = (await callTool('check_taste', {
      taste: 'ops-wall',
      domOnly: true,
      option: {
        charts: [],
        page: { background: '#ffffff' },
        emojis: [{ selector: 'h1', text: '🚀 Status' }],
      },
    })) as {
      checkMode: string;
      echartsCount: number;
      chartsReviewed: number;
      findings: { ruleId: string }[];
      note: string;
    };
    expect(report.checkMode).toBe('dom-only');
    expect(report.echartsCount).toBe(0);
    expect(report.chartsReviewed).toBe(0);
    expect(report.note).toContain('DOM-only');
    expect(report.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(['DT021', 'DT035']),
    );
  });

  it('checks Recharts JSX and structured configs via check_recharts', async () => {
    const sloppyJsx = `
      <AreaChart data={[{ m: 'Jan', rev: 12000 }, { m: 'Feb', rev: 18000 }]}>
        <defs>
          <linearGradient id="g"><stop stopColor="#5470c6" /><stop stopColor="#ffffff" /></linearGradient>
        </defs>
        <XAxis dataKey="m" />
        <YAxis />
        <Area type="monotone" dataKey="rev" stroke="#5470c6" fill="url(#g)" dot={true} />
      </AreaChart>
    `;
    const bad = (await callTool('check_recharts', {
      code: sloppyJsx,
      taste: 'saas-exec',
    })) as {
      sourceFormat: string;
      taste: string;
      score: number;
      findings: { ruleId: string }[];
    };
    expect(bad.sourceFormat).toBe('recharts');
    expect(bad.taste).toBe('saas-exec');
    expect(bad.score).toBeLessThan(90);
    expect(bad.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(['DT001', 'DT003', 'DT004', 'DT009', 'DT017', 'DT036']),
    );

    const cleanConfig = {
      chartType: 'LineChart',
      backgroundColor: '#0D1117',
      xAxis: { dataKey: 't' },
      yAxis: { label: 'Latency (ms)', unit: 'ms' },
      references: [{ type: 'line', label: 'SLO 200ms', value: 200 }],
      series: [
        {
          type: 'line',
          dataKey: 'p50',
          stroke: '#38BDF8',
          strokeWidth: 1.5,
          dot: false,
          label: true,
        },
        {
          type: 'line',
          dataKey: 'p99',
          stroke: '#F43F5E',
          strokeWidth: 2,
          dot: false,
          label: true,
        },
      ],
    };
    const good = (await callTool('check_recharts', {
      configJson: JSON.stringify(cleanConfig),
      taste: 'ops-sre',
    })) as { sourceFormat: string; score: number; findings: unknown[] };
    expect(good.sourceFormat).toBe('recharts');
    expect(good.score).toBe(100);
    expect(good.findings).toEqual([]);

    await expect(callTool('check_recharts', { taste: 'saas-dense' })).rejects.toThrow(
      /code, config, or configJson is required/,
    );
  });

  it('serves tokens, examples, and apply bundles for saas-exec, ops-sre, and cn-finance', async () => {
    for (const taste of ['saas-exec', 'ops-sre', 'cn-finance'] as const) {
      const tokens = (await callTool('taste_tokens', { taste })) as { id: string; rules: string };
      expect(tokens.id).toBe(taste);
      const example = await callTool('taste_example', { taste });
      const checked = (await callTool('check_taste', { taste, option: example })) as {
        score: number;
      };
      expect(checked.score, taste).toBe(100);
      const bundle = (await callTool('apply_taste', { taste })) as { taste: string };
      expect(bundle.taste).toBe(taste);
    }
  });

  it('rejects an unknown tool and a disagreeing pack', async () => {
    await expect(callTool('preview_place')).rejects.toThrow(/Unknown tool/);
    await expect(
      callTool('check_taste', { taste: 'ops-wall', pack: 'global', option: { series: [] } }),
    ).rejects.toThrow(/aliases/);
  });
});
