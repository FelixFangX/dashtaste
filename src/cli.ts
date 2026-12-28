#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { assertKnownRules, review, summarize, type Review } from './engine.js';
import { fixOption, type FixChange } from './fix.js';
import { rules } from './rules/index.js';
import {
  getResolvedPack,
  parsePackOverlay,
  resolvePackOverlay,
  type Mode,
  type PackName,
} from './packs/index.js';
import { extractPage } from './extract.js';
import { extractFromRecharts, isRechartsInput, type RechartsInput } from './recharts.js';
import { tasteSpecimen } from './specimens.js';
import { tasteDocument, writeApply } from './taste-install.js';
import {
  isTaste,
  resolveTaste,
  tasteCatalog,
  tasteNames,
  tastes,
  type TasteName,
} from './tastes.js';
import type { Finding, PageFacts } from './types.js';
import { createRequire } from 'node:module';
const version = createRequire(import.meta.url)('../package.json').version as string;
const tasteList = tasteNames.join('|');
const help: Record<string, string> = {
  main: 'Usage: dashtaste <tastes|check|fix|rules|tokens|example|apply|mcp> --help',
  mcp: 'Usage: dashtaste mcp\nStart the stdio MCP server. Tools: list_tastes, taste_tokens, taste_example, check_taste, check_recharts, fix_taste, apply_taste.',
  tastes:
    'Usage: dashtaste tastes [--format text|json]\nList all named tastes, their schools, and the rules the checker enforces.',
  check: `Usage: dashtaste check <file|url...> [--taste ${tasteList}] [--pack global|cn] [--pack-file path.json] [--mode light|dark] [--format text|json|recharts] [--input-format auto|echarts|recharts] [--max-warnings N] [--disable DT001,...] [--only DT001,...] [--background #hex] [--fix] [--write] [--dom-only]\nCheck ECharts options, option arrays, page facts, or Recharts JSX/TSX/JSON files. --pack global aliases saas-dense. --pack cn aliases cn-ecommerce. With neither flag, the taste is saas-dense. Recharts .tsx/.jsx snippets and Recharts JSON configs are auto-detected (or pass --format recharts / --input-format recharts). --fix applies safe mechanical ECharts fixes (combine with --write to update JSON files in place). --dom-only runs rendered DOM rules without ECharts (also auto-enabled for HTML/URL pages with 0 ECharts instances). Exit: 0 pass, 1 findings exceed limit, 2 invalid input. JSON adds ruleset, mode, ran, and chartsReviewed. A finding adds name and basis (constraint, heuristic, or taste). Basis does not change the exit code. An unknown rule id is named in the error. An empty chart list still scores from the findings and says that no charts were reviewed. Set NO_COLOR to disable ANSI colour; CHROME_PATH selects the browser.`,
  fix: `Usage: dashtaste fix <file...> [--taste ${tasteList}] [--pack global|cn] [--pack-file path.json] [--mode light|dark] [--format text|json] [--write] [--max-warnings N] [--disable DT001,...] [--only DT001,...] [--background #hex]\nDeterministically auto-fix safe mechanical ECharts violations and re-check the result. Use --write to save changes back to JSON files.`,
  rules:
    'Usage: dashtaste rules [--taste <name>] [--pack global|cn] [--pack-file path.json] [--format text|json]\nList rule metadata in rule order. --taste, --pack, and --pack-file list only the rules check runs for that pack.',
  tokens:
    'Usage: dashtaste tokens [--taste <name>] [--pack global|cn] [--pack-file path.json] [--mode light|dark] [--format json|css]\nPrint a taste (tokens plus composition) or, with --pack, the pack colours.',
  example:
    'Usage: dashtaste example --taste <name>\nPrint a minimal option that scores 100 under that taste.',
  apply:
    'Usage: dashtaste apply --taste <name> [--out dir]\nWrite tokens.json and example.json for that taste.',
};

