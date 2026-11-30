import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fixTaste, review, tasteNames, tasteSpecimen } from '../src/index.js';
import { runCorpusEval } from '../scripts/run-eval.mjs';

const repoRoot = resolve(import.meta.dirname, '..');
const scenariosPath = resolve(repoRoot, 'evals/scenarios.json');
const resultsPath = resolve(repoRoot, 'evals/results-corpus.json');

describe('deterministic corpus eval harness', () => {
  it('matches committed evals/results-corpus.json with zero drift', () => {
    const committed = JSON.parse(readFileSync(resultsPath, 'utf8'));
    const live = runCorpusEval({ fixTaste, review, tasteNames, tasteSpecimen });

    expect(live).toEqual(committed);
  });

  it('enforces epistemic metadata, full slop detection, autofix improvement, and clean taste controls', () => {
    const scenariosFile = JSON.parse(readFileSync(scenariosPath, 'utf8'));
    const live = runCorpusEval({ fixTaste, review, tasteNames, tasteSpecimen });

    expect(live.kind).toBe('deterministic-corpus');
    expect(live.provesModelObedience).toBe(false);
    expect(live.slopTotal).toBe(10);
    expect(live.slopCaught).toBe(10);
    expect(live.autofixTotal).toBe(8);
    expect(live.autofixImproved).toBe(8);
    expect(live.meanAfterScore).toBeGreaterThan(live.meanBeforeScore);
    expect(live.tastesTotal).toBe(6);
    expect(live.tastesPassed).toBe(6);

    for (const control of live.controls) {
      expect(control.passed, control.taste).toBe(true);
      expect(control.score, control.taste).toBe(100);
      expect(control.errors, control.taste).toBe(0);
    }

    expect(live.scenarios).toHaveLength(scenariosFile.scenarios.length);
    for (const fixture of scenariosFile.scenarios) {
      const result = live.scenarios.find((s: { id: string }) => s.id === fixture.id);
      expect(result, fixture.id).toBeDefined();
      expect(result.caught, fixture.id).toBe(true);

      if (fixture.kind === 'echarts-fix') {
        expect(result.improved, fixture.id).toBe(true);
        expect(result.idempotent, fixture.id).toBe(true);
        expect(result.afterScore, fixture.id).toBeGreaterThan(result.beforeScore);
        expect(result.afterErrors, fixture.id).toBeLessThanOrEqual(result.beforeErrors);
        expect(result.changesCount, fixture.id).toBeGreaterThan(0);
        expect(result.rulesFixed, fixture.id).toEqual([...fixture.expectedFixedRules].sort());
      } else if (fixture.kind === 'dom-only') {
        expect(result.checkMode, fixture.id).toBe('dom-only');
        expect(result.echartsCount, fixture.id).toBe(0);
        expect(result.rulesTriggered, fixture.id).toEqual(
          [...fixture.expectedTriggeredRules].sort(),
        );
      }
    }
  });
});
