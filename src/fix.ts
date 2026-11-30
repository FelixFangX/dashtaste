import { review, type Review } from './engine.js';
import { resolvePackOverlay } from './packs/index.js';
import { allColors, asArray, defaultColors, isRecord, series } from './rules/helpers.js';
import { paletteExceeds } from './taste-metrics.js';
import { tastes, type TasteName } from './tastes.js';
import type { CheckOptions, Option, PageFacts } from './types.js';

export interface FixChange {
  ruleId: string;
  path: string;
  summary: string;
}

export interface FixResult<T = unknown> {
  fixed: T;
  changes: FixChange[];
  before: Review;
  after: Review;
}

function deepClone<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (!value || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value) as T;
  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(value, copy);
    for (const entry of value) copy.push(deepClone(entry, seen));
    return copy as T;
  }
  const copy: Record<string, unknown> = {};
  seen.set(value, copy);
  for (const [key, entry] of Object.entries(value)) copy[key] = deepClone(entry, seen);
  return copy as T;
}

function stripGradients(
  node: unknown,
  chartPath: string,
  propPath: string,
  fallbackColor: string,
  changes: FixChange[],
  seen = new WeakSet<object>(),
): void {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    node.forEach((child, index) => {
      if (isRecord(child) && (child.type === 'linear' || child.type === 'radial')) {
        const solid = gradientFallback(child, fallbackColor);
        node[index] = solid;
        changes.push({
          ruleId: 'DT017',
          path: `${chartPath}.${propPath}[${index}]`,
          summary: `replaced ${String(child.type)} gradient fill with solid color ${solid}`,
        });
      } else {
        stripGradients(child, chartPath, `${propPath}[${index}]`, fallbackColor, changes, seen);
      }
    });
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    const nextPath = propPath ? `${propPath}.${key}` : key;
    if (isRecord(child) && (child.type === 'linear' || child.type === 'radial')) {
      const solid = gradientFallback(child, fallbackColor);
      (node as Record<string, unknown>)[key] = solid;
      changes.push({
        ruleId: 'DT017',
        path: `${chartPath}.${nextPath}`,
        summary: `replaced ${String(child.type)} gradient fill with solid color ${solid}`,
      });
    } else {
      stripGradients(child, chartPath, nextPath, fallbackColor, changes, seen);
    }
  }
}

function gradientFallback(gradient: Record<string, unknown>, fallbackColor: string): string {
  const stops = Array.isArray(gradient.colorStops) ? gradient.colorStops : [];
  for (const stop of stops) {
    if (isRecord(stop) && typeof stop.color === 'string' && stop.color.trim().length > 0) {
      return defaultColors.has(stop.color.toLowerCase()) ? fallbackColor : stop.color;
    }
  }
  return fallbackColor;
}

function stripGlow(
  node: unknown,
  chartPath: string,
  propPath: string,
  changes: FixChange[],
  seen = new WeakSet<object>(),
): void {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    node.forEach((child, index) =>
      stripGlow(child, chartPath, `${propPath}[${index}]`, changes, seen),
    );
    return;
  }
  const record = node as Record<string, unknown>;
  if (typeof record.shadowBlur === 'number' && record.shadowBlur >= 10) {
    delete record.shadowBlur;
    if ('shadowColor' in record) delete record.shadowColor;
    changes.push({
      ruleId: 'DT018',
      path: propPath ? `${chartPath}.${propPath}` : chartPath,
      summary: 'removed glow shadowBlur/shadowColor',
    });
  }
  for (const [key, child] of Object.entries(record)) {
    stripGlow(child, chartPath, propPath ? `${propPath}.${key}` : key, changes, seen);
  }
}