function parseArgs(command: string | undefined, args: string[]) {
  const flags: Record<string, string> = {},
    inputs: string[] = [];
  const allowed: Record<string, string[]> = {
    check: [
      'pack-file',
      'pack',
      'taste',
      'mode',
      'format',
      'input-format',
      'max-warnings',
      'disable',
      'only',
      'background',
      'fix',
      'write',
      'dom-only',
    ],
    fix: [
      'pack-file',
      'pack',
      'taste',
      'mode',
      'format',
      'max-warnings',
      'disable',
      'only',
      'background',
      'write',
    ],
    rules: ['pack-file', 'pack', 'taste', 'format'],
    tokens: ['pack-file', 'pack', 'taste', 'mode', 'format'],
    tastes: ['format'],
    example: ['taste'],
    apply: ['taste', 'out'],
    mcp: [],
  };
  const booleanFlags: Record<string, string[]> = {
    check: ['fix', 'write', 'dom-only'],
    fix: ['write'],
  };
  if (!command || !allowed[command])
    throw new Error(
      'usage: dashtaste tastes | check <file|url...> | fix <file...> | rules | tokens | example --taste <name> | apply --taste <name> | mcp',
    );
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      if (!allowed[command].includes(key)) throw new Error(`invalid option: ${args[i]}`);
      if (booleanFlags[command]?.includes(key)) {
        flags[key] = 'true';
      } else {
        if (!args[i + 1] || args[i + 1].startsWith('--'))
          throw new Error(`invalid option: ${args[i]}`);
        flags[key] = args[++i];
      }
    } else inputs.push(args[i]);
  }
  return { flags, inputs };
}

function tasteFromFlags(flags: Record<string, string>, pack?: PackName): TasteName {
  try {
    return resolveTaste({
      ...(pack ? { pack } : {}),
      ...(flags.taste ? { taste: flags.taste } : {}),
    });
  } catch (error) {
    throw new Error((error as Error).message);
  }
}

function requireTaste(flags: Record<string, string>): TasteName {
  if (!flags.taste) throw new Error('missing --taste');
  if (!isTaste(flags.taste)) throw new Error(`Unknown taste: ${flags.taste}`);
  return flags.taste;
}

function printTastes(format: string) {
  const catalog = tasteCatalog();
  console.log(
    format === 'json'
      ? JSON.stringify(catalog, null, 2)
      : catalog
          .map(
            (taste) =>
              `${taste.id.padEnd(22)}${taste.summary}${taste.packAlias ? `  (--pack ${taste.packAlias})` : ''}`,
          )
          .join('\n'),
  );
}

