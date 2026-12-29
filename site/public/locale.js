export const copy = {
  skip: ['Skip to content', '跳至正文'],
  navTools: ['Tools', '工具'],
  navProjects: ['Projects', '项目'],
  navNotes: ['Notes', '随笔'],
  navHome: ['Home ↗', '主页 ↗'],
  copy0: ['Try check', '在线检查'],
  copy1: ['Use with your agent ↗', '接入你的 Agent ↗'],
  copy2: ['Nine dashboard schools', '9 套看板规范'],
  copy3: [
    'Pick a taste.<br>Not a <em>palette.</em>',
    '选一套视觉规范，<br>而非一块<em>色板</em>。',
  ],
  copy4: [
    'Agents ship the same default rainbow charts everywhere. Nine tastes for ECharts and Recharts.',
    '别让 Agent 把同一套彩虹配色套在所有看板上。9 套场景规范，支持 ECharts 与 Recharts。',
  ],
  copy5: [
    'Try a taste <span aria-hidden="true">↗</span>',
    '浏览规范 <span aria-hidden="true">↗</span>',
  ],
  studyLabel: ['Live study', '实时对照'],
  knobSeries: ['Series', '系列数'],
  knobNotes: ['Annotations', '标注数'],
  knobCharts: ['Charts', '图表数'],
  studyBefore: ['Before · rainbow', '调整前 · 默认彩虹配色'],
  studyAfter: ['After', '调整后'],
  copy6: ['Open dashboard ↗', '打开完整看板 ↗'],
  copy7: ['Before', '调整前'],
  copy8: ['After', '调整后'],
  copy9: ['Try it here', '在线检查'],
  copy10: ['A second eye for your charts.', '先替图表过一遍眼。'],
  copy11: [
    'ECharts JSON or Recharts JSX in. Actionable fixes out.<br>Runs locally in your browser.',
    '贴入 ECharts JSON 或 Recharts JSX，查看可优化项。<br>检查全程在浏览器本地完成。',
  ],
  copy12: ['ECharts options', 'ECharts 配置'],
  copy13: ['Load sample ↺', '载入示例 ↺'],
  copy14: ['Taste ', '规范 '],
  copy15: ['saas-dense', 'saas-dense'],
  copy16: ['cn-ecommerce', 'cn-ecommerce'],
  copy17: ['Loading engine…', '正在加载检查引擎…'],
  copy18: ['Check results', '检查结果'],
  copy19: ['Ready', '就绪'],
  copy20: ['Every detail earns its place.', '每一处细节，都应有其依据。'],
  copy21: [
    'Run the sample, or paste your own ECharts JSON / Recharts JSX.',
    '可直接运行示例，或贴入你的 ECharts JSON / Recharts JSX。',
  ],
  copy22: [
    'Enable JavaScript to run the browser check. You can also use the CLI below.',
    '启用 JavaScript 即可在浏览器中检查，也可使用下方命令行工具。',
  ],
  copy23: ['Take it with you', '接入工作流'],
  copy24: ['Better taste.<br>In your workflow.', '把视觉规范，<br>带进日常工作流。'],
  copy25: [
    'Style skills for your agent.<br>A check for the dashboard it builds.',
    '给 Agent 一套可执行的视觉规范，<br>给它产出的看板一道自动复核。',
  ],
  copy26: ['01 / Add the skill', '01 / 安装规范 Skill'],
  copy27: ['02 / Check your dashboard', '02 / 检查 ECharts 看板'],
  copy28: ['Built for charts worth reading.', '为经得起细读的图表而作。'],
  copy29: ['Web maps: maptaste ↗', '地图制图规范：maptaste ↗'],
  copy30: ['03 / Audit Recharts JSX (zero dependencies)', '03 / 检查 Recharts JSX（零依赖）'],
};

export const tasteCopy = {
  'saas-dense': ['B2B 指标看板', '7 日趋势 · ≤8 张图 · ≤3 条系列'],
  'exec-brief': ['管理层简报', '核心数字 · 单图 · ≤3 项指标'],
  'ops-wall': ['运维监控墙', '状态矩阵 · 深色底 · 禁用动效'],
  'cn-ecommerce': ['电商 GMV 与漏斗', '递减漏斗 · 万/亿 · 红涨绿跌'],
  'global-marketplace': ['跨境留存与多币种', '留存曲线 · USD / EUR · ≤2 条系列'],
  'editorial-data': ['叙事型数据图表', '关键批注 · ≤2 张图 · 单色相'],
  'saas-exec': ['财务经营简报', 'ARR 对照计划 · $M · ≤3 张图'],
  'ops-sre': ['延迟与 SLO 监控', 'p50 / p95 / p99 · SLO 标线 · 深色底'],
  'cn-finance': ['证券与财富管理', '¥ 万/亿 · 红涨绿跌 · ≤2 条系列'],
};

