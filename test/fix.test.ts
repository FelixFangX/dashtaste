import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fixOption, fixTaste } from '../src/fix.js';
import { tasteSpecimen } from '../src/specimens.js';
import { tastes } from '../src/tastes.js';
import type { Option, PageFacts } from '../src/types.js';

describe('fixOption / fixTaste', () => {
  it('fixes mechanical violations deterministically without mutating input', () => {
    const messy: Option = {
      animation: true,
      backgroundColor: '#ffffff',
      color: [
        '#5470c6',
        '#91cc75',
        '#fac858',
        '#ee6666',
        '#73c0de',
        '#3ba272',
        '#fc8452',
        '#9a60b4',
      ],
      legend: { show: true },
      xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },
      yAxis: { type: 'value', min: 100, scale: true, name: 'Orders' },
      series: [
        {
          type: 'bar',
          name: 'Orders',
          data: [120, 180, 150],
          barMaxWidth: 48,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#5470c6' },
                { offset: 1, color: '#91cc75' },
              ],
            },
            shadowBlur: 18,
            shadowColor: 'rgba(84, 112, 198, 0.5)',
          },
        },
        {
          type: 'line',
          name: 'Target',
          smooth: true,
          data: [110, 160, 140],
          lineStyle: { width: 2, color: '#5470c6' },
        },
      ],
    };
    const snapshot = JSON.stringify(messy);

    const result = fixOption(messy, { taste: 'saas-dense' });

    // Non-destructive
    expect(JSON.stringify(messy)).toBe(snapshot);
    expect(fixTaste).toBe(fixOption);

    // Score improves and mechanical errors drop
    expect(result.before.summary.errors).toBeGreaterThan(0);
    expect(result.after.summary.errors).toBe(0);
    expect(result.after.score).toBeGreaterThan(result.before.score);

    const fixedIds = new Set(result.changes.map((c) => c.ruleId));
    expect(fixedIds).toEqual(
      new Set(['DT001', 'DT002', 'DT003', 'DT004', 'DT010', 'DT017', 'DT018', 'DT024', 'DT034']),
    );

    const fixed = result.fixed as Option;
    expect(fixed.animation).toBe(false);
    expect(fixed.color).toEqual([...tastes['saas-dense'].tokens.categorical]);
    expect((fixed.yAxis as Option).min).toBe(0);
    expect((fixed.yAxis as Option).scale).toBe(false);
    const fixedSeries = fixed.series as Option[];
    expect(fixedSeries[0].barMaxWidth).toBe(24);
    expect(typeof fixedSeries[0].itemStyle?.color).toBe('string');
    expect((fixedSeries[0].itemStyle as Record<string, unknown>).shadowBlur).toBeUndefined();
    expect((fixedSeries[0].itemStyle as Record<string, unknown>).shadowColor).toBeUndefined();
    expect(fixedSeries[1].smooth).toBe(false);
    expect(fixedSeries[1].showSymbol).toBe(false);

    // Idempotent on second run
    const second = fixOption(result.fixed, { taste: 'saas-dense' });
    expect(second.changes).toEqual([]);
    expect(second.after.score).toBe(result.after.score);
  });

  it('hides redundant single-series legend (DT023) and clamps cn dark barMaxWidth to 32 (DT024)', () => {
    const singleBar: Option = {
      animation: false,
      backgroundColor: '#121212',
      color: ['#3E6A88'],
      legend: { show: true },
      xAxis: { type: 'category', data: ['Q1', 'Q2'] },
      yAxis: { type: 'value', min: 0, scale: false, name: '销量 (万)' },
      series: [{ type: 'bar', name: '销量', data: [12, 18], barWidth: 50 }],
    };

    const result = fixOption(singleBar, { taste: 'cn-ecommerce', mode: 'dark' });
    expect(result.changes.map((c) => c.ruleId)).toEqual(['DT023', 'DT024']);
    expect((result.fixed.legend as Option).show).toBe(false);
    const bar = (result.fixed.series as Option[])[0];
    expect(bar.barWidth).toBe(32);
    expect(bar.barMaxWidth).toBe(32);
    expect(result.after.score).toBe(100);
  });

  it('fixes mechanical issues in test/fixtures/bad.json while honestly keeping semantic issues', () => {
    const bad = JSON.parse(readFileSync('test/fixtures/bad.json', 'utf8')) as PageFacts;
    const result = fixOption(bad, 'saas-dense');

    expect(result.before.summary.errors).toBe(2);
    expect(result.before.score).toBe(62);
    expect(result.after.summary.errors).toBe(0);
    expect(result.after.score).toBe(91);

    // Semantic/data rules (missing unit DT009, raw large numbers DT011) must NOT be faked
    const remainingIds = result.after.findings.map((f) => f.ruleId);
    expect(remainingIds).toContain('DT009');
    expect(remainingIds).toContain('DT011');
    // Mechanical rules are gone
    for (const id of ['DT001', 'DT003', 'DT004', 'DT010', 'DT024']) {
      expect(remainingIds).not.toContain(id);
    }
    // Envelope shape preserved
    expect(result.fixed.charts[0].id).toBe('sales');
  });

  it('fixes rainbow specimen and preserves array input shape', () => {
    const rainbow = tasteSpecimen('rainbow');
    const result = fixOption([rainbow], { taste: 'ops-wall' });

    expect(Array.isArray(result.fixed)).toBe(true);
    expect(result.fixed).toHaveLength(1);
    expect(result.before.findings.some((f) => f.ruleId === 'DT030')).toBe(true);
    expect(result.after.findings.some((f) => f.ruleId === 'DT030')).toBe(false);
    expect(result.after.findings.some((f) => f.ruleId === 'DT002')).toBe(false);
    expect(result.after.score).toBeGreaterThan(result.before.score);
  });

  it('respects only and disable filters', () => {
    const option: Option = {
      animation: true,
      yAxis: { type: 'value', min: 50, name: 'Orders' },
      xAxis: { type: 'category', data: ['A', 'B'] },
      series: [{ type: 'line', smooth: true, data: [10, 20] }],
    };

    const onlySmooth = fixOption(option, { taste: 'saas-dense', only: ['DT003'] });
    expect(onlySmooth.changes.map((c) => c.ruleId)).toEqual(['DT003']);
    expect((onlySmooth.fixed.series as Option[])[0].smooth).toBe(false);
    expect(onlySmooth.fixed.animation).toBe(true);

    const disableAnim = fixOption(option, { taste: 'saas-dense', disable: ['DT034'] });
    expect(disableAnim.changes.map((c) => c.ruleId)).not.toContain('DT034');
    expect(disableAnim.fixed.animation).toBe(true);
  });

  it('auto-fixes messy charts using vertical taste palettes (saas-exec, ops-sre, cn-finance)', () => {
    for (const taste of ['saas-exec', 'ops-sre', 'cn-finance'] as const) {
      const messy: Option = {
        animation: true,
        backgroundColor: tastes[taste].tokens.paper,
        color: ['#5470c6', '#91cc75'],
        legend: { show: false },
        xAxis: { type: 'category', data: ['A', 'B', 'C'] },
        yAxis: {
          type: 'value',
          min: 10,
          scale: true,
          name:
            taste === 'cn-finance'
              ? '规模 (¥万)'
              : taste === 'saas-exec'
                ? 'ARR ($M)'
                : 'Latency (ms)',
          axisLabel: {
            formatter:
              taste === 'cn-finance'
                ? '¥{value}万'
                : taste === 'saas-exec'
                  ? '${value}M'
                  : '{value}ms',
          },
        },
        series: [
          {
            type: 'line',
            name: 'Primary',
            smooth: true,
            data: [10, 20, 30],
            lineStyle: { width: 2, color: '#5470c6' },
            ...(taste === 'ops-sre'
              ? { markLine: { data: [{ yAxis: 25, name: 'SLO 25ms' }] } }
              : {}),
          },
        ],
      };

      const result = fixTaste(messy, { taste });
      expect(result.before.score, taste).toBeLessThan(100);
      expect(result.after.score, taste).toBe(100);
      expect(result.fixed.color, taste).toEqual([...tastes[taste].tokens.categorical]);
      expect(fixTaste(result.fixed, { taste }).changes, taste).toEqual([]);
    }
  });
});