function printTasteTokens(taste: TasteName, format: string) {
  const payload = tasteDocument(tastes[taste]);
  console.log(
    format === 'json'
      ? JSON.stringify(payload, null, 2)
      : `:root {\n${Object.entries(payload.tokens)
          .flatMap(([key, value]) =>
            Array.isArray(value)
              ? value.map((entry, index) => `  --dt-${key}-${index + 1}: ${entry};`)
              : [`  --dt-${key}: ${value};`],
          )
          .join('\n')}\n  /* ${payload.rules} */\n}`,
  );
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === '--help' || (command && args.includes('--help'))) {
    console.log(help[command] ?? help.main);
    return;
  }
  const { flags, inputs } = parseArgs(command, args);
  if (command === 'mcp') {
    if (inputs.length) throw new Error('unexpected input');
    await import('./mcp/server.js');
    return;
  }
  const packOverlay = flags['pack-file']
    ? await (async () => {
        try {
          const overlay = parsePackOverlay(JSON.parse(await readFile(flags['pack-file'], 'utf8')));
          assertKnownRules(overlay.disable, 'disable');
          return overlay;
        } catch (error) {
          throw new Error(
            `cannot load pack-file ${flags['pack-file']}: ${(error as Error).message}`,
          );
        }
      })()
    : undefined;
  const requestedPack = (packOverlay?.extends ?? flags.pack) as PackName | undefined;
  if (requestedPack && !['global', 'cn'].includes(requestedPack))
    throw new Error('pack must be global or cn');
  if (flags.taste && !isTaste(flags.taste)) throw new Error(`Unknown taste: ${flags.taste}`);
  const taste = tasteFromFlags(flags, requestedPack);
  const pack = (requestedPack ?? tastes[taste].basePack) as PackName;
  const mode = (flags.mode ?? tastes[taste].defaultMode) as Mode;
  const rawFormat = flags.format ?? (command === 'tokens' ? 'json' : 'text');
  const formatIsRecharts = command === 'check' && rawFormat === 'recharts';
  const format = formatIsRecharts ? 'text' : rawFormat;
  const inputFormat = flags['input-format'] ?? (formatIsRecharts ? 'recharts' : 'auto');
  if (!['light', 'dark'].includes(mode)) throw new Error('mode must be light or dark');
  if (!(command === 'tokens' ? ['json', 'css'] : ['json', 'text']).includes(format))
    throw new Error('invalid output format');
  if (!['auto', 'echarts', 'recharts'].includes(inputFormat))
    throw new Error('input-format must be auto, echarts, or recharts');
  if (command === 'tastes') {
    if (inputs.length) throw new Error('unexpected input');
    printTastes(format);
    return;
  }
  if (command === 'example') {
    if (inputs.length) throw new Error('unexpected input');
    console.log(JSON.stringify(tasteSpecimen(requireTaste(flags)), null, 2));
    return;
  }
  if (command === 'apply') {
    if (inputs.length) throw new Error('unexpected input');
    const written = await writeApply(requireTaste(flags), flags.out ?? '.');
    console.log(`Wrote ${written.wrote.join(' and ')} for ${written.taste}`);
    return;
  }
  if (!['check', 'fix', 'rules', 'tokens'].includes(command ?? ''))
    throw new Error('unexpected input');
  if (command !== 'check' && command !== 'fix' && inputs.length)
    throw new Error('unexpected input');
  if (command === 'tokens') {
    if (!flags.pack && !packOverlay && !flags.taste)
      throw new Error('tokens requires --taste, --pack, or --pack-file');
    if (flags.taste) {
      printTasteTokens(taste, format);
      return;
    }
    const t = (packOverlay ? resolvePackOverlay(packOverlay) : getResolvedPack({ pack }))[mode];
    console.log(
      format === 'json'
        ? JSON.stringify(t, null, 2)
        : `:root {\n${Object.entries(t)
            .flatMap(([k, v]) =>
              Array.isArray(v)
                ? v.map((x, i) => `  --dt-${k}-${i + 1}: ${x};`)
                : [`  --dt-${k}: ${v};`],
            )
            .join('\n')}\n}`,
    );
    return;
  }
  if (command === 'rules') {
    const scoped = Boolean(flags.pack || flags.taste || packOverlay);
    const selected = rules.filter((r) => !scoped || r.packs.includes(pack));
    console.log(
      format === 'json'
        ? JSON.stringify(
            selected.map(({ check, ...r }) => r),
            null,
            2,
          )
        : selected
            .map((r) => `${r.id}  ${r.severity}  ${r.name}  ${r.basis}  ${r.description}`)
            .join('\n'),
    );
    return;
  }
  if (!inputs.length) throw new Error(`${command} requires at least one input`);
  const isFix = command === 'fix' || flags.fix === 'true';
  const writeBack = flags.write === 'true';
  const explicitDomOnly = flags['dom-only'] === 'true';
  if (writeBack && !isFix) throw new Error('--write requires --fix');
  if (isFix && explicitDomOnly) throw new Error('--fix cannot be combined with --dom-only');
  const max = flags['max-warnings'] === undefined ? Infinity : Number(flags['max-warnings']);
  if (max < 0 || (!Number.isInteger(max) && max !== Infinity) || flags['max-warnings'] === '')
    throw new Error('max-warnings must be a non-negative integer');
  const ids = (key: string) => {
    if (!flags[key]) return undefined;
    const values = flags[key].split(',');
    assertKnownRules(values, key);
    return values;
  };
  const disable = ids('disable'),
    only = ids('only');
  if (flags.background && !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(flags.background))
    throw new Error('background must be a hex colour');

  if (isFix) {
    const fixResults: {
      input: string;
      fixed: unknown;
      changes: FixChange[];
      before: Review;
      after: Review;
      wrote?: string;
    }[] = [];
    let ruleset = '';
    let ran: string[] = [];
    for (const input of inputs) {
      const isPageInput = /^https?:\/\//i.test(input) || /\.html?$/i.test(input);
      if (isPageInput && writeBack) throw new Error('--write requires JSON file input');
      let data: unknown;
      if (isPageInput) data = await extractPage(input);
      else {
        try {
          data = JSON.parse(await readFile(input, 'utf8'));
        } catch (error) {
          throw new Error(`cannot read JSON input ${input}: ${(error as Error).message}`);
        }
      }
      const fixedResult = fixOption(data, {
        ...(requestedPack ? { pack: requestedPack } : {}),
        taste,
        packOverlay,
        ...(flags.mode ? { mode: flags.mode as Mode } : {}),
        disable,
        only,
        background: flags.background,
      });
      if (writeBack) {
        await writeFile(input, `${JSON.stringify(fixedResult.fixed, null, 2)}\n`, 'utf8');
      }
      ruleset = fixedResult.after.ruleset;
      ran = fixedResult.after.ran;
      fixResults.push({
        input,
        fixed: fixedResult.fixed,
        changes: fixedResult.changes,
        before: fixedResult.before,
        after: fixedResult.after,
        ...(writeBack ? { wrote: input } : {}),
      });
    }
    const summary = summarize(fixResults.flatMap((r) => r.after.findings));
    const beforeSummary = summarize(fixResults.flatMap((r) => r.before.findings));
    if (format === 'json')
      console.log(
        JSON.stringify(
          {
            version,
            ruleset,
            pack,
            taste,
            mode,
            ran,
            ...(packOverlay ? { packFile: packOverlay.id } : {}),
            inputs: fixResults,
            summary,
          },
          null,
          2,
        ),
      );
    else {
      const tty = process.stdout.isTTY && process.env.NO_COLOR === undefined;
      let totalChanges = 0;
      for (const result of fixResults) {
        console.log(result.input);
        for (const change of result.changes) {
          totalChanges += 1;
          const label = tty ? `\x1b[32mfixed\x1b[0m` : 'fixed';
          console.log(`  ${label}  ${change.ruleId}  ${change.path}  ${change.summary}`);
        }
        if (result.wrote) console.log(`  wrote  ${result.wrote}`);
        if (result.after.note) console.log(`  ${result.after.note}`);
        for (const f of result.after.findings) {
          const label = tty
            ? `\x1b[${f.severity === 'error' ? 31 : f.severity === 'warn' ? 33 : 36}m${f.severity}\x1b[0m`
            : f.severity;
          console.log(
            `  ${label}  ${f.ruleId}  ${f.name}  ${f.basis}  ${f.path}  ${f.message}  → ${f.fix.replace('<pack>', pack)}`,
          );
        }
      }
      console.log(
        `Fixed ${totalChanges} issue${totalChanges === 1 ? '' : 's'} · ${summary.errors} error${summary.errors === 1 ? '' : 's'}, ${summary.warnings} warning${summary.warnings === 1 ? '' : 's'} · score ${beforeSummary.score}/100 → ${summary.score}/100 · ${taste}`,
      );
    }
    process.exitCode = summary.errors > 0 || summary.warnings > max ? 1 : 0;
    return;
  }

  const results: {
    input: string;
    sourceFormat?: 'recharts';
    mode?: 'dom-only';
    echartsCount?: number;
    findings: Finding[];
    score: number;
    chartsReviewed: number;
    note?: string;
  }[] = [];
  let ruleset = '';
  let ran: string[] = [];
  for (const input of inputs) {
    const isPageInput = /^https?:\/\//i.test(input) || /\.html?$/i.test(input);
    const isJsxExtension = /\.(?:tsx|jsx)$/i.test(input);
    let data: unknown;
    let sourceFormat: 'recharts' | undefined;
    if (isPageInput) {
      data = await extractPage(input, { domOnly: explicitDomOnly });
    } else if (inputFormat === 'recharts' || (inputFormat === 'auto' && isJsxExtension)) {
      let raw: string;
      try {
        raw = await readFile(input, 'utf8');
      } catch (error) {
        throw new Error(`cannot read Recharts input ${input}: ${(error as Error).message}`);
      }
      if (isJsxExtension || isRechartsInput(raw)) {
        data = extractFromRecharts(raw);
      } else {
        try {
          const parsed = JSON.parse(raw) as RechartsInput;
          data = extractFromRecharts(parsed);
        } catch (error) {
          throw new Error(`cannot parse Recharts input ${input}: ${(error as Error).message}`);
        }
      }
      sourceFormat = 'recharts';
    } else {
      let raw: string;
      try {
        raw = await readFile(input, 'utf8');
      } catch (error) {
        throw new Error(`cannot read JSON input ${input}: ${(error as Error).message}`);
      }
      if (inputFormat === 'auto' && isRechartsInput(raw)) {
        data = extractFromRecharts(raw);
        sourceFormat = 'recharts';
      } else {
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch (error) {
          throw new Error(`cannot read JSON input ${input}: ${(error as Error).message}`);
        }
        if (inputFormat === 'auto' && isRechartsInput(parsed)) {
          data = extractFromRecharts(parsed as RechartsInput);
          sourceFormat = 'recharts';
        } else {
          data = parsed;
        }
      }
    }
    const useDomOnly =
      explicitDomOnly ||
      (isPageInput &&
        Array.isArray((data as PageFacts).charts) &&
        (data as PageFacts).charts.length === 0);
    const report = review(data, {
      ...(requestedPack ? { pack: requestedPack } : {}),
      taste,
      packOverlay,
      ...(flags.mode ? { mode: flags.mode as Mode } : {}),
      disable,
      only,
      background: flags.background,
      ...(useDomOnly ? { domOnly: true } : {}),
    });
    ruleset = report.ruleset;
    ran = report.ran;
    results.push({
      input,
      ...(sourceFormat ? { sourceFormat } : {}),
      ...(report.checkMode === 'dom-only' ? { mode: 'dom-only' as const, echartsCount: 0 } : {}),
      findings: report.findings,
      score: report.score,
      chartsReviewed: report.chartsReviewed,
      ...(report.note ? { note: report.note } : {}),
    });
  }
  const summary = summarize(results.flatMap((r) => r.findings));
  if (format === 'json')
    console.log(
      JSON.stringify(
        {
          version,
          ruleset,
          pack,
          taste,
          mode,
          ran,
          ...(packOverlay ? { packFile: packOverlay.id } : {}),
          inputs: results,
          summary,
        },
        null,
        2,
      ),
    );
  else {
    const tty = process.stdout.isTTY && process.env.NO_COLOR === undefined;
    for (const result of results) {
      console.log(result.input);
      if (result.note) console.log(`  ${result.note}`);
      for (const f of result.findings) {
        const label = tty
          ? `\x1b[${f.severity === 'error' ? 31 : f.severity === 'warn' ? 33 : 36}m${f.severity}\x1b[0m`
          : f.severity;
        console.log(
          `  ${label}  ${f.ruleId}  ${f.name}  ${f.basis}  ${f.path}  ${f.message}  → ${f.fix.replace('<pack>', pack)}`,
        );
      }
    }
    console.log(
      `${summary.errors} error${summary.errors === 1 ? '' : 's'}, ${summary.warnings} warning${summary.warnings === 1 ? '' : 's'} · score ${summary.score}/100 · ${taste}`,
    );
  }
  process.exitCode = summary.errors > 0 || summary.warnings > max ? 1 : 0;
}
main().catch((error) => {
  console.error(`dashtaste: ${(error as Error).message}`);
  process.exitCode = 2;
});
