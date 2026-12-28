---
name: dashtaste
description: Choose one named dashboard taste and check ECharts or Recharts against that school. Tastes are saas-dense, exec-brief, ops-wall, cn-ecommerce, global-marketplace, editorial-data, saas-exec, ops-sre, and cn-finance.
---

Do not ship the default rainbow ECharts or Recharts look. Pick one taste, then build and check against that school.

1. List tastes with `npx dashtaste tastes`. Read tokens and rules with `npx dashtaste tokens --taste <name>`.
2. Choose one:
   - B2B metrics, compact, straight lines → `saas-dense` (`--pack global` is this alias).
   - A board pack with one chart → `exec-brief`.
   - A dark SRE or status wall → `ops-wall`.
   - Chinese commerce, 万/亿 ticks, a descending funnel → `cn-ecommerce` (`--pack cn` is this alias).
   - Multi-currency cohort or retention → `global-marketplace`.
   - A story chart that leads with an annotation → `editorial-data`.
   - Financial executive brief, restrained monochrome + muted emerald/crimson, currency on every axis → `saas-exec`.
   - SRE latency & SLO telemetry, dark ground, percentile palette, explicit SLO threshold → `ops-sre`.
   - Chinese securities & wealth, red-up/green-down, 万/亿 scale, ¥ currency on every axis → `cn-finance`.
3. Copy a passing option with `npx dashtaste example --taste <name>`, or write tokens and that example with `npx dashtaste apply --taste <name>`.
4. Run `npx dashtaste check dashboard.json --taste <name>` (or pass a `.tsx`/`.jsx` Recharts file or `--format recharts`). Fix errors before shipping. Warnings are still findings.
5. From an MCP client, start `npx dashtaste mcp`. Call `list_tastes`, then `taste_tokens`, `taste_example` or `apply_taste`, then `check_taste` or `check_recharts`. Do not invent a palette.

A taste is tokens plus composition: how many charts, how many series, KPI cap, annotation range, ground luminance, colour cap, motion, unit system, and (where the school needs them) a currency mark or a descending funnel. Swapping a color array without those rules is not the taste.

Rainbow palettes are an error in every taste (DT030). Layout should explain itself. These checks are heuristics, not a substitute for looking at the dashboard.
