import { review } from '../engine.js';
import { fixOption } from '../fix.js';
import { reviewRecharts, type RechartsInput } from '../recharts.js';
import { tasteSpecimen } from '../specimens.js';
import { applyBundle, tasteDocument, writeApply } from '../taste-install.js';
import {
  isTaste,
  resolveTaste,
  tasteCatalog,
  tasteNames,
  tastes,
  type TasteName,
} from '../tastes.js';

const tasteEnum = [...tasteNames];

export const mcpTools = [
  {
    name: 'list_tastes',
    description:
      'List all named dashtaste schools: id, tokens, composition, and the rules sentence. Pick one before building a dashboard.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'taste_tokens',
    description:
      'Tokens, composition caps, and the rules sentence for one named taste. Same payload as `dashtaste tokens --taste`.',
    inputSchema: {
      type: 'object',
      properties: { taste: { type: 'string', enum: tasteEnum } },
      required: ['taste'],
      additionalProperties: false,
    },
  },
  {
    name: 'taste_example',
    description:
      'A minimal ECharts option that scores 100 under one taste. Same payload as `dashtaste example --taste`. Copy it instead of inventing a palette.',
    inputSchema: {
      type: 'object',
      properties: { taste: { type: 'string', enum: tasteEnum } },
      required: ['taste'],
      additionalProperties: false,
    },
  },
  {
    name: 'check_taste',
    description:
      'Check an ECharts option, option array, or page-facts envelope against one taste. Defaults to saas-dense. `--pack global` is saas-dense; `--pack cn` is cn-ecommerce. disable and only use the same rule ids as the CLI. An unknown id is named in the error. The result includes ruleset, ran, chartsReviewed, and findings with name and basis (constraint, heuristic, or taste). Basis does not change severity. Pass domOnly: true to run rendered DOM rules on non-ECharts page-facts envelopes without claiming ECharts charts were checked. An empty chart list can still score 100; that score is not a quality verdict. A rainbow palette is an error in every taste.',
    inputSchema: {
      type: 'object',
      properties: {
        option: {},
        optionJson: { type: 'string' },
        taste: { type: 'string', enum: tasteEnum },
        pack: { type: 'string', enum: ['global', 'cn'] },
        mode: { type: 'string', enum: ['light', 'dark'] },
        disable: { type: 'array', items: { type: 'string' } },
        only: { type: 'array', items: { type: 'string' } },
        domOnly: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'check_recharts',
    description:
      'Parse a Recharts JSX/TSX snippet string (`code`) or structured Recharts JSON config (`config` or `configJson`) into dashtaste chart facts and check it against one named taste. Defaults to saas-dense. Returns the standard review payload plus `sourceFormat: "recharts"`.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        config: {},
        configJson: { type: 'string' },
        taste: { type: 'string', enum: tasteEnum },
        pack: { type: 'string', enum: ['global', 'cn'] },
        mode: { type: 'string', enum: ['light', 'dark'] },
        background: { type: 'string' },
        disable: { type: 'array', items: { type: 'string' } },
        only: { type: 'array', items: { type: 'string' } },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'fix_taste',
    description:
      'Deterministically auto-fix safe mechanical ECharts option violations (palette, smooth lines, dense symbols, bar baseline, gradients, glow, single-series legend, bar width, animation) for one taste without inventing data. Returns { fixed, changes, before, after }.',
    inputSchema: {
      type: 'object',
      properties: {
        option: {},
        optionJson: { type: 'string' },
        taste: { type: 'string', enum: tasteEnum },
        pack: { type: 'string', enum: ['global', 'cn'] },
        mode: { type: 'string', enum: ['light', 'dark'] },
        disable: { type: 'array', items: { type: 'string' } },
        only: { type: 'array', items: { type: 'string' } },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'apply_taste',
    description:
      'Return the tokens.json and example.json bodies for one taste. Pass `out` to also write those files, same as `dashtaste apply --taste`.',
    inputSchema: {
      type: 'object',
      properties: {
        taste: { type: 'string', enum: tasteEnum },
        out: { type: 'string', minLength: 1 },
      },
      required: ['taste'],
      additionalProperties: false,
    },
  },
] as const;

function requireTaste(value: unknown, label = 'taste'): TasteName {
  if (typeof value !== 'string' || !isTaste(value))
    throw new Error(value === undefined ? `missing ${label}` : `Unknown taste: ${String(value)}`);
  return value;
}

function ruleList(value: unknown, label: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || id.length === 0))
    throw new Error(`${label} must be an array of rule IDs`);
  return value;
}

function optionFrom(args: Record<string, unknown>): unknown {
  if (args.option !== undefined) return args.option;
  if (typeof args.optionJson === 'string') return JSON.parse(args.optionJson);
  throw new Error('option or optionJson is required');
}

function rechartsInputFrom(args: Record<string, unknown>): RechartsInput {
  if (typeof args.code === 'string') return args.code;
  if (args.config !== undefined) return args.config as RechartsInput;
  if (typeof args.configJson === 'string') return JSON.parse(args.configJson) as RechartsInput;
  throw new Error('code, config, or configJson is required');
}

function checkArgsFrom(args: Record<string, unknown>) {
  const tasteArg = args.taste === undefined ? undefined : requireTaste(args.taste);
  const rawPack = args.pack === undefined ? undefined : args.pack;
  if (rawPack !== undefined && rawPack !== 'global' && rawPack !== 'cn')
    throw new Error('Unknown pack');
  const pack = rawPack as 'global' | 'cn' | undefined;
  if (args.mode !== undefined && args.mode !== 'light' && args.mode !== 'dark')
    throw new Error('mode must be light or dark');
  const mode = args.mode as 'light' | 'dark' | undefined;
  if (args.domOnly !== undefined && typeof args.domOnly !== 'boolean')
    throw new Error('domOnly must be a boolean');
  if (args.background !== undefined && typeof args.background !== 'string')
    throw new Error('background must be a hex colour');
  const taste = resolveTaste({
    ...(pack ? { pack } : {}),
    ...(tasteArg ? { taste: tasteArg } : {}),
  });
  return {
    ...(pack ? { pack } : {}),
    taste,
    ...(mode ? { mode } : {}),
    ...(typeof args.background === 'string' ? { background: args.background } : {}),
    disable: ruleList(args.disable, 'disable'),
    only: ruleList(args.only, 'only'),
    ...(args.domOnly === true ? { domOnly: true } : {}),
  };
}

/** Run one MCP tool. Throws on unknown tools and invalid arguments. */
export async function callTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  switch (name) {
    case 'list_tastes':
      return tasteCatalog();
    case 'taste_tokens':
      return tasteDocument(tastes[requireTaste(args.taste)]);
    case 'taste_example':
      return tasteSpecimen(requireTaste(args.taste));
    case 'check_taste':
      return review(optionFrom(args), checkArgsFrom(args));
    case 'check_recharts':
      return reviewRecharts(rechartsInputFrom(args), checkArgsFrom(args));
    case 'fix_taste':
      return fixOption(optionFrom(args), checkArgsFrom(args));
    case 'apply_taste': {
      const taste = requireTaste(args.taste);
      if (args.out === undefined) return applyBundle(taste);
      if (typeof args.out !== 'string' || !args.out.trim())
        throw new Error('out must be a directory');
      return writeApply(taste, args.out);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
