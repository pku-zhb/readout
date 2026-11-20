import { BUILD_ID } from "./build-info";
import { ensureBuiltinsRegistered } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";

export interface ShowcaseOptions {
  /** Theme id in frontmatter. Default `light`. */
  theme?: string;
}

/** Crisp, self-contained inline SVG diagram so `block:image` renders offline with zero external dependencies. */
function makeSpecimenSvgDataUrl(): string {
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 220" width="960" height="220">`,
    `<rect width="960" height="220" rx="6" fill="#F8FAFC" stroke="#CBD5E1"/>`,
    `<g font-family="Inter, PingFang SC, sans-serif" text-anchor="middle">`,
    `<rect x="36" y="54" width="180" height="112" rx="4" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="1.5"/>`,
    `<text x="126" y="98" font-size="14" font-weight="700" fill="#0B1F3A">Markdown + YAML</text>`,
    `<text x="126" y="124" font-size="12" fill="#64748B">@layout / block / chart</text>`,
    `<path d="M224 110 L276 110" stroke="#94A3B8" stroke-width="2" marker-end="url(#a)"/>`,
    `<rect x="284" y="54" width="180" height="112" rx="4" fill="#FFFFFF" stroke="#1E40AF" stroke-width="1.5"/>`,
    `<text x="374" y="98" font-size="14" font-weight="700" fill="#1E40AF">Core Compiler</text>`,
    `<text x="374" y="124" font-size="12" fill="#64748B">Registries &amp; Themes</text>`,
    `<path d="M472 110 L524 110" stroke="#94A3B8" stroke-width="2" marker-end="url(#a)"/>`,
    `<rect x="532" y="54" width="180" height="112" rx="4" fill="#FFFFFF" stroke="#0F766E" stroke-width="1.5"/>`,
    `<text x="622" y="98" font-size="14" font-weight="700" fill="#0F766E">1280×720 Canvas</text>`,
    `<text x="622" y="124" font-size="12" fill="#64748B">Plotly + Auto-Fit</text>`,
    `<path d="M720 110 L768 110" stroke="#94A3B8" stroke-width="2" marker-end="url(#a)"/>`,
    `<rect x="776" y="54" width="148" height="112" rx="4" fill="#0B1F3A"/>`,
    `<text x="850" y="98" font-size="14" font-weight="700" fill="#FFFFFF">Outputs</text>`,
    `<text x="850" y="124" font-size="12" fill="#CBD5E1">Obsidian · Web · PDF</text>`,
    `</g>`,
    `<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L9 5 L0 9 Z" fill="#94A3B8"/></marker></defs>`,
    `</svg>`,
  ].join("");
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

/**
 * Automatically generate a complete Readout Style Showcase Markdown note covering every
 * registered theme, layout, block, chart, Markdown primitive, table modifier, and directive.
 *
 * Driven directly from the live registries so newly registered components appear automatically.
 */
