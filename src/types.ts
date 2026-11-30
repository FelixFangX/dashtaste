import type { PackName, Mode, DeltaColors, Polarity, PackOverlay, Pack } from './packs/index.js';
import type { TasteName } from './tastes.js';
/** JSON-compatible ECharts options; unknown extension fields are retained. */
export interface ChartStyle {
  type?: string;
  color?: string | Option;
  formatter?: string | ((...args: unknown[]) => unknown);
  width?: number;
  fontSize?: number;
  fontWeight?: number | 'bold' | 'normal';
  show?: boolean;
}

/** Fields inspected by the rules; other ECharts fields remain available as unknown. */
export interface Option {
  [key: string]: unknown;
  series?: Option | Option[];
  xAxis?: Option | Option[];
  yAxis?: Option | Option[];
  legend?: Option | Option[];
  color?: string | string[];
  backgroundColor?: string;
  type?: string;
  data?: unknown[];
  lineStyle?: ChartStyle;
  itemStyle?: ChartStyle;
  textStyle?: ChartStyle;
  axisLabel?: ChartStyle;
  label?: ChartStyle;
  tooltip?: { show?: boolean; formatter?: unknown; valueFormatter?: unknown };
  name?: string;
  unit?: unknown;
  unitMetadata?: unknown;
  meta?: { unit?: unknown };
  radius?: string | number | (string | number)[];
  smooth?: boolean | number;
  showSymbol?: boolean;
  symbol?: string;
  roseType?: string | boolean;
  min?: number | string;
  scale?: boolean;
}
export interface ChartFacts {
  id?: string;
  option: Option;
}
export interface TextFact {
  selector: string;
  text: string;
  color: string;
  background: string;
  fontSize: number;
  fontWeight: number;
  fontVariantNumeric?: string;
  fontFeatureSettings?: string;
}
export interface DeltaFact {
  selector: string;
  text: string;
  color: string;
  direction?: 'up' | 'down' | 'flat';
  polarity?: Polarity;
}
export interface PageFacts {
  charts: ChartFacts[];
  texts?: TextFact[];
  gradients?: {
    selector: string;
    background: string;
  }[];
  shadows?: {
    selector: string;
    boxShadow: string;
    textShadow: string;
  }[];
  kpis?: {
    selector: string;
    text: string;
    color: string;
    background?: string;
    fontSize?: number;
    fontVariantNumeric?: string;
    fontFeatureSettings?: string;
  }[];
  deltas?: DeltaFact[];
  emojis?: {
    selector: string;
    text: string;
  }[];
  helpers?: {
    selector: string;
    text: string;
  }[];
  page?: {
    background?: string;
    deltaColors?: DeltaColors;
  };
}
export interface CheckOptions {
  packOverlay?: PackOverlay;
  resolvedPack?: Pack;
  pack?: PackName;
  taste?: TasteName;
  mode?: Mode;
  background?: string;
  disable?: string[];
  only?: string[];
  domOnly?: boolean;
}
export type Severity = 'error' | 'warn' | 'info';
/**
 * constraint: a measured encoding or contrast failure.
 * heuristic: presentation advice. A hit is not proof the chart is invalid.
 * taste: the selected named school would compose the page differently.
 * Basis does not change severity or the process exit code.
 */
export type RuleBasis = 'constraint' | 'heuristic' | 'taste';
export interface Finding {
  ruleId: string;
  name: string;
  basis: RuleBasis;
  severity: Severity;
  message: string;
  path: string;
  fix: string;
}
export interface Rule {
  id: string;
  name: string;
  basis: RuleBasis;
  rationale: string;
  severity: Severity;
  packs: PackName[];
  description: string;
  fix: string;
  check: (
    facts: PageFacts,
    options: Required<Pick<CheckOptions, 'pack' | 'mode' | 'taste'>> & CheckOptions,
  ) => Finding[];
}
