import { check, review, type Review } from './engine.js';
import type { CheckOptions, Finding, Option, PageFacts } from './types.js';

export type RechartsChartKind = 'line' | 'bar' | 'area' | 'pie' | 'composed' | 'funnel';

export interface RechartsAxisConfig {
  id?: string | number;
  type?: 'number' | 'category';
  dataKey?: string;
  label?: string | { value?: string };
  unit?: string;
  tickFormatter?: string;
  domain?: [number | string, number | string];
}

export interface RechartsCellConfig {
  fill?: string;
  stroke?: string;
  value?: number;
  name?: string;
}

export interface RechartsSeriesConfig {
  type: 'line' | 'bar' | 'area' | 'pie' | 'funnel';
  dataKey?: string;
  name?: string;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  curveType?: string;
  dot?: boolean | { r?: number; radius?: number };
  label?: boolean | string | Record<string, unknown>;
  yAxisId?: string | number;
  xAxisId?: string | number;
  barSize?: number;
  maxBarSize?: number;
  innerRadius?: number | string;
  outerRadius?: number | string;
  isAnimationActive?: boolean;
  animationDuration?: number;
  data?: (number | Record<string, unknown>)[];
  cells?: RechartsCellConfig[];
  fillOpacity?: number;
}

export interface RechartsGradientConfig {
  id?: string;
  type: 'linear' | 'radial';
  stops?: string[];
}

export interface RechartsReferenceConfig {
  type: 'line' | 'area' | 'dot';
  label?: string;
  value?: number | string;
}

export interface RechartsChartConfig {
  chartType:
    | RechartsChartKind
    | 'LineChart'
    | 'BarChart'
    | 'AreaChart'
    | 'PieChart'
    | 'ComposedChart'
    | 'FunnelChart';
  id?: string;
  layout?: 'horizontal' | 'vertical';
  backgroundColor?: string;
  data?: Record<string, unknown>[];
  colors?: string[];
  legend?: boolean | { show?: boolean };
  animation?: boolean;
  barSize?: number;
  maxBarSize?: number;
  xAxis?: RechartsAxisConfig | RechartsAxisConfig[];
  yAxis?: RechartsAxisConfig | RechartsAxisConfig[];
  series?: RechartsSeriesConfig[];
  gradients?: RechartsGradientConfig[];
  references?: RechartsReferenceConfig[];
  glow?: boolean;
}

export interface RechartsPageConfig extends Omit<PageFacts, 'charts'> {
  charts: RechartsChartConfig[];
}

export type RechartsInput =
  string | RechartsChartConfig | RechartsChartConfig[] | RechartsPageConfig;

export interface RechartsReview extends Review {
  sourceFormat: 'recharts';
}

const CHART_TAG_MAP: Record<string, RechartsChartKind> = {
  LineChart: 'line',
  BarChart: 'bar',
  AreaChart: 'area',
  PieChart: 'pie',
  ComposedChart: 'composed',
  FunnelChart: 'funnel',
};

const SERIES_TAG_MAP: Record<string, RechartsSeriesConfig['type']> = {
  Line: 'line',
  Bar: 'bar',
  Area: 'area',
  Pie: 'pie',
  Funnel: 'funnel',
};

const SMOOTH_CURVE_TYPES = new Set([
  'monotone',
  'monotonex',
  'monotoney',
  'natural',
  'basis',
  'basisclosed',
  'basisopen',
  'bump',
  'bumpx',
  'bumpy',
  'cardinal',
  'cardinalclosed',
  'cardinalopen',
  'catmullrom',
]);

const TAILWIND_BG_MAP: Record<string, string> = {
  'bg-white': '#FFFFFF',
  'bg-black': '#000000',
  'bg-slate-950': '#020617',
  'bg-slate-900': '#0F172A',
  'bg-slate-50': '#F8FAFC',
  'bg-gray-950': '#030712',
  'bg-gray-900': '#111827',
  'bg-gray-50': '#F9FAFB',
  'bg-zinc-950': '#09090B',
  'bg-zinc-900': '#18181B',
  'bg-zinc-50': '#FAFAFA',
  'bg-neutral-950': '#0A0A0A',
  'bg-neutral-900': '#171717',
  'bg-neutral-50': '#FAFAFA',
  'bg-stone-950': '#0C0A09',
  'bg-stone-50': '#FAFAF9',
};

const PREFIX_CURRENCIES = new Set(['$', '€', '£', '¥', '₩']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeChartKind(raw: string): RechartsChartKind | undefined {
  if (raw in CHART_TAG_MAP) return CHART_TAG_MAP[raw];
  const lower = raw.toLowerCase();
  if (lower === 'line' || lower === 'linechart') return 'line';
  if (lower === 'bar' || lower === 'barchart') return 'bar';
  if (lower === 'area' || lower === 'areachart') return 'area';
  if (lower === 'pie' || lower === 'piechart') return 'pie';
  if (lower === 'composed' || lower === 'composedchart') return 'composed';
  if (lower === 'funnel' || lower === 'funnelchart') return 'funnel';
  return undefined;
}

/** Detect whether an unknown input is a Recharts JSX snippet or structured Recharts JSON config. */
export function isRechartsInput(input: unknown): boolean {
  if (typeof input === 'string') {
    return /<(?:LineChart|BarChart|AreaChart|PieChart|ComposedChart|FunnelChart)\b/.test(input);
  }
  if (Array.isArray(input)) {
    return (
      input.length > 0 &&
      input.every((item) => isRecord(item) && typeof item.chartType === 'string')
    );
  }
  if (isRecord(input)) {
    if (typeof input.chartType === 'string' && normalizeChartKind(input.chartType) !== undefined) {
      return true;
    }
    if (
      Array.isArray(input.charts) &&
      input.charts.length > 0 &&
      input.charts.every((item) => isRecord(item) && typeof item.chartType === 'string')
    ) {
      return true;
    }
  }
  return false;
}

/** Strip JS/TS comments while preserving strings and template literals. */
function stripComments(source: string): string {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < source.length) {
        const c = source[i];
        out += c;
        if (c === '\\' && i + 1 < source.length) {
          out += source[i + 1];
          i += 2;
          continue;
        }
        i += 1;
        if (c === quote) break;
      }
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** Read a balanced bracket/brace/paren expression starting at `start`. Returns end index (exclusive). */
function readBalanced(source: string, start: number, open: string, close: string): number {
  let depth = 0;
  let i = start;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < source.length) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  return source.length;
}