function fixSingleChart(
  option: Option,
  chartPath: string,
  taste: TasteName,
  pack: 'global' | 'cn',
  mode: 'light' | 'dark',
  palette: readonly string[],
  activeRules: Set<string>,
  changes: FixChange[],
): void {
  const shouldFix = (id: string) => activeRules.has(id);

  // DT017: strip linear/radial gradient fills mechanically
  if (shouldFix('DT017')) {
    stripGradients(option, chartPath, '', palette[0], changes);
  }

  // DT018: strip decorative glow shadowBlur >= 10 (and paired shadowColor)
  if (shouldFix('DT018')) {
    stripGlow(option, chartPath, '', changes);
  }

  // DT001 / DT002: replace default or rainbow palettes with taste palette tokens
  const seriesList = series(option);
  const hasDefaultPalette =
    (seriesList.length > 1 &&
      !asArray(option.color).length &&
      seriesList.some((item) => !item.itemStyle?.color && !item.lineStyle?.color)) ||
    allColors(option).some((entry) => defaultColors.has(entry.toLowerCase()));
  const hasRainbowPalette = paletteExceeds(option, 6, 5);

  if ((shouldFix('DT001') && hasDefaultPalette) || (shouldFix('DT002') && hasRainbowPalette)) {
    option.color = [...palette];
    seriesList.forEach((item, index) => {
      const replacement = palette[index % palette.length];
      if (
        item.itemStyle &&
        typeof item.itemStyle.color === 'string' &&
        (defaultColors.has(item.itemStyle.color.toLowerCase()) || hasRainbowPalette)
      ) {
        item.itemStyle.color = replacement;
      }
      if (
        item.lineStyle &&
        typeof item.lineStyle.color === 'string' &&
        (defaultColors.has(item.lineStyle.color.toLowerCase()) || hasRainbowPalette)
      ) {
        item.lineStyle.color = replacement;
      }
      asArray(item.data).forEach((datum, datumIndex) => {
        if (
          isRecord(datum) &&
          isRecord(datum.itemStyle) &&
          typeof datum.itemStyle.color === 'string' &&
          (defaultColors.has(datum.itemStyle.color.toLowerCase()) || hasRainbowPalette)
        ) {
          datum.itemStyle.color = palette[datumIndex % palette.length];
        }
      });
    });
    if (shouldFix('DT001') && hasDefaultPalette) {
      changes.push({
        ruleId: 'DT001',
        path: `${chartPath}.color`,
        summary: `replaced default palette with ${taste} tokens`,
      });
    }
    if (shouldFix('DT002') && hasRainbowPalette) {
      changes.push({
        ruleId: 'DT002',
        path: `${chartPath}.color`,
        summary: `replaced rainbow palette with ${taste} tokens`,
      });
    }
  }

  // DT003: set smooth: false on line series
  if (shouldFix('DT003')) {
    seriesList.forEach((item, index) => {
      if (
        item.type === 'line' &&
        (item.smooth === true || (typeof item.smooth === 'number' && item.smooth > 0))
      ) {
        item.smooth = false;
        changes.push({
          ruleId: 'DT003',
          path: `${chartPath}.series[${index}].smooth`,
          summary: 'set smooth to false',
        });
      }
    });
  }

  // DT004: set showSymbol: false on flagged line series
  if (shouldFix('DT004')) {
    seriesList.forEach((item, index) => {
      if (
        item.type === 'line' &&
        item.showSymbol !== false &&
        item.symbol !== 'none' &&
        asArray(item.data).length > 0 &&
        !(
          asArray(item.data).length <= 31 &&
          item.symbol === 'circle' &&
          typeof item.symbolSize === 'number' &&
          item.symbolSize <= 5 &&
          seriesList.filter(
            (s) => s.type === 'line' && s.showSymbol !== false && s.symbol === 'circle',
          ).length <= 1
        ) &&
        !(
          asArray(item.data).length <= 31 &&
          item.symbol === 'emptyCircle' &&
          typeof item.symbolSize === 'number' &&
          item.symbolSize <= 5 &&
          item.lineStyle?.type === 'dashed'
        )
      ) {
        item.showSymbol = false;
        changes.push({
          ruleId: 'DT004',
          path: `${chartPath}.series[${index}].showSymbol`,
          summary: 'set showSymbol to false',
        });
      }
    });
  }

  // DT010: ensure bar value axis starts at zero (min: 0, scale: false)
  if (shouldFix('DT010')) {
    for (const dimension of ['x', 'y'] as const) {
      const axisProp = dimension === 'x' ? option.xAxis : option.yAxis;
      const axes = asArray(axisProp);
      axes.forEach((axis, axisIndex) => {
        if (!(axis.type === 'value' || (!axis.type && !axis.data))) return;
        const bars = seriesList.filter(
          (item) => item.type === 'bar' && (item[`${dimension}AxisIndex`] ?? 0) === axisIndex,
        );
        if (
          bars.length &&
          ((typeof axis.min === 'number' && axis.min > 0) || axis.scale === true)
        ) {
          axis.min = 0;
          axis.scale = false;
          changes.push({
            ruleId: 'DT010',
            path: `${chartPath}.${dimension}Axis[${axisIndex}]`,
            summary: 'set min: 0 and scale: false on bar value axis',
          });
        }
      });
    }
  }

  // DT023: hide redundant legend on single-series charts
  if (shouldFix('DT023') && seriesList.length === 1) {
    const legends = asArray(option.legend);
    if (legends.some((l) => l.show !== false)) {
      for (const legend of legends) {
        if (legend.show !== false) legend.show = false;
      }
      changes.push({
        ruleId: 'DT023',
        path: `${chartPath}.legend`,
        summary: 'set legend.show to false for single series',
      });
    }
  }

  // DT024: clamp missing/invalid/oversized bar width to cap
  if (shouldFix('DT024')) {
    const cap = pack === 'cn' && mode === 'dark' ? 32 : 24;
    seriesList.forEach((item, index) => {
      if (item.type !== 'bar') return;
      const width = item.barMaxWidth ?? item.barWidth;
      if (
        typeof width !== 'number' ||
        width > cap ||
        width <= 0 ||
        (typeof item.barWidth === 'number' && item.barWidth > cap)
      ) {
        if (typeof item.barWidth === 'number' && item.barWidth > cap) item.barWidth = cap;
        if (
          typeof item.barMaxWidth !== 'number' ||
          item.barMaxWidth > cap ||
          item.barMaxWidth <= 0
        ) {
          item.barMaxWidth = cap;
        }
        changes.push({
          ruleId: 'DT024',
          path: `${chartPath}.series[${index}].barMaxWidth`,
          summary: `clamped barMaxWidth to ${cap}`,
        });
      }
    });
  }

  // DT034: turn off animation when the selected taste disallows motion
  if (
    shouldFix('DT034') &&
    tastes[taste].composition.motion === 'none' &&
    option.animation === true
  ) {
    option.animation = false;
    changes.push({
      ruleId: 'DT034',
      path: `${chartPath}.animation`,
      summary: 'set animation to false',
    });
  }
}

