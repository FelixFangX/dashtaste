import type { PageFacts } from './types.js';
/** Runs in the page without closures over the host process. */
export function extractInPage(domOnly = false): PageFacts {
  const facts: PageFacts = {
    charts: [],
    texts: [],
    gradients: [],
    shadows: [],
    kpis: [],
    deltas: [],
    emojis: [],
    helpers: [],
  };
  const selector = (el: Element): string => {
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts: string[] = [];
    let node: Element | null = el;
    while (node && node !== document.documentElement) {
      const parent: Element | null = node.parentElement;
      parts.unshift(
        `${node.tagName.toLowerCase()}:nth-child(${parent ? [...parent.children].indexOf(node) + 1 : 1})`,
      );
      node = parent;
    }
    return parts.join(' > ');
  };
  // Composite transparent ancestor backgrounds over the browser canvas.
  const compositeBackground = (el: Element): string => {
    const layers: number[][] = [];
    let node: Element | null = el;
    while (node) {
      const c = getComputedStyle(node)
        .backgroundColor.match(/[\d.]+/g)
        ?.map(Number);
      if (c) {
        layers.push([c[0], c[1], c[2], c[3] ?? 1]);
        if ((c[3] ?? 1) >= 1) break;
      }
      node = node.parentElement;
    }
    let out = [255, 255, 255];
    for (const l of layers.reverse()) out = out.map((v, i) => l[i] * l[3] + v * (1 - l[3]));
    return `rgb(${out.map(Math.round).join(', ')})`;
  };
  const ownText = (el: Element) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent ?? '')
      .join(' ')
      .trim();
  for (const el of document.querySelectorAll('*')) {
    const style = getComputedStyle(el);
    if (
      ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number(style.opacity) === 0 ||
      !el.getClientRects().length
    )
      continue;
    const path = selector(el),
      text = ownText(el),
      fontSize = parseFloat(style.fontSize);
    // Text facts carry computed foreground, composited background, and size.
    if (text)
      facts.texts!.push({
        selector: path,
        text,
        color: style.color,
        background: compositeBackground(el),
        fontSize,
        fontWeight: style.fontWeight === 'bold' ? 700 : parseInt(style.fontWeight) || 400,
        fontVariantNumeric: style.fontVariantNumeric,
        fontFeatureSettings: style.fontFeatureSettings,
      });
    // Decoration facts include CSS gradients and shadows.
    if (/gradient\(/.test(style.backgroundImage))
      facts.gradients!.push({ selector: path, background: style.backgroundImage });
    if (style.boxShadow !== 'none' || style.textShadow !== 'none')
      facts.shadows!.push({
        selector: path,
        boxShadow: style.boxShadow,
        textShadow: style.textShadow,
      });
    // KPI and delta facts support explicit data attributes and visible-value heuristics.
    if (
      el.hasAttribute('data-kpi') ||
      (fontSize >= 22 &&
        !el.closest('[data-ranking]') &&
        /^[\s+−\-\d,.%KMB万亿¥$€]+$/.test(text) &&
        /\d/.test(text))
    )
      facts.kpis!.push({
        selector: path,
        text: text || el.textContent?.trim() || '',
        color: style.color,
        background: compositeBackground(el),
        fontSize,
        fontVariantNumeric: style.fontVariantNumeric,
        fontFeatureSettings: style.fontFeatureSettings,
      });
    if (el.hasAttribute('data-delta') || /[▲▼↑↓]|[+\-]\s*\d+(?:\.\d+)?%/.test(text)) {
      const direction = el.getAttribute('data-direction');
      const polarity = el.closest('[data-polarity]')?.getAttribute('data-polarity');
      facts.deltas!.push({
        selector: path,
        text: text || el.textContent?.trim() || '',
        color: style.color,
        ...(polarity === 'higher-is-better' || polarity === 'lower-is-better' ? { polarity } : {}),
        ...(['up', 'down', 'flat'].includes(direction ?? '')
          ? { direction: direction as 'up' | 'down' | 'flat' }
          : {}),
      });
    }
    // Emoji facts are limited to headings, labels, KPIs, and rankings.
    if (
      /\p{Extended_Pictographic}/u.test(text) &&
      el.closest('h1,h2,h3,h4,h5,h6,label,[data-kpi-label],[data-ranking],[data-kpi]')
    )
      facts.emojis!.push({ selector: path, text });
  }
  // Helper captions under KPIs are the AI-default explanatory sentences.
  const helperBoilerplate =
    /^(trending|visitors for|this chart|showing |shows |compared to|compared with|steady growth|up this month|down this month|本图|该图|此图|显示了|展示了|本月持续|较上月|环比说明)/i;
  const looksLikeHelper = (value: string): boolean => {
    const text = value.trim();
    if (!text) return false;
    if (helperBoilerplate.test(text)) return true;
    const words = text.split(/\s+/).filter(Boolean);
    if (
      /[.。]$/.test(text) &&
      (words.length >= 4 || (/[\u3400-\u9fff]/.test(text) && text.length >= 8))
    )
      return true;
    return words.length >= 5;
  };
  for (const el of document.querySelectorAll('[data-kpi-helper], .kpi, [data-kpi-row]')) {
    const targets = el.hasAttribute('data-kpi-helper')
      ? [el]
      : [...el.querySelectorAll('[data-kpi-helper], p, span, small, div')].filter(
          (node) =>
            !node.hasAttribute('data-kpi') &&
            !node.hasAttribute('data-delta') &&
            !node.hasAttribute('data-kpi-label') &&
            node.tagName !== 'LABEL' &&
            !node.querySelector('[data-kpi], [data-delta]'),
        );
    for (const node of targets) {
      const style = getComputedStyle(node);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        Number(style.opacity) === 0 ||
        !node.getClientRects().length
      )
        continue;
      const text =
        ownText(node) ||
        (node.hasAttribute('data-kpi-helper') ? node.textContent?.trim() || '' : '');
      if (!text) continue;
      if (!node.hasAttribute('data-kpi-helper') && !looksLikeHelper(text)) continue;
      const path = selector(node);
      if (facts.helpers!.some((entry) => entry.selector === path)) continue;
      facts.helpers!.push({ selector: path, text });
    }
  }
  // Chart facts preserve the live ECharts option for each mounted chart.
  const echarts = (
    window as unknown as {
      echarts?: {
        getInstanceByDom: (el: Element) =>
          | {
              getOption: () => Record<string, unknown>;
              getModel?: () => {
                getComponent: (
                  type: string,
                  index: number,
                ) => { axis?: { getViewLabels: () => { formattedLabel: string }[] } } | undefined;
              };
            }
          | undefined;
      };
    }
  ).echarts;
  if (!domOnly && echarts)
    for (const el of document.querySelectorAll('[_echarts_instance_]')) {
      const instance = echarts.getInstanceByDom(el);
      if (instance) {
        // Browser transports discard functions. Preserve formatter presence without executing
        // user callbacks or sending executable code across the extraction boundary.
        const option = JSON.parse(
          JSON.stringify(instance.getOption(), (_key, value: unknown) =>
            typeof value === 'function' ? '[function]' : value,
          ),
        );
        for (const type of ['xAxis', 'yAxis']) {
          const axes = option[type];
          if (Array.isArray(axes))
            axes.forEach((axis, index) => {
              axis.renderedTickLabels =
                instance
                  .getModel?.()
                  .getComponent(type, index)
                  ?.axis?.getViewLabels()
                  .map((label) => label.formattedLabel) ?? [];
            });
        }
        // ECharts 6 returns singleton components as arrays, including tooltip.
        if (Array.isArray(option.tooltip)) option.tooltip = option.tooltip[0];
        facts.charts.push({ id: el.id || selector(el), option });
      }
    }
  // Page facts provide the background and optional delta convention.
  facts.page = {
    background: compositeBackground(document.body),
    ...(document.documentElement.dataset.deltaColors === 'red-up' ||
    document.documentElement.dataset.deltaColors === 'green-up' ||
    document.documentElement.dataset.deltaColors === 'by-polarity'
      ? { deltaColors: document.documentElement.dataset.deltaColors }
      : {}),
  };
  return facts;
}