/** Parse a JS/JSON-like literal (array, object, string, number, boolean) safely without eval. */
function parseJsLiteral(raw: string): unknown {
  const trimmed = raw.trim().replace(/\s+as\s+const\s*$/, '');
  if (!trimmed) return undefined;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('`') && trimmed.endsWith('`') && !trimmed.includes('${'))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const jsonish = toJsonString(trimmed);
      return JSON.parse(jsonish);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Convert a simple JS object/array literal to valid JSON (single quotes, unquoted keys, trailing commas). */
function toJsonString(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let str = '';
      i += 1;
      while (i < input.length) {
        const c = input[i];
        if (c === '\\' && i + 1 < input.length) {
          const esc = input[i + 1];
          if (esc === "'") str += "'";
          else str += `\\${esc}`;
          i += 2;
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        if (c === '"') str += '\\"';
        else str += c;
        i += 1;
      }
      out += `"${str}"`;
      continue;
    }
    // Unquoted object key after `{` or `,`
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      while (i < input.length && /[A-Za-z0-9_$]/.test(input[i])) i += 1;
      const ident = input.slice(start, i);
      let j = i;
      while (j < input.length && /\s/.test(input[j])) j += 1;
      if (input[j] === ':') {
        out += `"${ident}"`;
      } else {
        out += ident;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  // Remove trailing commas before `]` or `}`
  return out.replace(/,\s*([}\]])/g, '$1');
}

interface EnvConstants {
  arrays: Map<string, unknown[]>;
  strings: Map<string, string>;
  formatters: Map<string, string>;
}

/** Extract top-level `const NAME = [...]` and simple string/formatter declarations for static resolution. */
function extractConstants(source: string): EnvConstants {
  const arrays = new Map<string, unknown[]>();
  const strings = new Map<string, string>();
  const formatters = new Map<string, string>();

  const declRe = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:[^=]+)?\s*=\s*/g;
  let match: RegExpExecArray | null;
  while ((match = declRe.exec(source)) !== null) {
    const name = match[1];
    let pos = match.index + match[0].length;
    while (pos < source.length && /\s/.test(source[pos])) pos += 1;
    const ch = source[pos];
    if (ch === '[') {
      const end = readBalanced(source, pos, '[', ']');
      const parsed = parseJsLiteral(source.slice(pos, end));
      if (Array.isArray(parsed)) arrays.set(name, parsed);
    } else if (ch === '"' || ch === "'" || ch === '`') {
      const end = readBalanced(source, pos, ch, ch);
      const parsed = parseJsLiteral(source.slice(pos, end));
      if (typeof parsed === 'string') strings.set(name, parsed);
    } else {
      // Check arrow function formatter: `const fmt = (v) => `$${v}M``
      const snippet = source.slice(pos, pos + 200);
      const formatted = extractFormatterPattern(snippet);
      if (formatted) formatters.set(name, formatted);
    }
  }
  return { arrays, strings, formatters };
}

