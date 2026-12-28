import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const cli = (...args: string[]) =>
  spawnSync(process.execPath, ['dist/cli.js', ...args], {
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
it('good text exits zero', () => {
  const r = cli('check', 'test/fixtures/good.json', '--pack', 'cn');
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('0 errors, 0 warnings · score 100/100');
});
it('bad text exits one', () => {
  const r = cli('check', 'test/fixtures/bad.json', '--pack', 'cn');
  expect(r.status).toBe(1);
  expect(r.stdout).toContain('error  DT001');
  expect(r.stdout).toContain('DT010');
});
it('json has inputs, score, summary', () => {
  const r = cli('check', 'test/fixtures/bad.json', '--pack', 'cn', '--format', 'json');
  const out = JSON.parse(r.stdout);
  expect(r.status).toBe(1);
  expect(out.version).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version);
  expect(out.inputs[0].score).toBeLessThan(100);
  expect(out.inputs[0].chartsReviewed).toBeGreaterThan(0);
  expect(out.inputs[0].note).toBeUndefined();
  expect(out.summary.errors).toBeGreaterThan(0);
});
it('only and disable', () => {
  expect(cli('check', 'test/fixtures/bad.json', '--only', 'DT003').status).toBe(0);
  expect(
    cli('check', 'test/fixtures/bad.json', '--only', 'DT003', '--max-warnings', '0').status,
  ).toBe(1);
  expect(
    cli(
      'check',
      'test/fixtures/bad.json',
      '--only',
      'DT003',
      '--disable',
      'DT003',
      '--max-warnings',
      '0',
    ).status,
  ).toBe(0);
});
it('names the unknown rule id', () => {
  const unknown = cli('check', 'test/fixtures/good.json', '--only', 'DT099,NOPE');
  expect(unknown.status).toBe(2);
  expect(unknown.stderr).toContain('unknown rule in only: DT099, NOPE');
});

it('does not treat an empty chart list as a certified 100', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-empty-'));
  try {
    const file = join(dir, 'empty.json');
    writeFileSync(file, '[]');
    const json = cli('check', file, '--format', 'json');
    expect(json.status).toBe(0);
    const body = JSON.parse(json.stdout);
    expect(body.summary.score).toBe(100);
    expect(body.inputs[0].chartsReviewed).toBe(0);
    expect(body.inputs[0].note).toBe('No charts reviewed. The score is not a quality verdict.');
    expect(cli('check', file).stdout).toContain(
      'No charts reviewed. The score is not a quality verdict.',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('usage and unreadable input exit two', () => {
  for (const args of [
    [],
    ['check'],
    ['check', 'absent.json'],
    ['check', 'test/fixtures/bad.json', '--pack', 'bad'],
    ['check', 'test/fixtures/good.json', '--only', 'DT099'],
    ['check', 'test/fixtures/good.json', '--max-warnings', '-1'],
    ['tokens'],
    ['rules', '--nope', 'x'],
  ])
    expect(cli(...args).status).toBe(2);
});
it('browser error explains CHROME_PATH', () => {
  const r = spawnSync(process.execPath, ['dist/cli.js', 'check', 'test/fixtures/dashboard.html'], {
    encoding: 'utf8',
    env: { ...process.env, CHROME_PATH: '/missing/chromium' },
  });
  expect(r.status).toBe(2);
  expect(r.stderr).toContain('CHROME_PATH');
});
it('rules lists every id', () => {
  const r = cli('rules');
  expect(r.status).toBe(0);
  for (let i = 1; i <= 38; i++) expect(r.stdout).toContain(`DT${String(i).padStart(3, '0')}`);
  expect(JSON.parse(cli('rules', '--format', 'json').stdout)).toHaveLength(38);
});
it('scopes rules --taste to the pack check will run', () => {
  const globalRules = cli('rules', '--pack', 'global', '--format', 'json');
  const cnRules = cli('rules', '--pack', 'cn', '--format', 'json');
  expect(globalRules.status).toBe(0);
  expect(cnRules.status).toBe(0);
  for (const taste of [
    'saas-dense',
    'exec-brief',
    'ops-wall',
    'global-marketplace',
    'editorial-data',
    'saas-exec',
    'ops-sre',
  ])
    expect(cli('rules', '--taste', taste, '--format', 'json').stdout, taste).toBe(
      globalRules.stdout,
    );
  for (const taste of ['cn-ecommerce', 'cn-finance'])
    expect(cli('rules', '--taste', taste, '--format', 'json').stdout, taste).toBe(cnRules.stdout);
  expect(cli('rules', '--taste', 'saas-dense').stdout).not.toContain('DT022');
  expect(cli('rules').stdout).toContain('DT022');

  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-rules-'));
  try {
    const page = join(dir, 'cjk.json');
    writeFileSync(
      page,
      JSON.stringify({
        charts: [{ option: {} }],
        texts: [
          {
            selector: '.label',
            text: '销量',
            color: '#111111',
            background: '#ffffff',
            fontSize: 11,
            fontWeight: 400,
          },
        ],
      }),
    );
    const global = JSON.parse(
      cli('check', page, '--taste', 'saas-dense', '--only', 'DT022', '--format', 'json').stdout,
    );
    const cn = JSON.parse(
      cli('check', page, '--taste', 'cn-ecommerce', '--only', 'DT022', '--format', 'json').stdout,
    );
    expect(global.inputs[0].findings).toEqual([]);
    expect(cn.inputs[0].findings.map((finding: { ruleId: string }) => finding.ruleId)).toEqual([
      'DT022',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it('tokens output', () => {
  expect(JSON.parse(cli('tokens', '--pack', 'cn', '--mode', 'dark').stdout).bg).toBe('#121212');
  expect(cli('tokens', '--pack', 'global', '--format', 'css').stdout).toContain(
    '--dt-paper: #F4F2EE',
  );
});
it('multiple inputs', () => {
  const out = JSON.parse(
    cli('check', 'test/fixtures/good.json', 'test/fixtures/bad.json', '--format', 'json').stdout,
  );
  expect(out.inputs).toHaveLength(2);
});
it('local package executable', () => {
  const r = spawnSync('npx', ['--no-install', 'dashtaste', 'rules'], {
    encoding: 'utf8',
    env: { ...process.env, npm_config_cache: '/tmp/dashtaste-npm-cache' },
  });
  expect(r.status, r.stderr).toBe(0);
  expect(r.stdout).toContain('DT023');
});

for (const command of ['check', 'fix', 'rules', 'tokens', 'tastes', 'example', 'apply', 'mcp']) {
  it(`prints help for ${command} without requiring input`, () => {
    const result = cli(command, '--help');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`Usage: dashtaste ${command}`);
  });
}
it('prints top-level help', () => {
  expect(cli('--help').status).toBe(0);
});

it('lists tastes and prints a passing example', () => {
  const listed = cli('tastes');
  expect(listed.status, listed.stderr).toBe(0);
  for (const name of [
    'saas-dense',
    'exec-brief',
    'ops-wall',
    'cn-ecommerce',
    'global-marketplace',
    'editorial-data',
    'saas-exec',
    'ops-sre',
    'cn-finance',
  ])
    expect(listed.stdout).toContain(name);
  const tokens = cli('tokens', '--taste', 'editorial-data', '--format', 'json');
  expect(tokens.status, tokens.stderr).toBe(0);
  expect(JSON.parse(tokens.stdout).id).toBe('editorial-data');
  expect(JSON.parse(tokens.stdout).rules).toContain('story annotations');
  const example = cli('example', '--taste', 'ops-wall');
  expect(example.status, example.stderr).toBe(0);
  expect(JSON.parse(example.stdout).backgroundColor).toBe('#101614');
  const checked = cli(
    'check',
    'test/fixtures/tastes/editorial-data.json',
    '--taste',
    'editorial-data',
    '--format',
    'json',
  );
  expect(checked.status, checked.stderr).toBe(0);
  expect(JSON.parse(checked.stdout).summary.score).toBe(100);
  expect(JSON.parse(checked.stdout).taste).toBe('editorial-data');
  const rainbow = JSON.parse(
    cli('check', 'test/fixtures/tastes/rainbow.json', '--taste', 'saas-dense', '--format', 'json')
      .stdout,
  );
  expect(rainbow.ruleset).toBe('dt-2026.2');
  expect(rainbow.ruleset).not.toBe(rainbow.version);
  expect(rainbow.mode).toBe('light');
  expect(rainbow.ran).not.toContain('DT022');
  expect(
    rainbow.inputs[0].findings.find((finding: { ruleId: string }) => finding.ruleId === 'DT030'),
  ).toMatchObject({
    name: 'taste-rainbow',
    basis: 'taste',
    path: 'charts[0]',
  });
  expect(cli('check', 'test/fixtures/tastes/rainbow.json', '--taste', 'exec-brief').status).toBe(1);
  expect(
    cli('check', 'test/fixtures/good.json', '--pack', 'global', '--taste', 'ops-wall').status,
  ).toBe(2);
  expect(cli('example').status).toBe(2);
  expect(cli('check', 'test/fixtures/good.json', '--taste', 'nope').status).toBe(2);
  expect(cli('mcp', '--extra').status).toBe(2);
});

it('pluralises each summary count independently', () => {
  expect(cli('check', 'test/fixtures/bad.json', '--only', 'DT010,DT003').stdout).toContain(
    '1 error, 1 warning · score 87/100',
  );
  expect(
    cli('check', 'test/fixtures/bad.json', 'test/fixtures/bad.json', '--only', 'DT010,DT003')
      .stdout,
  ).toContain('2 errors, 2 warnings · score 74/100');
  expect(
    cli(
      'check',
      'test/fixtures/bad.json',
      'test/fixtures/bad.json',
      'test/fixtures/bad.json',
      '--only',
      'DT003',
    ).stdout,
  ).toContain('0 errors, 3 warnings · score 91/100');
});

const overlayPath = 'test/fixtures/pack-overlay-cn.json';
it('loads pack-file tokens and uses extends for metadata and check JSON', () => {
  const tokens = cli('tokens', '--pack-file', overlayPath);
  expect(tokens.status, tokens.stderr).toBe(0);
  expect(JSON.parse(tokens.stdout).brand).toBe('#663399');
  expect(
    cli('tokens', '--pack-file', overlayPath, '--mode', 'dark', '--format', 'css').stdout,
  ).toContain('--dt-brand: #BB99EE');
  expect(cli('rules', '--pack-file', overlayPath, '--format', 'json').stdout).toBe(
    cli('rules', '--pack', 'cn', '--format', 'json').stdout,
  );
  const result = cli(
    'check',
    'test/fixtures/good.json',
    '--pack',
    'global',
    '--pack-file',
    overlayPath,
    '--format',
    'json',
  );
  expect(result.status, result.stderr).toBe(0);
  expect(JSON.parse(result.stdout)).toMatchObject({ pack: 'cn', packFile: 'cn-focused' });
});

it('invalid pack files exit two with useful stderr', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-packs-'));
  try {
    for (const [name, content, message] of [
      ['missing.json', undefined, 'ENOENT'],
      ['bad.json', '{', 'JSON'],
      ['extends.json', '{"id":"x"}', 'extends'],
      [
        'categorical.json',
        '{"id":"x","extends":"cn","tokens":{"light":{"categorical":[]}}}',
        'categorical',
      ],
      [
        'disable.json',
        '{"id":"x","extends":"cn","disable":["DT999"]}',
        'unknown rule in disable: DT999',
      ],
    ] as const) {
      const path = join(dir, name);
      if (content !== undefined) writeFileSync(path, content);
      const result = cli('tokens', '--pack-file', path);
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('pack-file');
      expect(result.stderr).toContain(message);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('check --fix and fix command auto-fix mechanical issues and support --write', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-fix-'));
  try {
    const file = join(dir, 'messy.json');
    writeFileSync(file, readFileSync('test/fixtures/bad.json', 'utf8'));

    // Dry-run --fix JSON
    const jsonRun = cli('check', file, '--taste', 'saas-dense', '--fix', '--format', 'json');
    expect(jsonRun.status).toBe(0);
    const body = JSON.parse(jsonRun.stdout);
    expect(body.inputs[0].before.score).toBe(62);
    expect(body.inputs[0].after.score).toBe(91);
    expect(body.inputs[0].changes.length).toBeGreaterThanOrEqual(5);
    expect(body.inputs[0].wrote).toBeUndefined();
    // Original file untouched without --write
    expect(JSON.parse(readFileSync(file, 'utf8')).charts[0].option.yAxis.min).toBe(100);

    // Text output via `fix --write`
    const writeRun = cli('fix', file, '--taste', 'saas-dense', '--write');
    expect(writeRun.status).toBe(0);
    expect(writeRun.stdout).toContain('fixed  DT001');
    expect(writeRun.stdout).toContain('score 62/100 → 91/100');
    expect(writeRun.stdout).toContain(`wrote  ${file}`);

    // Re-checking written file now passes with 0 errors and score 91
    const recheck = cli('check', file, '--taste', 'saas-dense', '--format', 'json');
    expect(recheck.status).toBe(0);
    expect(JSON.parse(recheck.stdout).summary.errors).toBe(0);
    expect(JSON.parse(recheck.stdout).summary.score).toBe(91);

    // Invalid flag combinations exit 2
    expect(cli('check', file, '--write').status).toBe(2);
    expect(cli('check', file, '--fix', '--dom-only').status).toBe(2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('check --dom-only checks non-ECharts page facts and reports dom-only metadata', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-dom-'));
  try {
    const file = join(dir, 'non-echarts.json');
    writeFileSync(
      file,
      JSON.stringify({
        charts: [],
        page: { background: '#ffffff' },
        texts: [
          {
            selector: '.muted',
            text: 'Active sessions',
            color: '#cccccc',
            background: '#ffffff',
            fontSize: 13,
            fontWeight: 400,
          },
        ],
        emojis: [{ selector: 'h1', text: '🚀 Metrics' }],
      }),
    );

    const jsonRun = cli('check', file, '--taste', 'ops-wall', '--dom-only', '--format', 'json');
    expect(jsonRun.status).toBe(1);
    const body = JSON.parse(jsonRun.stdout);
    expect(body.inputs[0].mode).toBe('dom-only');
    expect(body.inputs[0].echartsCount).toBe(0);
    expect(body.inputs[0].chartsReviewed).toBe(0);
    expect(body.inputs[0].note).toContain('DOM-only check (0 ECharts instances)');
    const ids = body.inputs[0].findings.map((f: { ruleId: string }) => f.ruleId);
    expect(ids).toContain('DT015');
    expect(ids).toContain('DT021');
    expect(ids).toContain('DT035');
    expect(body.ran).not.toContain('DT001');

    const textRun = cli('check', file, '--taste', 'ops-wall', '--dom-only');
    expect(textRun.status).toBe(1);
    expect(textRun.stdout).toContain('DOM-only check (0 ECharts instances)');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('checks Recharts .tsx snippets via auto-detect and --format recharts / --input-format recharts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dashtaste-recharts-'));
  try {
    const cleanTsx = join(dir, 'Latency.tsx');
    writeFileSync(
      cleanTsx,
      `
        export function Latency() {
          return (
            <div style={{ backgroundColor: '#0D1117' }}>
              <LineChart data={[{ t: '00:00', p50: 42, p99: 168 }, { t: '02:00', p50: 46, p99: 186 }]}>
                <XAxis dataKey="t" />
                <YAxis unit="ms" label="Latency (ms)" />
                <ReferenceLine y={200} label="SLO 200ms" />
                <Line type="linear" dataKey="p50" stroke="#38BDF8" strokeWidth={1.5} dot={false} label />
                <Line type="linear" dataKey="p99" stroke="#F43F5E" strokeWidth={2} dot={false} label />
              </LineChart>
            </div>
          );
        }
      `,
    );

    const autoJson = cli('check', cleanTsx, '--taste', 'ops-sre', '--format', 'json');
    expect(autoJson.status, autoJson.stderr).toBe(0);
    const parsedClean = JSON.parse(autoJson.stdout);
    expect(parsedClean.inputs[0].sourceFormat).toBe('recharts');
    expect(parsedClean.summary.score).toBe(100);

    const badJson = join(dir, 'pie-recharts.json');
    writeFileSync(
      badJson,
      JSON.stringify({
        chartType: 'PieChart',
        series: [
          {
            type: 'pie',
            cells: [
              { fill: '#e41a1c', value: 10 },
              { fill: '#377eb8', value: 10 },
              { fill: '#4daf4a', value: 10 },
              { fill: '#984ea3', value: 10 },
              { fill: '#ff7f00', value: 10 },
              { fill: '#a65628', value: 10 },
              { fill: '#f781bf', value: 10 },
            ],
          },
        ],
      }),
    );

    const formatFlag = cli('check', badJson, '--format', 'recharts', '--taste', 'saas-exec');
    expect(formatFlag.status).toBe(1);
    expect(formatFlag.stdout).toContain('DT030');
    expect(formatFlag.stdout).toContain('DT005');

    const inputFormatJson = cli(
      'check',
      badJson,
      '--input-format',
      'recharts',
      '--format',
      'json',
      '--taste',
      'saas-exec',
    );
    expect(inputFormatJson.status).toBe(1);
    const parsedBad = JSON.parse(inputFormatJson.stdout);
    expect(parsedBad.inputs[0].sourceFormat).toBe('recharts');
    expect(parsedBad.summary.errors).toBeGreaterThanOrEqual(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