/**
 * Pure, deterministic, non-destructive auto-fixer for mechanical ECharts violations.
 * Does not invent data, units, or chart structure; semantic issues remain in `after.findings`.
 */
export function fixOption<T = unknown>(
  input: T,
  options: CheckOptions | TasteName = {},
): FixResult<T> {
  const checkOptions: CheckOptions = typeof options === 'string' ? { taste: options } : options;
  const before = review(input, checkOptions);
  const fixed = deepClone(input);
  const changes: FixChange[] = [];

  const taste = before.taste;
  const pack = before.pack;
  const mode = before.mode;
  const palette = checkOptions.packOverlay
    ? resolvePackOverlay(checkOptions.packOverlay)[mode].categorical
    : tastes[taste].tokens.categorical;
  const activeRules = new Set(before.ran);

  const chartOptions: Option[] = Array.isArray(fixed)
    ? (fixed as Option[])
    : isRecord(fixed) && 'charts' in fixed && Array.isArray((fixed as unknown as PageFacts).charts)
      ? (fixed as unknown as PageFacts).charts.map((c) => c.option)
      : [fixed as unknown as Option];

  chartOptions.forEach((option, index) => {
    fixSingleChart(option, `charts[${index}]`, taste, pack, mode, palette, activeRules, changes);
  });

  const after = review(fixed, checkOptions);
  return { fixed, changes, before, after };
}

export const fixTaste = fixOption;
