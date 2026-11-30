import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fixTaste, review, tasteNames, tasteSpecimen } from '../dist/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const scenariosPath = resolve(repoRoot, 'evals/scenarios.json');
const resultsPath = resolve(repoRoot, 'evals/results-corpus.json');

function uniqueSorted(values) {
  return [...new Set(values)].sort();
}

function round2(value) {
  return Number(value.toFixed(2));
}

export function runCorpusEval(api = { fixTaste, review, tasteNames, tasteSpecimen }) {
  const corpus = JSON.parse(readFileSync(scenariosPath, 'utf8'));
  const scenarioResults = [];

  for (const scenario of corpus.scenarios) {
    if (scenario.kind === 'echarts-fix') {
      const opts = { taste: scenario.taste, mode: scenario.mode };
      const result = api.fixTaste(scenario.input, opts);
      const secondPass = api.fixTaste(result.fixed, opts);
      const beforeScore = result.before.score;
      const afterScore = result.after.score;
      const beforeErrors = result.before.summary.errors;
      const afterErrors = result.after.summary.errors;
      const beforeWarnings = result.before.summary.warnings;
      const afterWarnings = result.after.summary.warnings;
      const changesCount = result.changes.length;
      const rulesFixed = uniqueSorted(result.changes.map((c) => c.ruleId));
      const remainingRules = uniqueSorted(result.after.findings.map((f) => f.ruleId));

      scenarioResults.push({
        id: scenario.id,
        kind: scenario.kind,
        taste: scenario.taste,
        mode: scenario.mode,
        caught: beforeScore < 100 && result.before.findings.length > 0,
        improved: afterScore > beforeScore && changesCount > 0,
        idempotent: secondPass.changes.length === 0,
        beforeScore,
        afterScore,
        scoreDelta: afterScore - beforeScore,
        beforeErrors,
        afterErrors,
        beforeWarnings,
        afterWarnings,
        changesCount,
        rulesFixed,
        remainingRules,
      });
    } else if (scenario.kind === 'dom-only') {
      const report = api.review(scenario.input, {
        taste: scenario.taste,
        mode: scenario.mode,
        domOnly: true,
      });
      const rulesTriggered = uniqueSorted(report.findings.map((f) => f.ruleId));

      scenarioResults.push({
        id: scenario.id,
        kind: scenario.kind,
        taste: scenario.taste,
        mode: scenario.mode,
        caught: report.score < 100 && report.findings.length > 0,
        checkMode: report.checkMode,
        echartsCount: report.echartsCount,
        score: report.score,
        errors: report.summary.errors,
        warnings: report.summary.warnings,
        findingsCount: report.findings.length,
        rulesTriggered,
      });
    } else {
      throw new Error(`Unsupported scenario kind: ${scenario.kind}`);
    }
  }

  const controls = api.tasteNames.map((taste) => {
    const report = api.review(api.tasteSpecimen(taste), { taste });
    return {
      taste,
      score: report.score,
      errors: report.summary.errors,
      warnings: report.summary.warnings,
      passed: report.score === 100 && report.summary.errors === 0,
    };
  });

  const autofixScenarios = scenarioResults.filter((s) => s.kind === 'echarts-fix');
  const slopCaught = scenarioResults.filter((s) => s.caught).length;
  const autofixImproved = autofixScenarios.filter((s) => s.improved).length;
  const meanBeforeScore = round2(
    autofixScenarios.reduce((sum, s) => sum + s.beforeScore, 0) / autofixScenarios.length,
  );
  const meanAfterScore = round2(
    autofixScenarios.reduce((sum, s) => sum + s.afterScore, 0) / autofixScenarios.length,
  );
  const tastesPassed = controls.filter((c) => c.passed).length;

  return {
    kind: 'deterministic-corpus',
    provesModelObedience: false,
    slopCaught,
    slopTotal: scenarioResults.length,
    autofixImproved,
    autofixTotal: autofixScenarios.length,
    meanBeforeScore,
    meanAfterScore,
    tastesPassed,
    tastesTotal: controls.length,
    controls,
    scenarios: scenarioResults,
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const report = runCorpusEval();
  const rawJson = `${JSON.stringify(report, null, 2)}\n`;
  let formatted = rawJson;
  try {
    const prettier = await import('prettier');
    const config = await prettier.resolveConfig(resultsPath);
    formatted = await prettier.format(rawJson, { ...config, filepath: resultsPath });
  } catch {
    // Fallback to standard JSON formatting if prettier is unavailable.
  }
  writeFileSync(resultsPath, formatted, 'utf8');

  console.log(
    `dashtaste corpus eval: slop ${report.slopCaught}/${report.slopTotal}, ` +
      `autofix ${report.autofixImproved}/${report.autofixTotal} ` +
      `(mean ${report.meanBeforeScore} -> ${report.meanAfterScore}), ` +
      `tastes ${report.tastesPassed}/${report.tastesTotal}`,
  );

  const nonIdempotent = report.scenarios.filter((s) => s.kind === 'echarts-fix' && !s.idempotent);
  if (
    report.slopCaught !== report.slopTotal ||
    report.autofixImproved !== report.autofixTotal ||
    report.tastesPassed !== report.tastesTotal ||
    nonIdempotent.length > 0
  ) {
    process.exitCode = 1;
  }
}
