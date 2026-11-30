import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { callTool, mcpTools } from '../src/mcp/tools.js';
import { tasteSpecimen } from '../src/specimens.js';
import { tasteNames } from '../src/tastes.js';

describe('MCP tools', () => {
  it('registers list, tokens, example, check, fix, and apply', () => {
    expect(mcpTools.map((tool) => tool.name)).toEqual([
      'list_tastes',
      'taste_tokens',
      'taste_example',
      'check_taste',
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

  it('rejects an unknown tool and a disagreeing pack', async () => {
    await expect(callTool('preview_place')).rejects.toThrow(/Unknown tool/);
    await expect(
      callTool('check_taste', { taste: 'ops-wall', pack: 'global', option: { series: [] } }),
    ).rejects.toThrow(/aliases/);
  });
});