export const ruleCopy = [
  ['使用了默认配色', '为图表明确设置规范中的配色。'],
  ['分类颜色过多', '使用规范配色，将次要分类归并为“其他”。'],
  ['平滑曲线可能暗示不存在的数据', '使用直线段：smooth: false。'],
  ['数据点标记过多', '不超过 31 个点时使用不大于 5px 的标记，或设置 showSymbol: false。'],
  ['饼图分块过多', '改用横向条形图，或将小项归并为“其他”。'],
  ['饼图使用过多或圆环过厚', '优先使用横向条形图，圆环内外半径比不超过 0.75。'],
  ['立体效果影响比较', '使用平面图表。'],
  ['多条数值轴影响比较', '使用同一数值轴，或拆成对齐的小图。'],
  ['数值缺少单位', '在轴名称、刻度或格式配置中标明单位。'],
  ['条形图数值轴未从零开始', '设置 min: 0 和 scale: false。'],
  ['大数值未做简写', '中文规范使用万、亿，全球规范使用 K、M。'],
  ['数值单位与规范不一致', '中文规范统一使用万、亿，全球规范统一使用 K、M、B。'],
  ['涨跌颜色不符合约定', '全页统一涨跌配色，并区分指标是越高越好还是越低越好。'],
  ['仅用颜色表达涨跌', '补充 ▲/▼ 或明确的正负号。'],
  ['文字对比度不足', '提高文字与背景的对比度。'],
  ['线条对比度不足', '浅色背景上加深线条，深色背景上提亮线条。'],
  ['渐变装饰影响阅读', '使用纯色背景与填充。'],
  ['发光效果影响阅读', '去掉发光，改用细边框。'],
  ['关键指标过多', '首屏只保留核心指标。'],
  ['关键指标颜色过多', '数值使用正文色，强调色留给涨跌变化。'],
  ['表情符号干扰阅读', '标题使用纯文字，排名使用数字。'],
  ['中文字号过小', '中文字号至少为 12px。'],
  ['单组数据无需图例', '隐藏图例，或直接标注数据系列。'],
  ['条形宽度未限制', '设置 barMaxWidth 不超过 24，大屏不超过 32。'],
  ['多条曲线应直接标注', '隐藏图例，在曲线末端标注系列名称。'],
  ['线条粗细不合适', '主线使用 2px，对比线使用 1.5px。'],
  ['指标数字宽度不一致', '设置 font-variant-numeric: tabular-nums。'],
  ['主要指标不够突出', '主要指标字号至少为其他指标中位数的 1.6 倍。'],
  ['说明文字重复了图表已有信息', '删去重复说明，只保留指标名称与数值。'],
  ['使用了彩虹配色', '改用当前规范的分类色板，将次要分类归并为“其他”。'],
  ['图表数量超出规范上限', '精简图表数量，使其不超过当前规范上限。'],
  ['系列数量超出规范上限', '拆分为小多图，或缩减至当前规范允许的系列数。'],
  ['标注数量不在规范范围内', '调整标注数量，使其落在当前规范建议范围内。'],
  ['开了动画', '设置 animation: false。'],
  ['背景明度与规范底色不符', '改用当前规范的底色，或切换至底色匹配的规范。'],
  ['数值轴缺少货币标识', '在轴名称中注明货币符号或代码，如 $、€、£、¥。'],
  ['漏斗数量或排序不符合规范', '控制漏斗数量在上限内，并将各阶段按从高到低排列。'],
  ['颜色数量超出规范上限', '将颜色数量控制在当前规范上限内，次要分类归并为“其他”。'],
];

/** English is the stable identifier. Chinese is display copy. Rule ids and names stay as-is. */
export const basisCopy = {
  constraint: '约束',
  heuristic: '建议',
  taste: '品味',
};

export const emptyChartsNote = [
  'No charts reviewed. The score is not a quality verdict.',
  '未检出任何图表。100 分不代表视觉质量达标。',
];

const groundCopy = { dark: '深色', paper: '纸色' };

/** Keep taste ids and numbers. Fall back to the static row when the English message is the short form. */
export function zhMessage(finding) {
  const message = finding.message;
  let match = message.match(/^([\w-]+) allows (\d+) charts?; this page has (\d+)$/);
  if (match) return `${match[1]} 单页最多 ${match[2]} 张图，当前有 ${match[3]} 张`;
  match = message.match(/^([\w-]+) allows (\d+) series on a chart; this chart has (\d+)$/);
  if (match) return `${match[1]} 单图最多 ${match[2]} 条系列，当前有 ${match[3]} 条`;
  match = message.match(/^([\w-]+) allows (\d+)[–-](\d+) story annotations; this page has (\d+)$/);
  if (match) return `${match[1]} 建议保留 ${match[2]}–${match[3]} 处标注，当前有 ${match[4]} 处`;
  match = message.match(/^([\w-]+) ground is (\w+); background luminance is ([\d.]+)$/);
  if (match)
    return `${match[1]} 要求${groundCopy[match[2]] ?? match[2]}底色，当前背景亮度为 ${match[3]}`;
  match = message.match(/^([\w-]+) allows (\d+) funnels; this page has (\d+)$/);
  if (match) return `${match[1]} 最多 ${match[2]} 个漏斗，当前有 ${match[3]} 个`;
  match = message.match(/^([\w-]+) allows (\d+) colours and (\d+) hue buckets$/);
  if (match) return `${match[1]} 最多使用 ${match[2]} 种颜色、${match[3]} 个色相段`;
  const row = ruleCopy[Number(String(finding.ruleId).slice(2)) - 1];
  return row ? row[0] : message;
}

export function zhFix(finding) {
  const row = ruleCopy[Number(String(finding.ruleId).slice(2)) - 1];
  return row ? row[1] : finding.fix;
}
