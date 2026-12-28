# Agents ship the same default rainbow charts everywhere.

Pick a named taste, check a dashboard against that school, and install its tokens. Not one shared palette.

- **9 named tastes** — horizontal schools (`saas-dense`, `exec-brief`, `ops-wall`, `global-marketplace`, `editorial-data`) plus vertical domain packs (`saas-exec`, `ops-sre`, `cn-finance`, `cn-ecommerce`).
- **Deterministic `--fix` / `fix_taste`** — repairs safe mechanical ECharts violations (default/rainbow palettes, smooth lines, dense symbols, bar baselines, gradients, glow, motion) while keeping semantic issues reported.
- **Zero-dependency Recharts JSX/TSX & JSON auditing** — `dashtaste check LatencyChart.tsx --taste ops-sre` and MCP `check_recharts` normalize Recharts into the same 38-rule engine.

```sh
npx dashtaste check dashboard.json --taste saas-dense --fix --write
npx dashtaste check LatencyChart.tsx --taste ops-sre
```

[![npm](https://img.shields.io/npm/v/dashtaste)](https://www.npmjs.com/package/dashtaste)
[![demo](https://img.shields.io/badge/demo-dashtaste.ledring.dev-555555)](https://dashtaste.ledring.dev)

![Before and after, SaaS, saas-dense taste](gallery/compare/saas-wide.png)

## Tastes

| Taste                | School                    | Layout, then the check                                                                       |
| -------------------- | ------------------------- | -------------------------------------------------------------------------------------------- |
| `saas-dense`         | B2B metrics               | Tight 7-day bar strip. ≤ 8 charts, ≤ 3 series, animation off. `--pack global`                |
| `exec-brief`         | Board room                | One hero figure over a single chart. ≤ 3 KPIs, ≤ 1 story annotation, paper ground            |
| `ops-wall`           | SRE / status              | Status grid on a near-black ground. Light ground is an error. ≤ 8 KPIs, motion off           |
| `cn-ecommerce`       | GMV and funnel            | Descending funnel labeled in 万. ≤ 4 funnels, ≤ 4 series. `--pack cn`                        |
| `global-marketplace` | Cohort and currency       | Two calm cohort lines, USD and EUR on the axis. ≤ 2 series, ≤ 4 charts                       |
| `editorial-data`     | Story charts              | One line and a callout. At least one story annotation, ≤ 2 charts, paper ground              |
| `saas-exec`          | Financial executive brief | Restrained monochrome + muted emerald/crimson deltas, `$` currency on every axis. ≤ 3 charts |
| `ops-sre`            | Latency and SLO           | Dark slate ground, high-legibility p50/p95/p99 latency palette, explicit SLO threshold line  |
| `cn-finance`         | Securities and wealth     | Red-up/green-down deltas, 万/亿 ticks, `¥` currency on every value axis, paper ground        |

```sh
npx dashtaste tastes
npx dashtaste tokens --taste editorial-data
npx dashtaste example --taste ops-sre
npx dashtaste apply --taste cn-finance
```

`tastes` lists the catalog. `tokens --taste` prints that school's colours and the rules sentence the checker uses. `example --taste` prints an option that scores 100 under that taste. `apply --taste` writes `tokens.json` and `example.json`. Each taste is a layout plus a cap: a 7-day strip, a hero figure, a status grid, a 万 funnel, two cohort lines, a story callout, an ARR vs. Plan brief, a p50/p95/p99 SLO chart, or a ¥ portfolio curve. Strip the colour and the nine still do not match.

The [demo](https://dashtaste.ledring.dev) opens on all nine tastes, with live ECharts JSON and Recharts JSX checking in the browser. Before is the rainbow. After is that taste's layout. Series, annotations, and charts are knobs. Past the cap, the score drops.

![Named tastes. Series, annotations, and charts sit on one row with the score.](gallery/tastes.png)

## Pack aliases

| `--pack` | Taste          |
| -------- | -------------- |
| `global` | `saas-dense`   |
| `cn`     | `cn-ecommerce` |

`--pack` still works. `--taste` and `--pack` together are an error when they name different schools. With neither flag, the check is `saas-dense`.

## Check

```sh
npx dashtaste check dashboard.json --taste saas-dense
npx dashtaste check dashboard.json --pack cn
npx dashtaste check dashboard.json --taste cn-ecommerce --format json
npx dashtaste check dashboard.json --taste saas-dense --fix --write
npx dashtaste check LatencyChart.tsx --taste ops-sre
npx dashtaste check recharts-config.json --format recharts --taste saas-exec
npx dashtaste check https://example.com/dashboard --taste ops-wall --dom-only
```

Node 20 or newer. Input is one ECharts option, an array of options, a page-facts envelope, or a Recharts `.tsx`/`.jsx` snippet or structured Recharts JSON config (auto-detected, or pass `--format recharts` / `--input-format recharts`). A URL or HTML file also needs the optional `playwright-core` dependency and a local Chromium (`CHROME_PATH`).

`--fix` (or `dashtaste fix <file>`) deterministically fixes safe mechanical ECharts violations — default/rainbow palettes (`DT001`/`DT002`), smooth lines (`DT003`), dense symbols (`DT004`), non-zero bar baselines (`DT010`), gradient fills and glow (`DT017`/`DT018`), redundant single-series legends (`DT023`), oversized bar widths (`DT024`), and motion (`DT034`). Semantic and data issues (missing units, raw large numbers, chart structure) remain reported unchanged. Add `--write` to update JSON files in place.

Recharts JSX before/after (`dashtaste check LatencyChart.tsx --taste ops-sre` or MCP `check_recharts`):

```tsx
// Before — rainbow defaults, monotone smoothing, dots on every point, missing unit, no SLO line
<LineChart data={data}>
  <XAxis dataKey="time" /><YAxis /><Legend />
  <Line type="monotone" dataKey="p50" stroke="#5470c6" dot />
  <Line type="monotone" dataKey="p99" stroke="#ee6666" dot />
</LineChart>

// After — ops-sre tokens, straight segments, unit on YAxis, explicit SLO ReferenceLine, motion off
<LineChart data={data}>
  <XAxis dataKey="time" /><YAxis unit="ms" domain={[0, 'auto']} />
  <ReferenceLine y={200} label="SLO 200ms" stroke="#F43F5E" strokeDasharray="3 3" />
  <Line type="linear" dataKey="p50" stroke="#38BDF8" dot={false} isAnimationActive={false} />
  <Line type="linear" dataKey="p99" stroke="#F43F5E" dot={false} isAnimationActive={false} />
</LineChart>
```

`--dom-only` checks rendered DOM rules (`DT013`–`DT015`, `DT017`–`DT022`, `DT027`–`DT029`, `DT035`) on non-ECharts dashboards (React, Recharts, Tremor, Chart.js, Tailwind) and reports `mode: "dom-only"` and `echartsCount: 0` without claiming ECharts charts were reviewed. HTML files and URLs with zero ECharts instances fall back to DOM-only mode automatically.

From a checkout:

```sh
pnpm install
pnpm build
node dist/cli.js check test/fixtures/bad.json --taste saas-dense
```

That fixture prints:

```text
test/fixtures/bad.json
  error  DT001  default-palette  heuristic  charts[0]  default ECharts palette  → set option.color to the pack palette (dashtaste tokens --pack global)
  warn  DT003  smooth-line  heuristic  charts[0].series[1]  smooth line  → use straight segments: smooth: false
  warn  DT004  symbols-everywhere  heuristic  charts[0].series[1]  symbols everywhere  → use dots at most 5px on at most 31 points, or set showSymbol: false
  warn  DT009  missing-unit  heuristic  charts[0].yAxis[0]  missing unit  → put units in axis names, rendered ticks, or formatter metadata
  error  DT010  bar-baseline  constraint  charts[0].yAxis[0]  bar baseline  → set min: 0 and scale: false
  warn  DT011  raw-large-numbers  heuristic  charts[0].yAxis[0].axisLabel  raw large numbers  → format compact units: cn 万/亿; global K/M
  warn  DT011  raw-large-numbers  heuristic  charts[0].tooltip  raw large numbers  → format compact units: cn 万/亿; global K/M
  warn  DT024  bar-width  heuristic  charts[0].series[0]  bar width  → set barMaxWidth to 24 or less; use 32 or less on screens
2 errors, 6 warnings · score 62/100 · saas-dense
```

Exit 0 when there are no errors and warnings are within `--max-warnings` (no limit by default). Exit 1 when any finding is an error, or warnings exceed that limit. Exit 2 when the file or the flags are invalid. Info findings change the score and leave the exit code at 0. `--format json` prints `{ version, ruleset, pack, taste, mode, ran, inputs, summary }`. `ruleset` (`dt-2026.2`) is the rule behavior version and is not the npm version. `dt-2026.1` is not a runnable engine. `ran` is the rule ids that executed, in registry order. Each finding has `ruleId`, `name`, `basis` (`constraint`, `heuristic`, or `taste`), `severity`, `message`, `path`, and `fix`. `constraint` is a measured encoding or contrast failure. A smooth line is `heuristic`: interpolation can be legitimate. `taste` follows the selected school. Basis does not change severity or the exit code. An unknown rule id is named in the error. Any rule can be skipped with `--disable`.

The score starts at 100. Each error subtracts 10, each warning 3, each info 1, with a floor of 0. An empty chart list still scores 100 and says that no charts were reviewed. That score is not a quality verdict.

```ts
import { check } from 'dashtaste';

const findings = check({ series: [] }, { taste: 'saas-dense' });
```

`{ pack: 'global' }` checks `saas-dense`. `{ pack: 'cn' }` checks `cn-ecommerce`. `rules` lists rule metadata. `tokens --pack` still prints that pack's colours. `tokens --taste` prints the taste. Flags are in [usage](docs/usage.md). `--pack-file` extends a built-in pack; see [packs](docs/packs.md).

## Skills

```sh
npx skills add FelixFangX/dashtaste --skill dashtaste
```

`dashtaste` is the selector: it lists the nine tastes and tells the agent to check with `--taste`. `dashtaste-global` follows `saas-dense` (`--pack global`). `dashtaste-cn` follows `cn-ecommerce` (`--pack cn`).

```sh
npx skills add FelixFangX/dashtaste --skill dashtaste-global
npx skills add FelixFangX/dashtaste --skill dashtaste-cn
```

Or copy `skills/dashtaste` into the agent's skills directory and tell it to follow that skill.

## Packs

`global` is the `saas-dense` alias: green-up, K / M / B, at most 6 KPIs, and at most 5 pie or rose slices. `cn` is the `cn-ecommerce` alias: red-up, 万 / 亿, at most 8 KPIs, at most 5 pie slices, and at most 8 rose slices. `cn` defines a 1920×1080 screen. `DT022` runs on the cn pack only.

Pass `--mode dark` for a dark page. `ops-wall` and `ops-sre` default to dark. Both packs have light and dark tokens. The nine tastes add composition on top of those packs.

## Rules

[Reasons, triggers, and fixes](docs/rules.md).

| ID    | Default | Name                    |
| ----- | ------- | ----------------------- |
| DT001 | error   | default-palette         |
| DT002 | warn    | rainbow-palette         |
| DT003 | warn    | smooth-line             |
| DT004 | warn    | symbols-everywhere      |
| DT005 | warn    | pie-slices              |
| DT006 | warn    | pie-overuse             |
| DT007 | error   | three-d                 |
| DT008 | warn    | dual-axis               |
| DT009 | warn    | missing-unit            |
| DT010 | error   | bar-baseline            |
| DT011 | warn    | raw-large-numbers       |
| DT012 | warn    | unit-system             |
| DT013 | error   | delta-convention        |
| DT014 | warn    | delta-colour-only       |
| DT015 | error   | low-contrast-text       |
| DT016 | warn    | thin-line-contrast      |
| DT017 | warn    | gradient-decoration     |
| DT018 | warn    | glow                    |
| DT019 | warn    | kpi-overload            |
| DT020 | warn    | kpi-rainbow             |
| DT021 | warn    | emoji-icons             |
| DT022 | warn    | cjk-min-size            |
| DT023 | info    | legend-single-series    |
| DT024 | warn    | bar-width               |
| DT025 | warn    | legend-not-direct-label |
| DT026 | warn    | line-weight             |
| DT027 | warn    | tabular-numerals        |
| DT028 | info    | hero-metric             |
| DT029 | warn    | helper-captions         |
| DT030 | error   | taste-rainbow           |
| DT031 | warn    | taste-chart-cap         |
| DT032 | warn    | taste-series-cap        |
| DT033 | warn    | taste-annotation        |
| DT034 | warn    | taste-motion            |
| DT035 | warn    | taste-ground            |
| DT036 | warn    | taste-currency          |
| DT037 | warn    | taste-funnel            |
| DT038 | warn    | taste-palette           |

## Gallery

[dashtaste.ledring.dev](https://dashtaste.ledring.dev)

The first screen is the catalog: nine tastes, each with a rainbow before and that taste's after. Series, annotations, and charts are knobs. Past the cap, the specimen score drops. The four dashboards below are worked pages for the `saas-dense` and `cn-ecommerce` aliases.

Gallery data is fictional, seeded in [gallery/data.mjs](gallery/data.mjs). Each pair shares that data. Before pages use unguided defaults. After pages follow the pack. Counts are from [gallery/results.json](gallery/results.json). A score of 100 means the page matched the rules.

| Dashboard | Pack, mode          | Before                                  | After     |
| --------- | ------------------- | --------------------------------------- | --------- |
| saas      | global, light       | 41 errors, 59 warnings, 2 info, score 0 | score 100 |
| finance   | global, dark        | 10 errors, 49 warnings, 1 info, score 0 | score 100 |
| store     | cn, light           | 49 errors, 73 warnings, 2 info, score 0 | score 100 |
| live      | cn, dark, 1920×1080 | 39 errors, 90 warnings, 1 info, score 0 | score 100 |

Walkthroughs: [docs/cases](docs/cases/).

- [saas](gallery/compare/saas-wide.png)
- [finance](gallery/compare/finance-wide.png)
- [store](gallery/compare/store-wide.png)
- [live](gallery/compare/live-wide.png)

```sh
pnpm gallery
```

This builds the CLI, renders the gallery PNGs, and writes `gallery/results.json`. It needs `playwright-core`. Set `CHROME_PATH` to Chromium. The default is `/usr/bin/google-chrome`.

## MCP

Agents start the stdio server with:

```sh
npx dashtaste mcp
```

From a checkout: `pnpm install && pnpm build`, then `node dist/cli.js mcp` or `node dist/mcp/server.js`. `dashtaste-mcp` is the same server.

```json
{
  "mcpServers": {
    "dashtaste": {
      "command": "npx",
      "args": ["-y", "dashtaste", "mcp"]
    }
  }
}
```

- `list_tastes` returns all named schools, tokens, composition, and the rules sentence.
- `taste_tokens` takes `{ "taste": "editorial-data" }`. Same payload as `tokens --taste`.
- `taste_example` takes `{ "taste": "ops-wall" }` and returns an option that scores 100.
- `check_taste` takes `option` or `optionJson`, plus optional `taste`, `pack`, `mode`, and `domOnly`. The default taste is `saas-dense`. A rainbow palette is an error.
- `check_recharts` takes a Recharts JSX/TSX snippet (`code`) or structured Recharts JSON (`config` / `configJson`), plus optional `taste`, `pack`, `mode`, and `background`. Normalizes Recharts into chart facts and runs the full rule engine.
- `fix_taste` takes `option` or `optionJson`, plus optional `taste`, `pack`, and `mode`. Fixes safe mechanical ECharts violations and returns `{ fixed, changes, before, after }`.
- `apply_taste` takes `{ "taste": "cn-ecommerce" }` and returns the `tokens.json` and `example.json` bodies. `out` also writes those files.

0.1.0. Rules can change in any 0.x release.

Taste family: dashboards with `dashtaste` · web maps with [maptaste](https://github.com/FelixFangX/maptaste) ([maptaste.ledring.dev](https://maptaste.ledring.dev)).

## License

[MIT](LICENSE).