/** Extract a compact formatter template (like `${value}M` or `{value}万`) from an arrow/function expression. */
function extractFormatterPattern(expr: string): string | undefined {
  // Template literal: `${v}万` or `$${v}M` or `¥${v}亿`
  const templateMatch = expr.match(/`([^`]*)`/);
  if (templateMatch) {
    const body = templateMatch[1].replace(/\$\{[^}]+\}/g, '{value}');
    if (body.trim()) return body;
  }
  // String concatenation: '$' + v + 'M' or v + '万' or v + 'ms'
  const prefixConcat = expr.match(
    /(['"])([^'"]+)\1\s*\+\s*[A-Za-z0-9_$.()]+(?:\s*\+\s*(['"])([^'"]+)\3)?/,
  );
  if (prefixConcat) {
    return `${prefixConcat[2]}{value}${prefixConcat[4] ?? ''}`;
  }
  const suffixConcat = expr.match(/[A-Za-z0-9_$.()]+\s*\+\s*(['"])([^'"]+)\1/);
  if (suffixConcat) {
    return `{value}${suffixConcat[2]}`;
  }
  return undefined;
}

interface JsxProp {
  raw: string;
  value: unknown;
  isExpr: boolean;
}

interface JsxNode {
  tag: string;
  props: Record<string, JsxProp>;
  children: JsxNode[];
}

/** Parse JSX props between tag name and `>` / `/>`. */
function parseProps(attrSource: string): Record<string, JsxProp> {
  const props: Record<string, JsxProp> = {};
  let i = 0;
  const len = attrSource.length;
  while (i < len) {
    while (i < len && /\s/.test(attrSource[i])) i += 1;
    if (i >= len) break;
    // Skip spread props `{...rest}`
    if (attrSource[i] === '{') {
      i = readBalanced(attrSource, i, '{', '}');
      continue;
    }
    const nameStart = i;
    while (i < len && /[A-Za-z0-9_:-]/.test(attrSource[i])) i += 1;
    const name = attrSource.slice(nameStart, i);
    if (!name) {
      i += 1;
      continue;
    }
    while (i < len && /\s/.test(attrSource[i])) i += 1;
    if (attrSource[i] !== '=') {
      props[name] = { raw: 'true', value: true, isExpr: true };
      continue;
    }
    i += 1; // skip '='
    while (i < len && /\s/.test(attrSource[i])) i += 1;
    const ch = attrSource[i];
    if (ch === '"' || ch === "'") {
      const start = i;
      i += 1;
      while (i < len) {
        if (attrSource[i] === '\\') {
          i += 2;
          continue;
        }
        if (attrSource[i] === ch) {
          i += 1;
          break;
        }
        i += 1;
      }
      const raw = attrSource.slice(start, i);
      props[name] = { raw, value: raw.slice(1, -1), isExpr: false };
    } else if (ch === '{') {
      const end = readBalanced(attrSource, i, '{', '}');
      const inner = attrSource.slice(i + 1, end - 1).trim();
      props[name] = { raw: inner, value: parseJsLiteral(inner), isExpr: true };
      i = end;
    } else {
      const start = i;
      while (i < len && !/\s/.test(attrSource[i])) i += 1;
      const raw = attrSource.slice(start, i);
      props[name] = { raw, value: parseJsLiteral(raw) ?? raw, isExpr: false };
    }
  }
  return props;
}

/** Lightweight brace- and quote-aware JSX tree scanner (zero external dependencies). */
function parseJsxTree(source: string): JsxNode[] {
  const roots: JsxNode[] = [];
  const stack: JsxNode[] = [];
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < len) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch !== '<') {
      i += 1;
      continue;
    }
    // Closing tag `</Tag>`
    if (source[i + 1] === '/') {
      const closeMatch = source.slice(i).match(/^<\/([A-Za-z][A-Za-z0-9_.-]*)\s*>/);
      if (closeMatch) {
        const tag = closeMatch[1];
        for (let k = stack.length - 1; k >= 0; k -= 1) {
          if (stack[k].tag === tag) {
            stack.length = k;
            break;
          }
        }
        i += closeMatch[0].length;
        continue;
      }
      i += 1;
      continue;
    }
    // Opening tag `<Tag ...>` (skip TypeScript generics like `<string>` unless known JSX/HTML tag)
    const openMatch = source.slice(i).match(/^<([A-Za-z][A-Za-z0-9_.-]*)(?=[\s/>])/);
    if (!openMatch) {
      i += 1;
      continue;
    }
    const tag = openMatch[1];
    let pos = i + openMatch[0].length;
    let selfClosing = false;
    let validTag = false;
    const attrStart = pos;
    let attrEnd = pos;

    while (pos < len) {
      const c = source[pos];
      if (c === '"' || c === "'") {
        pos += 1;
        while (pos < len) {
          if (source[pos] === '\\') {
            pos += 2;
            continue;
          }
          if (source[pos] === c) {
            pos += 1;
            break;
          }
          pos += 1;
        }
        continue;
      }
      if (c === '{') {
        pos = readBalanced(source, pos, '{', '}');
        continue;
      }
      if (c === '/' && source[pos + 1] === '>') {
        attrEnd = pos;
        selfClosing = true;
        validTag = true;
        pos += 2;
        break;
      }
      if (c === '>') {
        attrEnd = pos;
        validTag = true;
        pos += 1;
        break;
      }
      // Bail if we hit `<` or `;` inside a non-JSX generic
      if (c === '<' || c === ';') break;
      pos += 1;
    }

    if (!validTag) {
      i += 1;
      continue;
    }

    const node: JsxNode = {
      tag,
      props: parseProps(source.slice(attrStart, attrEnd)),
      children: [],
    };
    if (stack.length > 0) stack[stack.length - 1].children.push(node);
    else roots.push(node);
    if (!selfClosing) stack.push(node);
    i = pos;
  }

  return roots;
}

function extractBgFromNode(node: JsxNode): string | undefined {
  const styleVal = node.props.style?.value;
  if (isRecord(styleVal)) {
    const bg = styleVal.backgroundColor ?? styleVal.background;
    if (typeof bg === 'string' && bg.trim()) return bg.trim();
  }
  const styleRaw = node.props.style?.raw;
  if (styleRaw) {
    const bgMatch = styleRaw.match(/background(?:Color)?\s*:\s*['"]([^'"]+)['"]/);
    if (bgMatch) return bgMatch[1].trim();
  }
  const className = node.props.className?.value;
  if (typeof className === 'string') {
    const arbitrary = className.match(/\bbg-\[(#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\))\]/);
    if (arbitrary) return arbitrary[1];
    for (const token of className.split(/\s+/)) {
      if (token in TAILWIND_BG_MAP) return TAILWIND_BG_MAP[token];
    }
  }
  return undefined;
}

function nodeHasGlow(node: JsxNode): boolean {
  if (node.tag === 'feGaussianBlur') {
    const std = Number(node.props.stdDeviation?.value ?? node.props.stdDeviation?.raw);
    return Number.isNaN(std) || std >= 3;
  }
  const filter = node.props.filter?.value;
  if (typeof filter === 'string' && /url\(#|drop-shadow|blur/i.test(filter)) return true;
  const styleRaw = node.props.style?.raw ?? '';
  if (/drop-shadow\s*\([^)]*(?:[1-9]\d|8|9)px/i.test(styleRaw)) return true;
  if (/boxShadow\s*:\s*['"][^'"]*(?:[1-9]\d)px/i.test(styleRaw)) return true;
  return false;
}

function resolveColorExpr(
  prop: JsxProp | undefined,
  env: EnvConstants,
): { color?: string; gradientRef?: string; colorArrayRef?: string } {
  if (!prop) return {};
  if (typeof prop.value === 'string') {
    const trimmed = prop.value.trim();
    const gradMatch = trimmed.match(/^url\(#([^)]+)\)$/);
    if (gradMatch) return { gradientRef: gradMatch[1] };
    return { color: trimmed };
  }
  if (prop.isExpr) {
    const raw = prop.raw.trim();
    if (env.strings.has(raw)) return { color: env.strings.get(raw) };
    const staticIdxMatch = raw.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*\[\s*(\d+)\s*\]$/);
    if (staticIdxMatch && env.arrays.has(staticIdxMatch[1])) {
      const entry = env.arrays.get(staticIdxMatch[1])?.[Number(staticIdxMatch[2])];
      if (typeof entry === 'string') return { color: entry };
    }
    const idxMatch = raw.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*\[/);
    if (idxMatch && env.arrays.has(idxMatch[1])) {
      return { colorArrayRef: idxMatch[1] };
    }
    const gradMatch = raw.match(/url\(#([^)'"`]+)\)/);
    if (gradMatch) return { gradientRef: gradMatch[1] };
  }
  return {};
}

function resolveArrayProp(prop: JsxProp | undefined, env: EnvConstants): unknown[] | undefined {
  if (!prop) return undefined;
  if (Array.isArray(prop.value)) return prop.value;
  if (prop.isExpr && env.arrays.has(prop.raw.trim())) {
    return env.arrays.get(prop.raw.trim());
  }
  return undefined;
}

