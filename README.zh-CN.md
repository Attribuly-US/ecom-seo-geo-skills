# ecom-seo-geo-skills

[English](./README.md)

姊妹仓库：[`Attribuly-US/ecom-attribution-skills`](https://github.com/Attribuly-US/ecom-attribution-skills)（多平台归因对账、引荐与旅程清洗、4–8 周 DiD 增量实验、CAPI/追踪审计与暗社交三角印证）。

一套经过真实多币种电商独立站与 AI 搜索监测实践打磨的开源 Skill 集合，覆盖 **营收优先的电商 SEO**、**证据级 GEO（AI 搜索可见性）诊断**、**竞品商业政策与价格定位**、**付费 SEO API 计费护栏** 以及 **生产级 AI Agent 提速与事实核对门禁**。

附带 **零外部依赖的可运行 Node.js 校验脚本** 与完整自动化单元测试，兼容 Claude Code、Antigravity、Codex、Cursor 等主流 Agent 平台。

与泛泛的 SEO 清单或拍脑袋的“GEO 综合打分”不同，本仓库的每一条规则和脚本都对应线上真实踩过的坑：

- **绝不把跨口径比值叫转化率**：订单数 ÷ GSC 点击数只能叫「每百次点击对应订单」；AI 参与订单 ÷ AI 引荐会话严禁相除。
- **绝不拿过季页面虚增当月预测**：已过旺季的节庆页单独列为下季参考，不计入当季月度机会预测合计。
- **绝不把无上期基线写成“本期新出现”**：严格按目标市场完整采样批次对比，上期样本为 0 时标为 `no_baseline`（暂无上期可比）。
- **绝不把事实冲突的引文误合并**：去重时强制保护天数、币种、金额与否定语义（`14 天` 与 `28 天`、`£6.99` 与 `€6.99`、`免费` 与 `不免费` 永不合并）。
- **绝不做错位政策/价格对比**：不用多件订单客单价对比 Google 商品栏单件价；不拿 `€250` 直接比 `£150`；不把 `"80% recycled fabric"` 错读成最高折扣；不把 `403` 被挡页写成免费退货（`£0`）。
- **绝不让 Agent 评测漏检或泄露工具**：强制 `strictMcpConfig` 隔离外部个人连接器；用正文末尾隐藏块替代多一轮的 `suggest_replies` 工具调用并确保逐字符流式零泄露；数值门禁禁止 `Math.abs` 放过反号错误，订阅模式下按牌价成本拦截 token 暴涨。

---

## 包含的 5 个 Skill

| Skill | 核心能力 | 零依赖校验脚本 |
|---|---|---|
| [`ecom-seo-revenue`](./skills/ecom-seo-revenue/SKILL.md) | 一方归因口径纪律、按订单集合差算非末次参与订单、旺季延后拆分、严格同词竞品加急、互抢份额门槛 | [`seo-audit-check.mjs`](./skills/ecom-seo-revenue/scripts/seo-audit-check.mjs) |
| [`ecom-geo-evidence`](./skills/ecom-geo-evidence/SKILL.md) | 按市场完整批次采样、`no_baseline` 与真新出现区分、AI 引荐三层口径、结构化错报台账、带事实保护的引文去重 | [`geo-quote-dedupe.mjs`](./skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs) |
| [`ecom-competitor-policy`](./skills/ecom-competitor-policy/SKILL.md) | 多币种免邮/退货/折扣抽取、同免/跨币种对比防护、去自家/去缺币种/四分位跨度单件价格定位 | [`policy-extract.mjs`](./skills/ecom-competitor-policy/scripts/policy-extract.mjs) |
| [`seo-api-cost-guard`](./skills/seo-api-cost-guard/SKILL.md) | 按日期/深度/开关估算 DataForSEO SERP 费用（含 2026-12-21 默认附加计费页规则）、AI 多引擎抽样估价、付费前人工确认门禁 | [`serp-cost-estimator.mjs`](./skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs) |
| [`seo-agent-eval-gates`](./skills/seo-agent-eval-gates/SKILL.md) | MCP 严格隔离、零泄露内嵌快捷回复流式剥离、静/动态缓存分界、严格 `money_minor`/符号/币种/口径与牌价成本门禁 | [`inline-replies.mjs`](./skills/seo-agent-eval-gates/scripts/inline-replies.mjs) · [`fact-gate-check.mjs`](./skills/seo-agent-eval-gates/scripts/fact-gate-check.mjs) |

---

## 安装方式

### Claude Code
```bash
claude plugin marketplace add Attribuly-US/ecom-seo-geo-skills
claude plugin install ecom-seo-geo-skills
```
或直接把 `skills/` 下的目录复制到 `~/.claude/skills/` 或项目内 `.claude/skills/`。

### Antigravity / Codex / Cursor
将 `skills/*` 复制到项目的 `.agents/skills/`（或 `.cursor/skills/` / `~/.codex/skills/`），或直接通过 `.agents/skills.json` 引入。

---

## 快速体验（无需 `npm install`，Node >= 22）

```bash
# 运行全部自动化单元测试
npm test

# 用内置纯虚构服饰店铺快照体验各个校验脚本
node skills/ecom-seo-revenue/scripts/seo-audit-check.mjs examples/synthetic-store-snapshot.json
node skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs examples/synthetic-store-snapshot.json
node skills/ecom-competitor-policy/scripts/policy-extract.mjs examples/synthetic-store-snapshot.json
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --depth 30 --date 2026-12-22 --keywords 50
node skills/seo-agent-eval-gates/scripts/inline-replies.mjs --self-check
node skills/seo-agent-eval-gates/scripts/fact-gate-check.mjs examples/synthetic-store-snapshot.json
```

---

## 许可协议

[MIT](./LICENSE)
