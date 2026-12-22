[English](./README.md) | **简体中文**

# 电商 SEO 与 GEO Skills

哪些 SEO 工作应该先做？AI 助手对你店铺的介绍准不准？你的运费和退货政策与竞品相比如何？本仓库提供五个免费的 AI skills，每个都附带用于核对数字的 Node.js 脚本。

GEO（生成式引擎优化）是指改善品牌在 ChatGPT、Gemini、Perplexity 等 AI 工具回答中的呈现。

可在 Claude Code、Codex、Cursor 等 AI agent 中使用，也可以单独运行脚本。不需要 API key，也不需要 Attribuly 账号。

由 [Attribuly](https://attribuly.com/) 开发。Attribuly 是面向 Shopify 品牌的访客识别与弃购挽回平台，并内置营销归因功能。

## 能回答什么问题

| 问题 | Skill |
| :--- | :--- |
| 应该先做哪些 SEO 工作？自然搜索参与带来了多少订单？ | [`ecom-seo-revenue`](./skills/ecom-seo-revenue/SKILL.md) |
| ChatGPT、Gemini 和 Perplexity 怎么介绍我的店铺？说得对吗？ | [`ecom-geo-evidence`](./skills/ecom-geo-evidence/SKILL.md) |
| 我的运费、退货政策和价格与竞品相比如何？ | [`ecom-competitor-policy`](./skills/ecom-competitor-policy/SKILL.md) |
| 查询这批关键词排名要花多少钱？ | [`seo-api-cost-guard`](./skills/seo-api-cost-guard/SKILL.md) |
| 我自己开发的 SEO agent 报的数字对不对？（面向开发者） | [`seo-agent-eval-gates`](./skills/seo-agent-eval-gates/SKILL.md) |

## 结果示例

> 以下结果来自仓库自带的[示例数据](./examples/synthetic-store-snapshot.json)，数据描述的是一家虚构的英国服装店。

- **末次点击报告漏掉了订单。** 有 3 笔订单包含自然搜索访问，却没有算到自然搜索上。如果直接用两个总数相减，只能发现 2 笔。
- **有些自然搜索访问与内容无关。** 5 笔订单中有 2 笔，自然搜索访问只到过购物车或结账页，对判断该优化哪些页面帮助不大。
- **只有一个关键词需要针对竞品采取行动。** 搜索 "evening gowns" 时，竞品排第 3，而店铺平均排名是 8.2。至于 "bridesmaid dresses"，竞品只在相关搜索词上领先。
- **AI 的回答互相矛盾。** 一个回答说 28 天内免费退货，其他回答说要收 6.99 的费用，其中一个还把英镑写成了欧元。店铺的实际政策是 14 天内可退，收取 £6.99。
- **竞品的退货政策更好，但免运费门槛更高。** 它提供 28 天退货，费用为 £3.95，但满 £250 才免运费，而这家店满 £70 就免。

## 快速开始

需要 [Node.js](https://nodejs.org/) 22 或以上版本，不用安装其他依赖。

```bash
git clone https://github.com/Attribuly-US/ecom-seo-geo-skills.git
cd ecom-seo-geo-skills
node skills/ecom-seo-revenue/scripts/seo-audit-check.mjs examples/synthetic-store-snapshot.json
```

脚本会以 JSON 格式输出结果。想试试 AI 回答和竞品检查，可以运行：

```bash
node skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs examples/synthetic-store-snapshot.json
node skills/ecom-competitor-policy/scripts/policy-extract.mjs examples/synthetic-store-snapshot.json
```

### 在 Claude Code 中使用

```bash
claude plugin marketplace add Attribuly-US/ecom-seo-geo-skills
claude plugin install ecom-seo-geo-skills
```

然后直接用自己的话提问：

```text
把我的退货政策和这三家竞品对比一下，告诉我哪里不如他们。
```

### 在 Codex、Cursor 和其他 agent 中使用

把 `skills/` 里的文件夹复制到 agent 会读取的位置：

| Agent | 文件夹 |
| :--- | :--- |
| Codex | `~/.codex/skills/` |
| Cursor | 项目中的 `.cursor/skills/` |
| 支持 `.agents` 的 agent | 项目中的 `.agents/skills/` |

## 使用自己的数据

脚本不会连接 Search Console、你的店铺或任何 AI 工具。你需要自己收集数据，或让能访问这些工具的 AI agent 代为收集，再保存为 JSON。

### 与竞品对比政策

建议从这项检查开始，因为只需要公开政策页面上的文字。把以下内容保存为 `my-store.json`，并换成实际的政策原文。脚本目前识别的是英文政策：

```json
{
  "competitorPolicy": {
    "targetMarket": "US",
    "own": {
      "returnText": "Returns within 30 days. A $7.95 return label fee is deducted.",
      "shippingText": "Free shipping on orders over $75."
    },
    "competitors": [
      {
        "name": "Competitor A",
        "status": "ok",
        "returnText": "Free returns within 60 days.",
        "shippingText": "Free shipping on orders over $50.",
        "promoText": "Winter Sale: Save 20% off sitewide!"
      }
    ]
  }
}
```

然后运行：

```bash
node skills/ecom-competitor-policy/scripts/policy-extract.mjs my-store.json
```

如果打不开竞品的页面，请把 `status` 设为 `blocked`，脚本会把对方的政策标为未知，而不会当成免费。各家政策的写法不同，请对照输出中的原文，核对提取的数字。

### 估算排名查询费用

这项检查不需要准备文件。它会估算通过付费数据服务 DataForSEO 查询 Google 排名的费用，不会实际发起查询：

```bash
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --keywords 50 --depth 30 --budget 25
```

`--depth` 是每个关键词要查看的结果数，`--budget` 是剩余预算（美元）。价格写在脚本里，付费前请先核对 DataForSEO 的最新价格。

### 各项检查需要的数据

完整格式见[示例文件](./examples/synthetic-store-snapshot.json)，只需填写你要用的部分。

| 检查 | 对应部分 | 需要准备 |
| :--- | :--- | :--- |
| 自然搜索订单 | `seo.organicOrders` | 包含自然搜索访问的订单及访问过的页面、按末次点击归给自然搜索的订单 ID，以及 Search Console 点击数 |
| SEO 计划 | `seo.planActions` | 计划中的任务和预估收入范围，并标明哪些已过季 |
| 竞品排名 | `seo.competitorEscalationChecks` | 每个搜索词在各国家的自身排名和竞品排名 |
| 页面互相竞争 | `seo.cannibalizationChecks` | 出现在同一搜索词下的自有页面及其展示次数 |
| AI 回答 | `geo.quotes`、`geo.concernChecks` | AI 回答的原文，以及每轮检查的国家、日期和回答数量 |
| AI 流量 | `geo.aiReferrals` | 来自 AI 工具的访问数，以及包含这类访问的订单数 |
| 竞品政策 | `competitorPolicy` | 运费、退货和促销文字。如需比较价格，再加上商品价格 |

## 怎么看结果

| 结果 | 含义 |
| :--- | :--- |
| `nonLastClickAssistedOrders` | 包含自然搜索访问，但功劳算给其他渠道的订单数 |
| `checkoutOnlyAssistedOrders` | 自然搜索访问只到过购物车、结账或账户等页面的订单数 |
| `ordersPer100Clicks` | 订单数与 Search Console 点击数之比。两边统计的对象不同，所以它不是转化率 |
| `shouldEscalate` | 竞品在同一国家、同一搜索词上排名比你高时为 `true` |
| `observation_only` | 你有两个页面出现在同一搜索词下，但证据不足，还不应该合并或重定向 |
| `no_baseline` | 没有更早的数据可以对比，不能说某个问题是新出现的 |
| `uncomparable_currency` | 两个金额的币种不同，没有进行比较 |
| `wide_spread_reference_only` | 竞品价格差距太大，无法判断你的价格偏高还是偏低 |
| `confirmation_required` | 查询需要付费，要先得到你的同意 |

## 数据与隐私

- 脚本在你的电脑上运行，只读取你指定的文件，不会发起网络请求。
- 如果使用 AI agent，它读取的数据可能会发送给模型提供商，请先查看对方的数据政策。
- SEO 检查只需要订单 ID，请不要放入客户的姓名、邮箱和电话。

## 局限

- **脚本不会自动收集排名或 AI 回答。** 它们只检查你已有的数据。
- **AI 的回答会变。** 同一个问题每次得到的回答可能不同，建议多问几次，并持续对比同一国家的结果。
- **收入范围是你自己的预估。** 脚本只负责汇总，不会预测销售额。
- **无法知道顾客问了 AI 什么。** 来自 AI 工具的访问不会附带顾客的提问。

## 常见问题

### SEO 和 GEO 有什么区别？

SEO 是让网页在搜索结果中排名更好，GEO 是让 AI 工具在回答中提到你的品牌，并且说得准确。两者有重叠，因为很多 AI 工具会把网页作为信息来源。

### 怎么查看 ChatGPT 如何介绍我的店铺？

先列出顾客常问的问题，例如"[品牌名] 可以免费退货吗？"。每个问题多问几次，记下回答、日期和国家，再与实际政策核对。`ecom-geo-evidence` 可以帮你整理这些回答，并找出互相矛盾的内容。

### AI 回答里的信息有误，怎么纠正？

先确保自己的政策页面写得清楚，并且各处说法一致。再查看 AI 引用了哪些其他网站，联系对方更正过时的信息，过一段时间后再检查。没有人能保证 AI 一定会修改回答。

### 两个页面出现在同一个搜索词下，要做重定向吗？

不一定。在示例数据中，第二个页面只占 3% 的展示次数，所以脚本建议先观察。只有内容确实重复的页面才适合重定向。

### 只支持 Shopify 吗？

不是。任何电商平台的数据，只要整理成 JSON 格式就可以使用。

## 配合 Attribuly 使用

这些脚本检查的是你自己收集的数据。[Attribuly Attribution](https://attribuly.com/product/attribution/) 可以为 Shopify 和 WooCommerce 店铺把订单与各渠道的营销触点关联起来。

| 仓库 | 用途 | Attribuly 账号 |
| :--- | :--- | :--- |
| [`ecom-attribution-skills`](https://github.com/Attribuly-US/ecom-attribution-skills) | 查明广告平台与店铺销售额为什么对不上 | 不需要 |
| [`ecommerce-dtc-skills`](https://github.com/Attribuly-US/ecommerce-dtc-skills) | 用 AI agent 分析 Attribuly 实时数据 | Enterprise 套餐或 7 天试用 |
| [`attribuly-setup`](https://github.com/Attribuly-US/attribuly-setup) | 在 AI 助手引导下配置 Attribuly | 需要 |

## 参与贡献

发现问题或有建议，欢迎[提交 issue](https://github.com/Attribuly-US/ecom-seo-geo-skills/issues)，请勿包含真实的店铺或客户数据。提交 pull request 前请先运行测试：

```bash
npm test
```

## 许可证

[MIT](./LICENSE)