function collectGradients(nodes: JsxNode[], target: Map<string, RechartsGradientConfig>): void {
  for (const node of nodes) {
    if (node.tag === 'linearGradient' || node.tag === 'radialGradient') {
      const id =
        typeof node.props.id?.value === 'string' ? node.props.id.value : `grad_${target.size}`;
      const stops: string[] = [];
      for (const child of node.children) {
        if (child.tag === 'stop') {
          const stopColor = child.props.stopColor?.value ?? child.props['stop-color']?.value;
          if (typeof stopColor === 'string' && stopColor.trim()) stops.push(stopColor.trim());
        }
      }
      target.set(id, {
        id,
        type: node.tag === 'radialGradient' ? 'radial' : 'linear',
        stops: stops.length ? stops : undefined,
      });
    }
    collectGradients(node.children, target);
  }
}

function parseAxisNode(node: JsxNode, env: EnvConstants): RechartsAxisConfig {
  const idProp = node.props.yAxisId?.value ?? node.props.xAxisId?.value;
  const typeProp = node.props.type?.value;
  const dataKey =
    typeof node.props.dataKey?.value === 'string' ? node.props.dataKey.value : undefined;
  const unit = typeof node.props.unit?.value === 'string' ? node.props.unit.value : undefined;

  let label: string | { value?: string } | undefined;
  if (typeof node.props.label?.value === 'string') {
    label = node.props.label.value;
  } else if (
    isRecord(node.props.label?.value) &&
    typeof node.props.label.value.value === 'string'
  ) {
    label = { value: node.props.label.value.value };
  } else if (node.props.label?.raw) {
    const valMatch = node.props.label.raw.match(/value\s*:\s*['"]([^'"]+)['"]/);
    if (valMatch) label = { value: valMatch[1] };
  }
  // Also check `<Label value="..." />` child inside `<YAxis>` / `<XAxis>`
  if (!label) {
    const labelChild = node.children.find((child) => child.tag === 'Label');
    const childVal = labelChild?.props.value?.value;
    if (typeof childVal === 'string' && childVal.trim()) label = childVal.trim();
  }

  let tickFormatter: string | undefined;
  if (node.props.tickFormatter) {
    const raw = node.props.tickFormatter.raw.trim();
    if (typeof node.props.tickFormatter.value === 'string') {
      tickFormatter = node.props.tickFormatter.value;
    } else if (env.formatters.has(raw)) {
      tickFormatter = env.formatters.get(raw);
    } else {
      tickFormatter = extractFormatterPattern(raw) ?? (raw ? '{value}' : undefined);
    }
  }

  let domain: [number | string, number | string] | undefined;
  if (Array.isArray(node.props.domain?.value) && node.props.domain.value.length >= 2) {
    const [min, max] = node.props.domain.value;
    if (
      (typeof min === 'number' || typeof min === 'string') &&
      (typeof max === 'number' || typeof max === 'string')
    ) {
      domain = [min, max];
    }
  }

  return {
    ...(typeof idProp === 'string' || typeof idProp === 'number' ? { id: idProp } : {}),
    ...(typeProp === 'number' || typeProp === 'category' ? { type: typeProp } : {}),
    ...(dataKey ? { dataKey } : {}),
    ...(label ? { label } : {}),
    ...(unit ? { unit } : {}),
    ...(tickFormatter ? { tickFormatter } : {}),
    ...(domain ? { domain } : {}),
  };
}

