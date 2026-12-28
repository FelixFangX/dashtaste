import { describe, expect, it } from 'vitest';
import {
  checkRecharts,
  extractFromRecharts,
  isRechartsInput,
  reviewRecharts,
  type RechartsChartConfig,
} from '../src/index.js';

describe('Recharts deterministic adapter', () => {
  it('identifies Recharts JSX snippets and structured configs cleanly', () => {
    expect(isRechartsInput('<LineChart data={data}><Line dataKey="v" /></LineChart>')).toBe(true);
    expect(isRechartsInput('<BarChart><Bar dataKey="v" /></BarChart>')).toBe(true);
    expect(isRechartsInput('<div>Hello world</div>')).toBe(false);
    expect(isRechartsInput({ chartType: 'LineChart', series: [] })).toBe(true);
    expect(isRechartsInput({ charts: [{ chartType: 'bar', series: [] }] })).toBe(true);
    expect(isRechartsInput({ series: [{ type: 'line', data: [1, 2] }] })).toBe(false);
  });

  it('catches rainbow palette and excessive pie slices with CONST COLORS + Cell map', () => {
    const jsx = `
      const COLORS = ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#a65628', '#f781bf'];
      const data = [
        { name: 'A', value: 40 },
        { name: 'B', value: 30 },
        { name: 'C', value: 20 },
        { name: 'D', value: 15 },
        { name: 'E', value: 12 },
        { name: 'F', value: 8 },
        { name: 'G', value: 5 },
      ];
      export function ChannelShare() {
        return (
          <PieChart width={400} height={300}>
            <Pie data={data} dataKey="value" innerRadius={80} outerRadius={100}>
              {data.map((_, index) => (
                <Cell key={index} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        );
      }
    `;
    const report = reviewRecharts(jsx, { taste: 'saas-dense' });
    const ids = report.findings.map((f) => f.ruleId);
    expect(report.sourceFormat).toBe('recharts');
    expect(report.chartsReviewed).toBe(1);
    expect(ids).toEqual(expect.arrayContaining(['DT002', 'DT005', 'DT006', 'DT030', 'DT038']));
    expect(report.summary.errors).toBeGreaterThanOrEqual(1);
    expect(report.score).toBeLessThan(80);
  });

  it('catches smooth monotone lines, default dots, gradients, glow, low contrast, and explicit animation', () => {
    const jsx = `
      export function RevenueTrend() {
        return (
          <div style={{ backgroundColor: '#FFFFFF' }}>
            <AreaChart data={[{ m: 'Jan', rev: 120000 }, { m: 'Feb', rev: 185000 }]}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E5E7EB" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#FFFFFF" stopOpacity={0} />
                </linearGradient>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="8" result="coloredBlur" />
                </filter>
              </defs>
              <XAxis dataKey="m" />
              <YAxis />
              <Legend />
              <Area
                type="monotone"
                dataKey="rev"
                stroke="#E5E7EB"
                strokeWidth={5}
                fill="url(#revGrad)"
                dot={true}
                isAnimationActive={true}
              />
            </AreaChart>
          </div>
        );
      }
    `;
    const report = reviewRecharts(jsx, { taste: 'saas-dense' });
    const ids = report.findings.map((f) => f.ruleId);
    expect(ids).toEqual(
      expect.arrayContaining([
        'DT003', // smooth monotone
        'DT004', // dots everywhere
        'DT009', // missing unit on YAxis
        'DT011', // raw large numbers (>= 10000 without formatter)
        'DT016', // low contrast #E5E7EB on #FFFFFF
        'DT017', // linearGradient fill
        'DT018', // glow filter
        'DT023', // legend on single series
        'DT026', // strokeWidth 5 > 3
        'DT034', // animation on
      ]),
    );
  });

  it('catches truncated bar baseline, missing barSize cap, and dual Y axes', () => {
    const jsx = `
      <ComposedChart data={[{ q: 'Q1', orders: 120, rate: 4.2 }, { q: 'Q2', orders: 150, rate: 4.8 }]}>
        <XAxis dataKey="q" />
        <YAxis yAxisId="left" domain={[100, 'auto']} label={{ value: 'Orders' }} />
        <YAxis yAxisId="right" orientation="right" unit="%" />
        <Bar yAxisId="left" dataKey="orders" fill="#B65A08" barSize={48} />
        <Line yAxisId="right" dataKey="rate" stroke="#544D61" dot={false} strokeWidth={2} />
      </ComposedChart>
    `;
    const findings = checkRecharts(jsx, { taste: 'saas-dense' });
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('DT008'); // dual axis
    expect(ids).toContain('DT010'); // truncated bar baseline min: 100
    expect(ids).toContain('DT024'); // barSize 48 > 24
  });

  it('catches default Line dots when dot prop is omitted and passes when dot={false}', () => {
    const withDefaultDots = `
      <LineChart data={[{ d: 'Mon', v: 10 }, { d: 'Tue', v: 20 }]}>
        <XAxis dataKey="d" />
        <YAxis unit="orders" />
        <Line type="linear" dataKey="v" stroke="#18181B" strokeWidth={2} />
      </LineChart>
    `;
    expect(checkRecharts(withDefaultDots).some((f) => f.ruleId === 'DT004')).toBe(true);

    const withoutDots = `
      <LineChart data={[{ d: 'Mon', v: 10 }, { d: 'Tue', v: 20 }]}>
        <XAxis dataKey="d" />
        <YAxis unit="orders" />
        <Line type="linear" dataKey="v" stroke="#18181B" strokeWidth={2} dot={false} />
      </LineChart>
    `;
    expect(checkRecharts(withoutDots)).toEqual([]);
  });

  it('enforces vertical taste contracts (saas-exec currency, ops-sre dark ground & SLO line, cn-finance 万/亿)', () => {
    // 1. Clean saas-exec Recharts JSX passes with 100/100
    const cleanSaasExec = `
      export function ArrBrief() {
        return (
          <div style={{ backgroundColor: '#F8F7F4' }}>
            <LineChart data={[{ q: 'Q1', actual: 14.2, plan: 14.0 }, { q: 'Q2', actual: 16.8, plan: 16.0 }]}>
              <XAxis dataKey="q" />
              <YAxis label={{ value: 'ARR ($M)' }} tickFormatter={(v) => \`$\${v}M\`} />
              <Line type="linear" dataKey="actual" stroke="#18181B" strokeWidth={2} dot={false} label />
              <Line type="linear" dataKey="plan" stroke="#64748B" strokeWidth={1.5} strokeDasharray="4 4" dot={false} label />
            </LineChart>
          </div>
        );
      }
    `;
    expect(reviewRecharts(cleanSaasExec, { taste: 'saas-exec' }).score).toBe(100);

    // Missing currency fails DT036 under saas-exec
    const noCurrency = cleanSaasExec
      .replace('ARR ($M)', 'ARR')
      .replace('tickFormatter={(v) => `$${v}M`}', '');
    expect(
      checkRecharts(noCurrency, { taste: 'saas-exec' }).some((f) => f.ruleId === 'DT036'),
    ).toBe(true);

    // 2. Clean ops-sre Recharts JSX with dark ground + ReferenceLine passes with 100/100
    const cleanOpsSre = `
      export function LatencySlo() {
        return (
          <div className="bg-[#0D1117] p-4">
            <LineChart data={[{ t: '00:00', p50: 42, p95: 112, p99: 168 }, { t: '02:00', p50: 46, p95: 128, p99: 186 }]}>
              <XAxis dataKey="t" />
              <YAxis unit="ms" label="Latency (ms)" />
              <ReferenceLine y={200} label="SLO 200ms" stroke="#F43F5E" strokeDasharray="4 4" />
              <Line type="linear" dataKey="p50" stroke="#38BDF8" strokeWidth={1.5} dot={false} label />
              <Line type="linear" dataKey="p95" stroke="#F59E0B" strokeWidth={1.5} dot={false} label />
              <Line type="linear" dataKey="p99" stroke="#F43F5E" strokeWidth={2} dot={false} label />
            </LineChart>
          </div>
        );
      }
    `;
    expect(reviewRecharts(cleanOpsSre, { taste: 'ops-sre' }).score).toBe(100);

    // Removing ReferenceLine triggers DT033; light background triggers DT035 error
    const badOpsSre = cleanOpsSre
      .replace('bg-[#0D1117]', 'bg-white')
      .replace(
        '<ReferenceLine y={200} label="SLO 200ms" stroke="#F43F5E" strokeDasharray="4 4" />',
        '',
      );
    const opsIds = checkRecharts(badOpsSre, { taste: 'ops-sre' }).map((f) => f.ruleId);
    expect(opsIds).toContain('DT033');
    expect(opsIds).toContain('DT035');

    // 3. Clean cn-finance Recharts JSX passes with 100/100; using K formatter triggers DT012
    const cleanCnFinance = `
      <div style={{ backgroundColor: '#F7F6F2' }}>
        <LineChart data={[{ m: '1月', nav: 120, bench: 115 }, { m: '2月', nav: 128, bench: 119 }]}>
          <XAxis dataKey="m" />
          <YAxis label="资产规模 (¥万)" tickFormatter={(v) => \`¥\${v}万\`} />
          <Line type="linear" dataKey="nav" stroke="#1E3A5F" strokeWidth={2} dot={false} label />
          <Line type="linear" dataKey="bench" stroke="#7D6B4F" strokeWidth={1.5} dot={false} label />
        </LineChart>
      </div>
    `;
    expect(reviewRecharts(cleanCnFinance, { taste: 'cn-finance' }).score).toBe(100);

    const wrongUnitCn = cleanCnFinance.replace('¥${v}万', '¥${v}K');
    expect(
      checkRecharts(wrongUnitCn, { taste: 'cn-finance' }).some((f) => f.ruleId === 'DT012'),
    ).toBe(true);
  });

  it('normalizes structured Recharts JSON configs cleanly (clean pass + violation catch)', () => {
    const cleanBar: RechartsChartConfig = {
      chartType: 'BarChart',
      id: 'weekly-orders',
      backgroundColor: '#F4F2EE',
      data: [
        { day: 'Mon', orders: 18 },
        { day: 'Tue', orders: 22 },
      ],
      xAxis: { dataKey: 'day' },
      yAxis: { label: 'Orders', domain: [0, 'auto'] },
      series: [
        {
          type: 'bar',
          dataKey: 'orders',
          fill: '#B65A08',
          maxBarSize: 16,
          isAnimationActive: false,
        },
      ],
    };
    const cleanReport = reviewRecharts(cleanBar, { taste: 'saas-dense' });
    expect(cleanReport.score).toBe(100);
    expect(cleanReport.findings).toEqual([]);
    expect(cleanReport.sourceFormat).toBe('recharts');

    const badBar: RechartsChartConfig = {
      chartType: 'bar',
      backgroundColor: '#FFFFFF',
      legend: true,
      animation: true,
      yAxis: { domain: [50, 'auto'] },
      series: [
        {
          type: 'bar',
          dataKey: 'orders',
          fill: 'url(#barGrad)',
          barSize: 40,
        },
      ],
      gradients: [{ id: 'barGrad', type: 'linear', stops: ['#5470c6', '#91cc75'] }],
    };
    const badIds = checkRecharts(badBar, { taste: 'saas-dense' }).map((f) => f.ruleId);
    expect(badIds).toEqual(
      expect.arrayContaining(['DT009', 'DT010', 'DT017', 'DT023', 'DT024', 'DT034']),
    );
  });

  it('checks multi-chart JSX pages against taste chart caps and throws on invalid input', () => {
    const twoCharts = `
      <div style={{ backgroundColor: '#F7F4EF' }}>
        <BarChart data={[{ q: 'Q1', v: 10 }]}>
          <XAxis dataKey="q" />
          <YAxis label="NRR" />
          <Bar dataKey="v" fill="#1C1917" barSize={16} />
        </BarChart>
        <BarChart data={[{ q: 'Q2', v: 12 }]}>
          <XAxis dataKey="q" />
          <YAxis label="NRR" />
          <Bar dataKey="v" fill="#1C1917" barSize={16} />
        </BarChart>
      </div>
    `;
    const facts = extractFromRecharts(twoCharts);
    expect(facts.charts).toHaveLength(2);
    expect(
      checkRecharts(twoCharts, { taste: 'exec-brief' }).some((f) => f.ruleId === 'DT031'),
    ).toBe(true);
    expect(() => extractFromRecharts({} as RechartsChartConfig)).toThrow(/Recharts/);
  });
});