export function generateShowcaseReadout(opts: ShowcaseOptions = {}): string {
  ensureBuiltinsRegistered();
  const themeId = opts.theme && ThemeRegistry.has(opts.theme) ? opts.theme : "light";
  const themes = ThemeRegistry.list();
  const layouts = LayoutRegistry.list();
  const blocks = BlockRegistry.list();
  const charts = ChartRegistry.list();

  const today = new Date().toISOString().slice(0, 10);
  const coveredLayouts = new Set<string>([
    "cover",
    "section",
    "text-2col",
    "split-56-44",
    "single",
    "asym-flow",
    "pillars-3",
    "pillars-4",
    "bento-2x2",
    "top-bottom",
    "split-50-50",
    "split-60-40",
    "split-40-60",
  ]);
  const coveredBlocks = new Set<string>([
    "cover",
    "section",
    "analysis",
    "qa",
    "callout",
    "kpis",
    "kv",
    "flow",
    "pillar",
    "barlist",
    "catbar",
    "matrix",
    "vs",
    "image",
    "signposts",
  ]);
  const coveredCharts = new Set<string>([
    "waterfall",
    "dual-axis",
    "stacked-combo",
    "hbar",
    "bar",
    "line",
    "football-field",
    "scenario-fan",
    "scatter",
    "heatmap",
    "plotly",
  ]);

  const pages: string[] = [];

  // P1: Cover
  pages.push(`@layout: cover

\`\`\`block:cover
kicker: READOUT STYLE SPECIMEN · ${themes.map((t) => t.id.toUpperCase()).join(" / ")}
date: "${today}"
title: Readout 全样式自动预览样例
subtitle: 单文件集成全部内置版式、文字组件、表格修饰、原生图表与语义配色，可在工具栏一键切换 light / dark 主题检视。
summary: 本文件由 Readout 样式引擎直接读取当前注册表自动生成（${themes.length} 套主题 · ${layouts.length} 种版式 · ${blocks.length} 种块组件 · ${charts.length} 种图表）。每一页顶栏均标注对应的 @layout 与组件名，便于逐项挑选、对比和微调视觉细节。
kpis:
  - { label: 内置主题, value: "${themes.length} 套", delta: "${themes.map((t) => t.id).join(" / ")}", tone: em }
  - { label: 注册版式, value: "${layouts.length} 种", delta: "含双栏阅读 text-2col", tone: pos }
  - { label: 结构块组件, value: "${blocks.length} 种", delta: "含 analysis / qa / pillar", tone: neutral }
  - { label: 原生图表, value: "${charts.length} 种", delta: "支持 notes 批注与上下分层", tone: warn }
meta:
  - [引擎构建, "${BUILD_ID}"]
  - [主题切换, "点击右上角主题下拉框实时预览 light / dark，无需修改源码"]
\`\`\``);

  // P2: Section divider
  pages.push(`@layout: section

\`\`\`block:section
number: SECTION 01 · LAYOUT = section / BLOCK = section
title: 章节过渡页样式（Section Divider）
subtitle: 左侧强调色竖条 + 顶部编号 + 大标题与副标题 + 底部 2–4 列路线图摘要条。
points:
  - [01 · 文字与排版, "text-2col · Markdown · analysis · qa · callout"]
  - [02 · 表格与指标, "single · asym-flow · pillars-3/4 · bento-2x2"]
  - [03 · 图表全集, "11 种内置 Plotly 图表与 notes 批注"]
  - [04 · 注册表总览, "自动同步新增组件与全部主题 token"]
\`\`\``);

  // P3: text-2col + Markdown typography + inline syntax + block:analysis
  pages.push(`@layout: text-2col
@tracker: 01 · 文字排版 | @layout: text-2col · Markdown · block:analysis
@subtitle: 正文默认 15px / 1.62 行高，中缝细线分隔双栏，适合纯论述、深度分析与纪要摘录
@takeaway[em|结论条示例]: @takeaway 支持 neutral / em / pos / neg / warn 五种左侧语义色条，可省略标签或自定义标签。
@source: 左侧页脚（原文直出，无强制前缀） | 右侧页脚标注

## 正文排版、行内语法与 block:analysis 样式对照

### 三级标题（Markdown Headings）

普通段落采用 15px 字体与 1.62 行高，强调数字可用 **加粗等宽数字 +24.6%** 或行内数字标记 [num:$14.5/GB]，配合 *斜体* 与 \`行内代码\` 保持阅读节奏克制清晰。

行内语义徽章：[pos:pos 正向] [neg:neg 负向] [warn:warn 提示] [em:em 强调] [navy:navy 深色]，并支持外链 [Readout Repo](https://github.com/pku-zhb/readout) 与内部双链 [[Readout 样式参考|双向链接预览]]。

- 无序列表项一：与段落保持舒适垂直呼吸感，适合列举要点
- 无序列表项二：数字对齐采用 tabular-nums，纵向扫读不抖动

1. 有序列表项一：用于步骤推演或优先级排序
2. 有序列表项二：单层列表结构，避免深层缩进造成版面碎裂

> Markdown 引用块（Blockquote）：浅底色配左侧细线，用于摘录管理层原话或关键定义。

+++

\`\`\`block:analysis
title: block:analysis（细线分隔分析条目）
unit: head + body
items:
  - head: 1. 标题与正文层级分明
    body: 每条分析由加粗的 **head** 导语和自由段落 **body** 组成，条目间仅以 1px 细线分隔，不加彩色底纹框。
  - head: 2. 文本与数据自然融合
    body: 正文中可直接使用 [num:+18.4%]、**$32.6B** 或 [pos:验证通过] 等行内元素，把数字放回因果逻辑里，而不是孤立罗列。
  - head: 3. 溢出自动适配保护
    body: 当文字或表格超过 720px 画布时，引擎会先温和缩字至可读底线（12.5px），仍超出则自动拆分至续页并保留页眉页脚。
\`\`\``);

  // P4: split-56-44 + block:qa + block:callout tones
  pages.push(`@layout: split-56-44
@tracker: 02 · 问答与提示框 | @layout: split-56-44 · block:qa · block:callout
@takeaway[neg]: 不带自定义标签的 @takeaway[neg] 样式：仅保留左侧红色细线，不强制注入任何默认中文标签。
@source: 样式样例 · 问答与 Callout 语义色对照

## block:qa 问答摘录与 block:callout 四种语义边框

\`\`\`block:qa
title: block:qa（电话会 / 专家访谈问答）
unit: who + q + a + note
items:
  - who: 卖方分析师 A
    q: 新版视觉体系为什么移除大面积彩色底纹卡片？
    a: 过多红绿黄底块会抢夺注意力并造成「看板噪音」；改用左侧细线与文字语义色后，页面重心回归标题、图表与论证本身。
    note: 核查批注（note）：浅灰色缩进小字，适合写交叉校验或未正面回应提示。
  - who: 机构研究员 B
    q: 指标卡的先名后值（label-first）如何兼顾旧笔记？
    a: 渲染器同时兼容新版对象格式与旧版数组元组，所有存量 Readout 无需改写即可自动获得先名后值效果。
  - who: 系统说明
    q: block:qa 溢出单页时会怎样？
    a: 自动续页引擎会按条目边界将尾部问答平稳切到 P(2/2)，不会把一条问答截断在两页之间。
\`\`\`

+++

\`\`\`block:callout
tag: NEUTRAL / EM
title: "默认与强调提示框（tone: em）"
tone: em
body: 浅中性底面搭配左侧细线，用于方法论说明、口径备注或核心结论摘要。
source: "[[口径说明文档]]"
\`\`\`

\`\`\`block:callout
tag: POSITIVE
title: "正向验证提示框（tone: pos）"
tone: pos
bullets:
  - 支持 body 段落或 bullets 列表混排
  - 保留浅底色，仅左侧细线与顶部 tag 着色
\`\`\`

\`\`\`block:callout
tag: WARNING / NEGATIVE
title: "风险与警示提示框（tone: neg）"
tone: neg
body: 适合放证伪条件、估值下行假设或审计异常提示。
\`\`\``);

  // P5: single + Full GFM Table showcase
  pages.push(`@layout: single
@tracker: 03 · 表格系统 | @layout: single · GFM Table 全修饰符
@subtitle: 支持 [span:N] 分组表头、[w:XX%] 固定列宽、[wrap] 自动换行、五类行修饰符与 ^ 表后脚注
@takeaway[pos|表格规范]: 表格默认首列左对齐、数值列右对齐；超过单页高度时自动续页并重复 thead 表头。
@source: 样式样例 · 表格修饰符全覆盖 | 单位：示范口径

## 机构级表格：分组表头、列宽换行、行状态色与脚注

| | [span:2] 历史实绩（Actual） | [span:2] 预测区间（Estimate） | |
| [w:24% wrap] 指标与行修饰符 | [w:12%] FY25A | [w:12%] FY26A | [w:12%] FY27E | [w:12%] FY28E | [w:28% wrap] 备注与自动换行说明（[wrap]） |
| :--- | ---: | ---: | ---: | ---: | :--- |
| [group] 分组行（[group] 独立占满整行） | | | | | |
| 常规数据行（Standard Row） | $102.4B | $128.6B | $156.0B | $184.5B | 数值默认等宽右对齐，长备注在 wrap 列内自动换行 |
| [muted] 弱化附注行（[muted] YoY %） | +18.2% | +25.6% | +21.3% | +18.3% | 浅灰小字，适合放在主指标下方展示增速或占比 |
| [pos] 正向高亮行（[pos] 利润率） | 24.1% | 27.8% | 30.2% | 31.5% | [pos:超预期] 浅绿底纹 + 深绿加粗文字 |
| [alert] 警示高亮行（[alert] 自由现金流） | $14.2B | -$8.5B | -$12.0B | $19.4B | [neg:资本开支峰值] 浅红底纹 + 深红文字 |
| [total] 合计行（[total] 顶部加粗分隔线） | $102.4B | $128.6B | $156.0B | $184.5B | 表底收口线自动匹配主题主色 |
^ 注 1：表格下方紧接 \`^ \` 开头行自动渲染为表后脚注（.ro-table-note），支持多行与行内 Markdown。
^ 注 2：单元格内 \`|\` 在 \`[[target|alias]]\` 双链中无需转义；普通竖线使用 \`\\|\`。`);

  // P6: asym-flow + block:kpis + block:kv + block:flow
  pages.push(`@layout: asym-flow
@tracker: 04 · 指标与传导链 | @layout: asym-flow · block:kpis · block:kv · block:flow
@subtitle: 上左 61.5% + 上右 36% + 下方通栏（1184px），适合「指标/图表 + 参数账本 + 传导公式」组合
@source: 样式样例 · 先名后值卡片与传导条

## 先名后值指标卡（kpis）、参数账本（kv）与传导公式（flow）

\`\`\`block:kpis
cols: 2
items:
  - { label: "中性指标（tone: neutral）", value: "2,715.2 亿", delta: "同比 +10.2% · 无彩色底纹", tone: neutral }
  - { label: "正向指标（tone: pos）", value: "+67.0%", delta: "连续 10 季提速 · 仅细线与增量着色", tone: pos }
  - { label: "警示指标（tone: warn）", value: "119.8%", delta: "高于 2018 历史前高 100.9%", tone: warn }
  - { label: "负向指标（tone: neg）", value: "-344.7 亿", delta: "单季自由现金流净流出", tone: neg }
\`\`\`

+++

\`\`\`block:kv
title: block:kv（键值参数账本）
unit: 含可选顶部 KPI
kpiLabel: 账本顶部先名后值指标
kpi: "14.7x"
kpiSub: "扣净现金年化 P/E · tone: em"
kpiTone: em
rows:
  - [默认中性行, "100.0 亿元"]
  - [正向语义值, "+24.5% YoY", pos]
  - [强调语义值, "主航道占比 49%", em]
  - [警示语义值, "库存天数 131 天", warn]
  - [负向语义值, "-4.2pp 同比收窄", neg]
\`\`\`

+++

\`\`\`block:flow
title: block:flow（横向节点与运算符传导条）
steps:
  - [388.5 亿, 核心主业利润, pos]
  - "+"
  - [88.4 亿, 新增长引擎, em]
  - "-"
  - [105.0 亿, 研发投入, warn]
  - "="
  - [371.9 亿, 合并经营利润, neutral]
  - "➔"
  - [估值重估, 触发条件, neg]
\`\`\``);

  // P7: pillars-3 + block:pillar (all 3 variants)
  pages.push(`@layout: pillars-3
@tracker: 05 · 三栏卡片 | @layout: pillars-3 · block:pillar 三种组合形态
@subtitle: block:pillar 现支持纯文本（无 KPI）、指标+文本、指标+键值行三种形态，按内容需要自由省略字段
@takeaway[warn|版式提示]: 每一栏宽度 381px（~25 字/行），适合 3 个并列维度；无需强凑 4 栏。
@source: 样式样例 · pillars-3

## block:pillar 支持纯论述、指标+正文、指标+账本三种形态

\`\`\`block:pillar
tag: 形态 A · 纯文本（省略 kpi）
tone: em
title: 无需大数字的纯逻辑阐述栏
body: 当某个维度核心是机制变化或定性判断时，可直接省略 \`kpi\` 与 \`rows\`，只保留顶部细线、标题与 14px 舒适正文段落。这样既保留三栏并列的结构感，又避免为了填格子硬造一个无意义的指标数字。
\`\`\`

+++

\`\`\`block:pillar
tag: 形态 B · 先名后值指标 + 正文
tone: pos
title: 指标锚定配完整因果解释
kpiLabel: 核心业务利润率（FY27Q2）
kpi: "14.5%"
kpiSub: 同比扩张 +4.5pp
body: 顶部先写指标名称，中间放克制深色数值，底部放同比变化；紧接着用两三句话讲清驱动来源与可持续性边界，读者一眼就能看懂数字背后的含义。
\`\`\`

+++

\`\`\`block:pillar
tag: 形态 C · 指标 + 键值行账本
tone: neg
title: 紧凑多字段核对卡片
kpiLabel: 资本开支强度（Capex/COGS）
kpi: "119.8%"
kpiSub: 创 30 年历史极值
rows:
  - [单季 Capex, "$12.4B", em]
  - [存货天数 DOI, "116 天", pos]
  - [远期风险, "28E 产能放量", neg]
  - [跟踪频率, "按季复核", warn]
\`\`\``);

  // P8: pillars-4
  pages.push(`@layout: pillars-4
@tracker: 06 · 四窄栏版式 | @layout: pillars-4（每栏 284px）
@subtitle: 四等分窄栏（~18 字/行），仅在确有四个平行短维度时使用；4 槽位缺省版式已改为更宽松的 bento-2x2
@source: 样式样例 · pillars-4 窄栏密度参照

## @layout: pillars-4 四列窄栏与顶部四色细线对照

\`\`\`block:pillar
tag: 01 · TONE = EM
tone: em
title: 蓝线强调栏
kpiLabel: 指标名称 A
kpi: "79.2%"
kpiSub: +22.0pp vs 前高
rows:
  - [口径, 合并报表]
  - [状态, 景气高位, em]
\`\`\`

+++

\`\`\`block:pillar
tag: 02 · TONE = POS
tone: pos
title: 绿线正向栏
kpiLabel: 指标名称 B
kpi: "+64.0%"
kpiSub: 连续十季加速
rows:
  - [口径, 外部收入]
  - [状态, 超预期, pos]
\`\`\`

+++

\`\`\`block:pillar
tag: 03 · TONE = WARN
tone: warn
title: 琥珀提示栏
kpiLabel: 指标名称 C
kpi: "30%–45%"
kpiSub: 明年指引区间
rows:
  - [口径, 管理层指引]
  - [状态, 换挡窗口, warn]
\`\`\`

+++

\`\`\`block:pillar
tag: 04 · TONE = NEG
tone: neg
title: 红线风险栏
kpiLabel: 指标名称 D
kpi: "-21.6%"
kpiSub: 物理供给缺口
rows:
  - [口径, 27E 模型]
  - [状态, 供给硬约束, neg]
\`\`\``);

  // P9: bento-2x2 + barlist + catbar + matrix + vs
  pages.push(`@layout: bento-2x2
@tracker: 07 · 四宫格与对比块 | @layout: bento-2x2 · barlist · catbar · matrix · vs
@subtitle: 2×2 四宫格（每格 580×222px），也是 4 槽位省略 @layout 时的默认版式
@source: 样式样例 · 结构化对比块全览

## 四宫格（bento-2x2）：barlist、catbar、matrix 与 vs

\`\`\`block:barlist
title: block:barlist（横向比例排行条）
unit: 按数值等比缩放
items:
  - [AI 服务器集群, "62.5 EB (+48%)", 62.5, em]
  - [企业级 eSSD, "44.0 EB (+31%)", 44.0, pos]
  - [消费电子端, "18.2 EB (-6%)", 18.2, neg]
\`\`\`

+++

\`\`\`block:catbar
title: block:catbar（100% 堆叠占比条）
categories:
  - [长协锁价, pos]
  - [季度合约, em]
  - [现货敞口, neutral]
bars:
  - { label: 2025A, values: [20, 55, 25] }
  - { label: 2027E, values: [62, 28, 10] }
\`\`\`

+++

\`\`\`block:matrix
title: block:matrix（二维状态矩阵）
cols: [维度, 悲观, 基准, 乐观]
rows:
  - [盈利弹性, "bad:承压", "warn:分化", "ok:扩张"]
  - [供给约束, "ok:缓解", "warn:偏紧", "bad!:硬短缺"]
\`\`\`

+++

\`\`\`block:vs
title: block:vs（多列文字对照表）
cols: [比较项, 方案 A, 方案 B]
rows:
  - [适用场景, 深度分析与文字推演, 高频数值比对]
  - [核心优势, 因果链条完整, 扫读效率最高]
\`\`\``);

  // P10: top-bottom + block:image + block:signposts
  pages.push(`@layout: top-bottom
@tracker: 08 · 上下通栏 | @layout: top-bottom · block:image · block:signposts
@subtitle: 上栏通宽展示图片/架构图（height 自适应），下栏通宽展示 2–4 列里程碑卡片
@source: 样式样例 · 图片容器与里程碑跟踪条

## block:image（架构图容器）与 block:signposts（里程碑跟踪条）

\`\`\`block:image
title: block:image（支持库内图片路径、[[双链]]、HTTPS 与内联 SVG）
unit: "fit: contain"
src: "${makeSpecimenSvgDataUrl()}"
caption: 图片容器自动按同槽位剩余高度计算尺寸，导出 HTML/PDF 时自动内嵌库内图片。
fit: contain
height: 210
\`\`\`

+++

\`\`\`block:signposts
title: block:signposts（时间轴 / 关键验证节点，支持 body 段落与 rows）
items:
  - time: 2026 Q4
    title: 节点一：订单锁量
    body: 验证头部客户长协续签率与预付款兑现。
  - time: 2027 Q1
    title: 节点二：产线爬坡
    rows:
      - [良率门槛, ">75%", em]
  - time: 2027 H2
    title: 节点三：需求校验
    rows:
      - [云厂 Capex, "上修验证", pos]
  - time: 2028 H1
    title: 节点四：供给拐点
    rows:
      - [新厂达产, "+572 kwpm", neg]
\`\`\``);

  // P11: split-50-50 + waterfall + dual-axis
  pages.push(`@layout: split-50-50
@tracker: 09 · 原生图表 (1/3) | @layout: split-50-50 · chart:waterfall · chart:dual-axis
@subtitle: 全部图表内置 Plotly 2.35.2 离线渲染，随 light / dark 主题自动切换底色、网格与色板
@source: 样式样例 · 瀑布桥与上下分层双轴图

## chart:waterfall（瀑布桥）与 chart:dual-axis（上下分层双轴图）

\`\`\`chart:waterfall
title: chart:waterfall（含 ceiling 警戒线与 notes）
unit: EB
ceiling: { y: 52.1, label: "供给上限 52.1 EB" }
items:
  - [25A 基准, start, 39.3]
  - [消费端, delta, -2.4]
  - [AI 服务器, delta, 25.6]
  - [27E 需求, total]
notes:
  - { x: AI 服务器, y: 62.5, text: "增量主力 +25.6", ay: -28 }
\`\`\`

+++

\`\`\`chart:dual-axis
title: chart:dual-axis（柱在下层 · 线在上层不交叉）
unit: 亿元 / %
x: [Q1, Q2, Q3, Q4, Q5]
bars:
  - { name: 营业收入, y: [310, 345, 390, 440, 510] }
line:
  name: 营业利润率
  y: [11, 14, 16, 18, 22]
  suffix: "%"
notes:
  - { x: Q5, y: 510, text: "放量拐点", ay: -42 }
\`\`\``);

  // P12: split-60-40 + stacked-combo + hbar
  pages.push(`@layout: split-60-40
@tracker: 10 · 原生图表 (2/3) | @layout: split-60-40 · chart:stacked-combo · chart:hbar
@subtitle: 左 61.5% 适合多序列时序堆叠图，右 36% 适合横向排行柱图
@source: 样式样例 · 堆叠组合图与横向条图

## chart:stacked-combo（堆叠+折线）与 chart:hbar（横向排行图）

\`\`\`chart:stacked-combo
title: chart:stacked-combo（堆叠柱 + 顶部总计 + 叠加折线）
unit: $B
x: [24A, 25A, 26E, 27E, 28E]
bars:
  - { name: 传统业务, y: [42, 45, 48, 50, 52] }
  - { name: AI 新增量, y: [8, 18, 34, 52, 74] }
line:
  name: 有效供给上限
  y: [52, 65, 80, 92, 128]
  dash: dot
barFmt: "{:.0f}"
totalFmt: "\${:.0f}B"
notes:
  - { x: 27E, y: 102, text: "缺口峰值", ay: -28 }
\`\`\`

+++

\`\`\`chart:hbar
title: chart:hbar（横向数值排行）
unit: "%"
ref: { x: 20, label: "行业均值 20%" }
valFmt: "{:.1f}%"
items:
  - [云与算力, 34.5, em]
  - [核心电商, 26.8, pos]
  - [国际商业, 14.2, neutral]
  - [孵化业务, -8.5, neg]
\`\`\``);

  // P13: split-40-60 + bar + line
  pages.push(`@layout: split-40-60
@tracker: 11 · 原生图表 (3/3) | @layout: split-40-60 · chart:bar · chart:line
@subtitle: 左 36% 配分组/堆叠柱图，右 61.5% 配多序列折线图与参考线
@source: 样式样例 · 柱图与多线折线图

## chart:bar（分组柱图）与 chart:line（多序列折线图）

\`\`\`chart:bar
title: chart:bar（分组柱 + 参考线）
unit: $B
x: [25A, 26E, 27E]
barFmt: "\${:.0f}"
ref: { y: 30, label: "基准线 $30B" }
series:
  - { name: 北美, y: [22, 31, 42] }
  - { name: 亚太, y: [14, 19, 27] }
\`\`\`

+++

\`\`\`chart:line
title: chart:line（多序列趋势 + 水平参考线 + notes）
unit: "%"
x: [24Q1, 24Q2, 24Q3, 24Q4, 25Q1, 25Q2, 25Q3, 25Q4]
valFmt: "{:.0f}%"
ref: { y: 50, label: "历史中枢 50%" }
series:
  - { name: 毛利率, y: [44, 48, 52, 55, 58, 61, 63, 62], labels: true }
  - { name: 营业利润率, y: [22, 25, 29, 32, 35, 39, 41, 40], dash: dash }
notes:
  - { x: 25Q3, y: 63, text: "盈利见顶 63%", ay: -28 }
\`\`\``);

  // P14: split-50-50 + football-field + scenario-fan
  pages.push(`@layout: split-50-50
@tracker: 12 · 估值与情景图 | @layout: split-50-50 · chart:football-field · chart:scenario-fan
@source: 样式样例 · 估值区间条与情景扇形图

## chart:football-field（估值区间）与 chart:scenario-fan（情景扇形）

\`\`\`chart:football-field
title: chart:football-field（区间条 + 锚点 + 现价线）
unit: USD / Share
ref: { x: 150, label: "现价 $150" }
valFmt: "\${:.0f}"
rangeName: 估值区间
actualName: 基准中值
spotName: 历史均值
rows:
  - { label: DCF 折现, low: 165, high: 215, actual: 190 }
  - { label: EV/EBITDA, low: 140, high: 185, actual: 162, spot: 155 }
  - { label: Forward P/E, low: 132, high: 176, actual: 154 }
\`\`\`

+++

\`\`\`chart:scenario-fan
title: chart:scenario-fan（历史 + 乐观/基准/悲观带）
unit: USD / Share
x: [24A, 25A, 26E, 27E, 28E]
hist: [110, 145, null, null, null]
bull: [null, 145, 185, 230, 275]
base: [null, 145, 165, 195, 220]
bear: [null, 145, 130, 125, 135]
valFmt: "\${:.0f}"
histName: 历史
bullName: 乐观
baseName: 基准
bearName: 悲观
\`\`\``);

  // P15: split-50-50 + scatter + heatmap
  pages.push(`@layout: split-50-50
@tracker: 13 · 散点与热力图 | @layout: split-50-50 · chart:scatter · chart:heatmap
@source: 样式样例 · 回归散点图与二维热力矩阵

## chart:scatter（OLS 拟合散点）与 chart:heatmap（敏感性热力图）

\`\`\`chart:scatter
title: chart:scatter（自动 OLS 回归线与 R²）
unit: EV/EBITDA vs 增速
xLabel: "营收增速 (%)"
yLabel: "EV/EBITDA (x)"
trendline: true
points:
  - { label: Peer A, x: 10, y: 11.5 }
  - { label: Peer B, x: 18, y: 16.0, tone: em }
  - { label: Peer C, x: 26, y: 21.5, tone: pos }
  - { label: Peer D, x: 34, y: 26.0, tone: warn }
  - { label: Peer E, x: 14, y: 9.8, tone: neg }
\`\`\`

+++

\`\`\`chart:heatmap
title: chart:heatmap（二维敏感性矩阵 · WACC vs g）
unit: 目标价 ($)
x: ["2.0%", "2.5%", "3.0%", "3.5%"]
y: ["8.5%", "9.0%", "9.5%", "10.0%"]
z:
  - [218, 232, 249, 268]
  - [196, 208, 221, 236]
  - [178, 188, 199, 211]
  - [163, 171, 180, 190]
valFmt: "\${:.0f}"
\`\`\``);

  // P16: split-56-44 + chart:plotly + live registry inventory table
  const inventoryRows = [
    `| Themes (${themes.length}) | ${themes.map((t) => `\`${t.id}\``).join(" · ")} |`,
    `| Layouts (${layouts.length}) | ${layouts.map((l) => `\`${l.id}\``).join(" · ")} |`,
    `| Blocks (${blocks.length}) | ${blocks.map((b) => `\`${b.id}\``).join(" · ")} |`,
    `| Charts (${charts.length}) | ${charts.map((c) => `\`${c.id}\``).join(" · ")} |`,
  ].join("\n");

  pages.push(`@layout: split-56-44