function parseSeriesNode(
  node: JsxNode,
  env: EnvConstants,
  globalGradients: Map<string, RechartsGradientConfig>,
  localGradients: RechartsGradientConfig[],
): RechartsSeriesConfig {
  const type = SERIES_TAG_MAP[node.tag];
  const dataKey =
    typeof node.props.dataKey?.value === 'string' ? node.props.dataKey.value : undefined;
  const name = typeof node.props.name?.value === 'string' ? node.props.name.value : dataKey;

  const strokeResolved = resolveColorExpr(node.props.stroke, env);
  const fillResolved = resolveColorExpr(node.props.fill, env);

  let stroke = strokeResolved.color;
  let fill = fillResolved.color;
  if (fillResolved.gradientRef) {
    fill = `url(#${fillResolved.gradientRef})`;
    if (!localGradients.some((g) => g.id === fillResolved.gradientRef)) {
      const known = globalGradients.get(fillResolved.gradientRef);
      localGradients.push(
        known ?? {
          id: fillResolved.gradientRef,
          type: /radial/i.test(fillResolved.gradientRef) ? 'radial' : 'linear',
        },
      );
    }
  }
  if (strokeResolved.gradientRef) {
    stroke = `url(#${strokeResolved.gradientRef})`;
    if (!localGradients.some((g) => g.id === strokeResolved.gradientRef)) {
      const known = globalGradients.get(strokeResolved.gradientRef);
      localGradients.push(
        known ?? {
          id: strokeResolved.gradientRef,
          type: /radial/i.test(strokeResolved.gradientRef) ? 'radial' : 'linear',
        },
      );
    }
  }

  const strokeWidth =
    typeof node.props.strokeWidth?.value === 'number' ? node.props.strokeWidth.value : undefined;
  const strokeDasharray =
    typeof node.props.strokeDasharray?.value === 'string'
      ? node.props.strokeDasharray.value
      : undefined;
  const curveType = typeof node.props.type?.value === 'string' ? node.props.type.value : undefined;

  let dot: boolean | { r?: number } | undefined;
  if (node.props.dot) {
    if (typeof node.props.dot.value === 'boolean') dot = node.props.dot.value;
    else if (isRecord(node.props.dot.value)) {
      const r = node.props.dot.value.r ?? node.props.dot.value.radius;
      dot = typeof r === 'number' ? { r } : {};
    } else if (node.props.dot.raw) {
      const rMatch = node.props.dot.raw.match(/\br\s*:\s*(\d+(?:\.\d+)?)/);
      dot = rMatch ? { r: Number(rMatch[1]) } : true;
    }
  }

  const hasLabelList = node.children.some((child) => child.tag === 'LabelList');
  let label: boolean | string | Record<string, unknown> | undefined;
  if (node.props.label) {
    if (node.props.label.value === false) label = false;
    else if (typeof node.props.label.value === 'string') label = node.props.label.value;
    else if (isRecord(node.props.label.value)) label = node.props.label.value;
    else label = true;
  } else if (hasLabelList) {
    label = true;
  }

  const barSize =
    typeof node.props.barSize?.value === 'number' ? node.props.barSize.value : undefined;
  const maxBarSize =
    typeof node.props.maxBarSize?.value === 'number' ? node.props.maxBarSize.value : undefined;
  const innerRadius =
    typeof node.props.innerRadius?.value === 'number' ||
    typeof node.props.innerRadius?.value === 'string'
      ? node.props.innerRadius.value
      : undefined;
  const outerRadius =
    typeof node.props.outerRadius?.value === 'number' ||
    typeof node.props.outerRadius?.value === 'string'
      ? node.props.outerRadius.value
      : undefined;
  const fillOpacity =
    typeof node.props.fillOpacity?.value === 'number' ? node.props.fillOpacity.value : undefined;

  const isAnimationActive =
    typeof node.props.isAnimationActive?.value === 'boolean'
      ? node.props.isAnimationActive.value
      : undefined;
  const animationDuration =
    typeof node.props.animationDuration?.value === 'number'
      ? node.props.animationDuration.value
      : undefined;

  const yAxisId =
    typeof node.props.yAxisId?.value === 'string' || typeof node.props.yAxisId?.value === 'number'
      ? node.props.yAxisId.value
      : undefined;
  const xAxisId =
    typeof node.props.xAxisId?.value === 'string' || typeof node.props.xAxisId?.value === 'number'
      ? node.props.xAxisId.value
      : undefined;

  const seriesData = resolveArrayProp(node.props.data, env);

  // Extract `<Cell fill="..." />` children (including `{data.map((_, i) => <Cell fill={COLORS[i % COLORS.length]} />)}`)
  const cellNodes = node.children.filter((child) => child.tag === 'Cell');
  const cells: RechartsCellConfig[] = [];
  for (const cellNode of cellNodes) {
    const cellFill = resolveColorExpr(cellNode.props.fill, env);
    if (cellFill.colorArrayRef) {
      const palette = (env.arrays.get(cellFill.colorArrayRef) ?? []).filter(
        (entry): entry is string => typeof entry === 'string',
      );
      const targetLen = seriesData?.length ? seriesData.length : palette.length;
      for (let idx = 0; idx < targetLen; idx += 1) {
        cells.push({ fill: palette[idx % Math.max(1, palette.length)] });
      }
    } else if (cellFill.gradientRef) {
      cells.push({ fill: `url(#${cellFill.gradientRef})` });
      if (!localGradients.some((g) => g.id === cellFill.gradientRef)) {
        const known = globalGradients.get(cellFill.gradientRef);
        localGradients.push(
          known ?? {
            id: cellFill.gradientRef,
            type: /radial/i.test(cellFill.gradientRef) ? 'radial' : 'linear',
          },
        );
      }
    } else if (cellFill.color) {
      cells.push({ fill: cellFill.color });
    } else {
      cells.push({});
    }
  }

  return {
    type,
    ...(dataKey ? { dataKey } : {}),
    ...(name ? { name } : {}),
    ...(stroke ? { stroke } : {}),
    ...(fill ? { fill } : {}),
    ...(strokeWidth !== undefined ? { strokeWidth } : {}),
    ...(strokeDasharray ? { strokeDasharray } : {}),
    ...(curveType ? { curveType } : {}),
    ...(dot !== undefined ? { dot } : {}),
    ...(label !== undefined ? { label } : {}),
    ...(yAxisId !== undefined ? { yAxisId } : {}),
    ...(xAxisId !== undefined ? { xAxisId } : {}),
    ...(barSize !== undefined ? { barSize } : {}),
    ...(maxBarSize !== undefined ? { maxBarSize } : {}),
    ...(innerRadius !== undefined ? { innerRadius } : {}),
    ...(outerRadius !== undefined ? { outerRadius } : {}),
    ...(fillOpacity !== undefined ? { fillOpacity } : {}),
    ...(isAnimationActive !== undefined ? { isAnimationActive } : {}),
    ...(animationDuration !== undefined ? { animationDuration } : {}),
    ...(seriesData ? { data: seriesData as (number | Record<string, unknown>)[] } : {}),
    ...(cells.length ? { cells } : {}),
  };
}

function parseChartNode(
  node: JsxNode,
  inheritedBg: string | undefined,
  env: EnvConstants,
  globalGradients: Map<string, RechartsGradientConfig>,
): RechartsChartConfig {
  const chartType = CHART_TAG_MAP[node.tag];
  const layout =
    node.props.layout?.value === 'vertical' || node.props.layout?.value === 'horizontal'
      ? node.props.layout.value
      : undefined;
  const backgroundColor = extractBgFromNode(node) ?? inheritedBg;
  const rawData = resolveArrayProp(node.props.data, env);
  const data = rawData?.every(isRecord) ? (rawData as Record<string, unknown>[]) : undefined;
  const barSize =
    typeof node.props.barSize?.value === 'number' ? node.props.barSize.value : undefined;
  const maxBarSize =
    typeof node.props.maxBarSize?.value === 'number' ? node.props.maxBarSize.value : undefined;

  const xAxes: RechartsAxisConfig[] = [];
  const yAxes: RechartsAxisConfig[] = [];
  const seriesList: RechartsSeriesConfig[] = [];
  const localGradients: RechartsGradientConfig[] = [];
  const references: RechartsReferenceConfig[] = [];
  let legend = false;
  let glow = nodeHasGlow(node);

  const visitChildren = (children: JsxNode[]) => {
    for (const child of children) {
      if (nodeHasGlow(child)) glow = true;
      if (child.tag === 'XAxis') {
        xAxes.push(parseAxisNode(child, env));
      } else if (child.tag === 'YAxis') {
        yAxes.push(parseAxisNode(child, env));
      } else if (child.tag === 'Legend') {
        const contentRaw = child.props.content?.raw ?? '';
        if (!/=>\s*null\b/.test(contentRaw)) legend = true;
      } else if (child.tag in SERIES_TAG_MAP) {
        seriesList.push(parseSeriesNode(child, env, globalGradients, localGradients));
      } else if (child.tag === 'linearGradient' || child.tag === 'radialGradient') {
        const id =
          typeof child.props.id?.value === 'string'
            ? child.props.id.value
            : `grad_${localGradients.length}`;
        if (!localGradients.some((g) => g.id === id)) {
          const stops = child.children
            .filter((c) => c.tag === 'stop')
            .map((c) => c.props.stopColor?.value ?? c.props['stop-color']?.value)
            .filter((c): c is string => typeof c === 'string');
          localGradients.push({
            id,
            type: child.tag === 'radialGradient' ? 'radial' : 'linear',
            ...(stops.length ? { stops } : {}),
          });
        }
      } else if (
        child.tag === 'ReferenceLine' ||
        child.tag === 'ReferenceArea' ||
        child.tag === 'ReferenceDot'
      ) {
        const refType =
          child.tag === 'ReferenceLine' ? 'line' : child.tag === 'ReferenceArea' ? 'area' : 'dot';
        let refLabel: string | undefined;
        if (typeof child.props.label?.value === 'string') refLabel = child.props.label.value;
        else if (
          isRecord(child.props.label?.value) &&
          typeof child.props.label.value.value === 'string'
        )
          refLabel = child.props.label.value.value;
        const val = child.props.y?.value ?? child.props.x?.value;
        references.push({
          type: refType,
          label: refLabel ?? 'Reference',
          ...(typeof val === 'number' || typeof val === 'string' ? { value: val } : {}),
        });
      } else {
        visitChildren(child.children);
      }
    }
  };

  visitChildren(node.children);

  return {
    chartType,
    ...(typeof node.props.id?.value === 'string' ? { id: node.props.id.value } : {}),
    ...(layout ? { layout } : {}),
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(data ? { data } : {}),
    ...(barSize !== undefined ? { barSize } : {}),
    ...(maxBarSize !== undefined ? { maxBarSize } : {}),
    legend,
    ...(xAxes.length ? { xAxis: xAxes.length === 1 ? xAxes[0] : xAxes } : {}),
    ...(yAxes.length ? { yAxis: yAxes.length === 1 ? yAxes[0] : yAxes } : {}),
    series: seriesList,
    ...(localGradients.length ? { gradients: localGradients } : {}),
    ...(references.length ? { references } : {}),
    ...(glow ? { glow: true } : {}),
  };
}

/** Extract all Recharts charts from a JSX/TSX snippet string. */
function parseRechartsJsx(source: string): {
  charts: RechartsChartConfig[];
  pageBackground?: string;
} {
  const cleaned = stripComments(source);
  const env = extractConstants(cleaned);
  const tree = parseJsxTree(cleaned);
  const globalGradients = new Map<string, RechartsGradientConfig>();
  collectGradients(tree, globalGradients);

  const charts: RechartsChartConfig[] = [];
  let pageBackground: string | undefined;

  const walkNodes = (nodes: JsxNode[], inheritedBg: string | undefined) => {
    for (const node of nodes) {
      const ownBg = extractBgFromNode(node);
      const effectiveBg = ownBg ?? inheritedBg;
      if (!pageBackground && ownBg && !(node.tag in CHART_TAG_MAP)) {
        pageBackground = ownBg;
      }
      if (node.tag in CHART_TAG_MAP) {
        charts.push(parseChartNode(node, effectiveBg, env, globalGradients));
      } else {
        walkNodes(node.children, effectiveBg);
      }
    }
  };

  walkNodes(tree, undefined);
  return { charts, pageBackground };
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function isGradientRef(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const match = color.trim().match(/^url\(#([^)]+)\)$/);
  return match ? match[1] : undefined;
}

function makeGradientObject(
  refId: string,
  gradients: RechartsGradientConfig[],
): Record<string, unknown> {
  const found = gradients.find((g) => g.id === refId);
  const type = found?.type ?? (/radial/i.test(refId) ? 'radial' : 'linear');
  const stops = found?.stops?.length
    ? found.stops.map((color, index, list) => ({
        offset: list.length === 1 ? 0 : index / (list.length - 1),
        color,
      }))
    : [
        { offset: 0, color: '#38BDF8' },
        { offset: 1, color: '#FFFFFF' },
      ];
  return { type, colorStops: stops };
}

function unitFormatter(unit: string): string {
  const trimmed = unit.trim();
  if (PREFIX_CURRENCIES.has(trimmed)) return `${trimmed}{value}`;
  return `{value}${trimmed}`;
}

function normalizeAxis(
  axis: RechartsAxisConfig,
  defaultType: 'category' | 'value',
  chartData?: Record<string, unknown>[],
): Option {
  const type =
    axis.type === 'number' ? 'value' : axis.type === 'category' ? 'category' : defaultType;
  const out: Option = { type };

  if (type === 'category') {
    if (chartData?.length && axis.dataKey) {
      out.data = chartData.map((row) => row[axis.dataKey!]);
    } else {
      out.data = ['A', 'B', 'C'];
    }
  }

  const labelText =
    typeof axis.label === 'string'
      ? axis.label
      : isRecord(axis.label) && typeof axis.label.value === 'string'
        ? axis.label.value
        : undefined;
  if (labelText) out.name = labelText;
  if (axis.unit) out.unit = axis.unit;

  const formatter = axis.tickFormatter ?? (axis.unit ? unitFormatter(axis.unit) : undefined);
  if (formatter) {
    out.axisLabel = { formatter };
  }

  if (type === 'value') {
    if (axis.domain) {
      const [min] = axis.domain;
      if (typeof min === 'number') {
        out.min = min;
        out.scale = false;
      } else if (min === 'dataMin' || min === 'auto') {
        out.scale = true;
      }
    } else {
      out.min = 0;
      out.scale = false;
    }
  }

  return out;
}

/** Normalize a single RechartsChartConfig into a dashtaste ECharts-compatible Option. */
function normalizeChartConfig(config: RechartsChartConfig): Option {
  const kind = normalizeChartKind(config.chartType);
  if (!kind) throw new Error(`Unsupported Recharts chartType: ${String(config.chartType)}`);

  const isVertical = config.layout === 'vertical';
  const gradients = config.gradients ?? [];
  const rawSeries = config.series ?? [];
  const rawXAxes = asArray(config.xAxis);
  const rawYAxes = asArray(config.yAxis);

  const isCartesian = kind !== 'pie' && kind !== 'funnel';
  const defaultXType: 'category' | 'value' = isVertical ? 'value' : 'category';
  const defaultYType: 'category' | 'value' = isVertical ? 'category' : 'value';

  const xAxes: Option[] = isCartesian
    ? rawXAxes.length
      ? rawXAxes.map((axis) => normalizeAxis(axis, defaultXType, config.data))
      : [normalizeAxis({}, defaultXType, config.data)]
    : [];
  const yAxes: Option[] = isCartesian
    ? rawYAxes.length
      ? rawYAxes.map((axis) => normalizeAxis(axis, defaultYType, config.data))
      : [normalizeAxis({}, defaultYType, config.data)]
    : [];

  const yAxisIdToIndex = new Map<string | number, number>();
  rawYAxes.forEach((axis, idx) => {
    if (axis.id !== undefined) yAxisIdToIndex.set(axis.id, idx);
  });
  const xAxisIdToIndex = new Map<string | number, number>();
  rawXAxes.forEach((axis, idx) => {
    if (axis.id !== undefined) xAxisIdToIndex.set(axis.id, idx);
  });

  const collectedPalette: string[] = [...(config.colors ?? [])];
  const pushColor = (color: string | undefined) => {
    if (color && !isGradientRef(color) && !collectedPalette.includes(color)) {
      collectedPalette.push(color);
    }
  };

  let animation = config.animation === true;

  const normalizedSeries: Option[] = rawSeries.map((item) => {
    if (
      item.isAnimationActive === true ||
      (item.isAnimationActive !== false &&
        typeof item.animationDuration === 'number' &&
        item.animationDuration > 0)
    ) {
      animation = true;
    }

    const extractDataValues = (): unknown[] => {
      const source = item.data ?? config.data;
      if (source && source.length > 0) {
        return source.map((entry, idx) => {
          const cell = item.cells?.[idx];
          const val =
            typeof entry === 'number'
              ? entry
              : item.dataKey && isRecord(entry) && typeof entry[item.dataKey] === 'number'
                ? entry[item.dataKey]
                : isRecord(entry) && typeof entry.value === 'number'
                  ? entry.value
                  : idx + 1;
          if (cell?.fill) {
            const gradId = isGradientRef(cell.fill);
            if (gradId) {
              return { value: val, itemStyle: { color: makeGradientObject(gradId, gradients) } };
            }
            pushColor(cell.fill);
            return { value: val, itemStyle: { color: cell.fill } };
          }
          return val;
        });
      }
      if (item.cells && item.cells.length > 0) {
        return item.cells.map((cell, idx) => {
          const val = cell.value ?? (idx + 1) * 10;
          if (cell.fill) {
            const gradId = isGradientRef(cell.fill);
            if (gradId) {
              return { value: val, itemStyle: { color: makeGradientObject(gradId, gradients) } };
            }
            pushColor(cell.fill);
            return { value: val, itemStyle: { color: cell.fill } };
          }
          return val;
        });
      }
      return [10, 20, 30];
    };

    const data = extractDataValues();
    const yAxisIndex =
      item.yAxisId !== undefined ? (yAxisIdToIndex.get(item.yAxisId) ?? 0) : undefined;
    const xAxisIndex =
      item.xAxisId !== undefined ? (xAxisIdToIndex.get(item.xAxisId) ?? 0) : undefined;

    if (item.type === 'line' || item.type === 'area') {
      const smooth =
        typeof item.curveType === 'string' && SMOOTH_CURVE_TYPES.has(item.curveType.toLowerCase());
      const strokeGrad = isGradientRef(item.stroke);
      const fillGrad = isGradientRef(item.fill);
      const primaryColor = !strokeGrad ? item.stroke : !fillGrad ? item.fill : undefined;
      pushColor(primaryColor);

      // Recharts <Line> shows dots by default; <Area> hides dots by default.
      const defaultDot = item.type === 'line';
      let showSymbol = defaultDot;
      let symbol: string | undefined;
      let symbolSize: number | undefined;
      if (item.dot === false) {
        showSymbol = false;
      } else if (item.dot === true) {
        showSymbol = true;
      } else if (isRecord(item.dot)) {
        showSymbol = true;
        symbol = 'circle';
        const r = item.dot.r ?? item.dot.radius;
        if (typeof r === 'number') symbolSize = r * 2;
      }

      const lineStyle: Option['lineStyle'] = {
        ...(strokeGrad
          ? { color: makeGradientObject(strokeGrad, gradients) as Option }
          : primaryColor
            ? { color: primaryColor }
            : {}),
        ...(item.strokeWidth !== undefined ? { width: item.strokeWidth } : {}),
        ...(item.strokeDasharray ? { type: 'dashed' } : {}),
      };

      const out: Option = {
        type: 'line',
        ...(item.name ? { name: item.name } : {}),
        data,
        smooth,
        showSymbol,
        ...(symbol ? { symbol } : {}),
        ...(symbolSize !== undefined ? { symbolSize } : {}),
        ...(Object.keys(lineStyle).length ? { lineStyle } : {}),
        ...(primaryColor ? { itemStyle: { color: primaryColor } } : {}),
        ...(item.label ? { endLabel: { show: true } } : {}),
        ...(yAxisIndex !== undefined ? { yAxisIndex } : {}),
        ...(xAxisIndex !== undefined ? { xAxisIndex } : {}),
      };

      if (item.type === 'area') {
        if (fillGrad) {
          out.areaStyle = { color: makeGradientObject(fillGrad, gradients) };
        } else if (item.fill) {
          out.areaStyle = {
            color: item.fill,
            ...(item.fillOpacity !== undefined ? { opacity: item.fillOpacity } : {}),
          };
        }
      }

      return out;
    }

    if (item.type === 'bar') {
      const fillGrad = isGradientRef(item.fill);
      const color = !fillGrad ? (item.fill ?? item.stroke) : undefined;
      pushColor(color);
      const barWidth = item.barSize ?? config.barSize;
      const barMaxWidth = item.maxBarSize ?? config.maxBarSize ?? barWidth;

      return {
        type: 'bar',
        ...(item.name ? { name: item.name } : {}),
        data,
        ...(barWidth !== undefined ? { barWidth } : {}),
        ...(barMaxWidth !== undefined ? { barMaxWidth } : {}),
        ...(fillGrad
          ? { itemStyle: { color: makeGradientObject(fillGrad, gradients) as Option } }
          : color
            ? { itemStyle: { color } }
            : {}),
        ...(yAxisIndex !== undefined ? { yAxisIndex } : {}),
        ...(xAxisIndex !== undefined ? { xAxisIndex } : {}),
      };
    }

    if (item.type === 'pie') {
      const fillGrad = isGradientRef(item.fill);
      const color = !fillGrad ? item.fill : undefined;
      pushColor(color);
      const radius: (string | number)[] | undefined =
        item.innerRadius !== undefined && item.outerRadius !== undefined
          ? [item.innerRadius, item.outerRadius]
          : item.outerRadius !== undefined
            ? [item.outerRadius]
            : undefined;

      return {
        type: 'pie',
        ...(item.name ? { name: item.name } : {}),
        data,
        ...(radius ? { radius } : {}),
        ...(fillGrad
          ? { itemStyle: { color: makeGradientObject(fillGrad, gradients) as Option } }
          : color
            ? { itemStyle: { color } }
            : {}),
      };
    }

    // Funnel
    const numericVals = data
      .map((entry) =>
        typeof entry === 'number' ? entry : isRecord(entry) ? Number(entry.value) : NaN,
      )
      .filter((v) => !Number.isNaN(v));
    const ascending =
      numericVals.length >= 2 &&
      numericVals.every((v, idx) => idx === 0 || v > numericVals[idx - 1]);
    return {
      type: 'funnel',
      ...(item.name ? { name: item.name } : {}),
      sort: ascending ? 'ascending' : 'descending',
      data,
    };
  });

  // Attach ReferenceLine / ReferenceArea / ReferenceDot annotations to series[0] (or graphic if no series)
  const references = config.references ?? [];
  const graphic: Option[] = [];
  if (references.length > 0 && normalizedSeries.length > 0) {
    const target = normalizedSeries[0];
    const refLines = references.filter((r) => r.type === 'line');
    const refAreas = references.filter((r) => r.type === 'area');
    const refDots = references.filter((r) => r.type === 'dot');
    if (refLines.length) {
      target.markLine = {
        data: refLines.map((r) => ({ yAxis: r.value ?? 0, name: r.label ?? 'Reference' })),
      };
    }
    if (refAreas.length) {
      target.markArea = {
        data: refAreas.map((r) => [{ name: r.label ?? 'Zone' }, { name: r.label ?? 'Zone' }]),
      };
    }
    if (refDots.length) {
      target.markPoint = {
        data: refDots.map((r) => ({ name: r.label ?? 'Point', value: r.value ?? 0 })),
      };
    }
  } else if (references.length > 0) {
    for (const ref of references) {
      graphic.push({ type: 'text', style: { text: ref.label ?? 'Reference' } });
    }
  }

  const legendShow =
    typeof config.legend === 'boolean'
      ? config.legend
      : isRecord(config.legend)
        ? config.legend.show !== false
        : false;

  // If gradients were declared in <defs> even without explicit fill ref, preserve them so DT017 fires.
  const hasSeriesGradient = normalizedSeries.some((s) => {
    const areaColor = isRecord(s.areaStyle) ? s.areaStyle.color : undefined;
    const itemColor = s.itemStyle?.color;
    const lineColor = s.lineStyle?.color;
    return [areaColor, itemColor, lineColor].some(
      (c) => isRecord(c) && (c.type === 'linear' || c.type === 'radial'),
    );
  });

  const option: Option = {
    animation,
    ...(config.backgroundColor ? { backgroundColor: config.backgroundColor } : {}),
    ...(collectedPalette.length ? { color: collectedPalette } : {}),
    legend: { show: legendShow },
    ...(xAxes.length ? { xAxis: xAxes.length === 1 ? xAxes[0] : xAxes } : {}),
    ...(yAxes.length ? { yAxis: yAxes.length === 1 ? yAxes[0] : yAxes } : {}),
    series: normalizedSeries,
    ...(graphic.length ? { graphic } : {}),
    ...(gradients.length && !hasSeriesGradient
      ? { _rechartsGradients: gradients.map((g) => makeGradientObject(g.id ?? 'grad', gradients)) }
      : {}),
    ...(config.glow ? { _rechartsGlow: { shadowBlur: 16 } } : {}),
  };

  return option;
}

/**
 * Parse a Recharts JSX/TSX snippet string or structured Recharts JSON config
 * into dashtaste's normalized PageFacts representation so all existing rules run unchanged.
 */
export function extractFromRecharts(input: RechartsInput): PageFacts {
  if (typeof input === 'string') {
    const { charts, pageBackground } = parseRechartsJsx(input);
    return {
      charts: charts.map((chart, index) => ({
        id: chart.id ?? `recharts-${index}`,
        option: normalizeChartConfig(chart),
      })),
      ...(pageBackground ? { page: { background: pageBackground } } : {}),
    };
  }

  if (Array.isArray(input)) {
    return {
      charts: input.map((chart, index) => ({
        id: chart.id ?? `recharts-${index}`,
        option: normalizeChartConfig(chart),
      })),
    };
  }

  if (isRecord(input) && 'charts' in input && Array.isArray(input.charts)) {
    const { charts, ...rest } = input as RechartsPageConfig;
    return {
      ...rest,
      charts: charts.map((chart, index) => ({
        id: chart.id ?? `recharts-${index}`,
        option: normalizeChartConfig(chart),
      })),
    };
  }

  if (isRecord(input) && 'chartType' in input) {
    const chart = input as RechartsChartConfig;
    return {
      charts: [{ id: chart.id ?? 'recharts-0', option: normalizeChartConfig(chart) }],
    };
  }

  throw new Error(
    'expected a Recharts JSX string, a Recharts chart config object, an array of configs, or a charts envelope',
  );
}

/** Run dashtaste rules against a Recharts JSX snippet or structured Recharts config. */
export function checkRecharts(input: RechartsInput, options: CheckOptions = {}): Finding[] {
  return check(extractFromRecharts(input), options);
}

/** Run a full dashtaste review against a Recharts JSX snippet or structured Recharts config. */
export function reviewRecharts(input: RechartsInput, options: CheckOptions = {}): RechartsReview {
  return {
    ...review(extractFromRecharts(input), options),
    sourceFormat: 'recharts',
  };
}