@tracker: 14 · 扩展与注册表 | @layout: split-56-44 · chart:plotly · 实时组件清单
@takeaway[em|一键再生]: 修改样式或新增组件后，运行命令面板「Readout: 生成全样式预览样例」或 \`doctor --showcase\` 即可自动刷新本样例。
@source: 自动读取 ThemeRegistry / LayoutRegistry / BlockRegistry / ChartRegistry

## chart:plotly（原生透传）与当前注册表实时清单

\`\`\`chart:plotly
title: chart:plotly（原生 Plotly data/layout 逃生舱）
unit: 环形占比示例
data:
  - type: pie
    hole: 0.56
    labels: [AI 计算, 核心电商, 国际业务, 其他]
    values: [38, 42, 14, 6]
    textinfo: label+percent
    textposition: outside
layout:
  showlegend: false
  margin: { t: 20, r: 30, b: 20, l: 30 }
\`\`\`

+++

| [w:26%] 注册表类别 | [w:74% wrap] 当前全部已注册 ID（由引擎实时生成） |
| :--- | :--- |
${inventoryRows}
^ 兼容别名：\`gs-light\` / \`ms-editorial\` 自动映射至 \`light\`，\`dark-boardroom\` 自动映射至 \`dark\`，存量文档零破坏。`);

  // Automatically append showcase pages for any newly registered layouts, blocks, or charts not in the curated pages above
  const extraBlocks = blocks.filter((b) => !coveredBlocks.has(b.id));
  const extraCharts = charts.filter((c) => !coveredCharts.has(c.id));
  const extraLayouts = layouts.filter((l) => !coveredLayouts.has(l.id));

  for (const b of extraBlocks) {
    pages.push(`@layout: single
@tracker: 自动扩展组件 | block:${b.id}
@source: 自动从 BlockRegistry 生成

## 扩展块组件：block:${b.id}

\`\`\`block:${b.id}
${b.example.trim()}
\`\`\``);
  }

  for (const c of extraCharts) {
    pages.push(`@layout: single
@tracker: 自动扩展图表 | chart:${c.id}
@source: 自动从 ChartRegistry 生成

## 扩展图表：chart:${c.id}

\`\`\`chart:${c.id}
${c.example.trim()}
\`\`\``);
  }

  for (const l of extraLayouts) {
    const slotContent = Array.from({ length: Math.max(1, l.slots) }, (_, idx) => `### Slot ${idx + 1}\n\n版式 \`${l.id}\` 第 ${idx + 1} 槽位占位预览。`).join("\n\n+++\n\n");
    pages.push(`@layout: ${l.id}
@tracker: 自动扩展版式 | @layout: ${l.id}
@source: 自动从 LayoutRegistry 生成

## 扩展版式：${l.id}（${l.slots} 槽位）

${slotContent}`);
  }

  return `---
readout: true
theme: ${themeId}
---

${pages.join("\n\n---\n\n")}
`;
}
