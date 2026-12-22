**English** | [简体中文](./README.zh-CN.md)

# Ecommerce SEO and GEO Skills

Find out which SEO work is worth doing first, whether AI assistants describe your store correctly, and how your shipping and returns compare with competitors. This repository contains five free AI skills, each with Node.js scripts that check the numbers.

GEO (generative engine optimization) means improving how a brand appears in answers from ChatGPT, Gemini, Perplexity and other AI tools.

Use the skills with Claude Code, Codex, Cursor or another AI agent, or run the scripts on their own. You don't need an API key or an Attribuly account.

Made by [Attribuly](https://attribuly.com/), a visitor identification and abandoned cart recovery platform for Shopify brands, with built-in marketing attribution.

## What you can find out

| Question | Skill |
| :--- | :--- |
| Which SEO work should I do first, and how many orders does organic search help bring in? | [`ecom-seo-revenue`](./skills/ecom-seo-revenue/SKILL.md) |
| What do ChatGPT, Gemini and Perplexity say about my store, and is it accurate? | [`ecom-geo-evidence`](./skills/ecom-geo-evidence/SKILL.md) |
| How do my shipping, returns and prices compare with competitors? | [`ecom-competitor-policy`](./skills/ecom-competitor-policy/SKILL.md) |
| How much will this batch of search ranking lookups cost? | [`seo-api-cost-guard`](./skills/seo-api-cost-guard/SKILL.md) |
| Does my own SEO agent report the right numbers? (for developers) | [`seo-agent-eval-gates`](./skills/seo-agent-eval-gates/SKILL.md) |

## Example findings

> These come from the [sample data](./examples/synthetic-store-snapshot.json) in this repository, which describes a fictional UK clothing store.

- **Last-click reports missed orders.** Three orders included an organic search visit but weren't credited to organic search. Subtracting one total from the other would have found only two.
- **Some organic visits weren't about content.** In 2 of 5 orders, the only organic visits were to the cart or checkout, so they say little about which pages to improve.
- **One competitor lead was worth acting on.** A competitor ranked 3rd for "evening gowns", while the store averaged 8.2. For "bridesmaid dresses", competitors led only on related searches.
- **AI answers disagreed.** One said returns were free within 28 days. Others said there was a 6.99 fee, and one of those gave it in euros instead of pounds. The store's policy is 14 days with a £6.99 fee.
- **A competitor had better returns but a higher free shipping minimum.** It offered 28 days and a £3.95 fee, but free shipping started at £250 instead of £70.

## Quick start

You need [Node.js](https://nodejs.org/) 22 or later. There is nothing else to install.

```bash
git clone https://github.com/Attribuly-US/ecom-seo-geo-skills.git
cd ecom-seo-geo-skills
node skills/ecom-seo-revenue/scripts/seo-audit-check.mjs examples/synthetic-store-snapshot.json
```

The script prints its findings as JSON. To try the AI answer and competitor checks:

```bash
node skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs examples/synthetic-store-snapshot.json
node skills/ecom-competitor-policy/scripts/policy-extract.mjs examples/synthetic-store-snapshot.json
```

### Use the skills in Claude Code

```bash
claude plugin marketplace add Attribuly-US/ecom-seo-geo-skills
claude plugin install ecom-seo-geo-skills
```

Then ask a question in your own words:

```text
Compare my return policy with these three competitors and tell me where we're behind.
```

### Use the skills in Codex, Cursor and other agents

Copy the folders inside `skills/` to the location your agent reads:

| Agent | Folder |
| :--- | :--- |
| Codex | `~/.codex/skills/` |
| Cursor | `.cursor/skills/` in your project |
| Agents that support `.agents` | `.agents/skills/` in your project |

## Use your own data

The scripts don't connect to Search Console, your store or any AI tool. You collect the data, or ask an AI agent with access to those tools to collect it, then save it as JSON.

### Compare your policies with a competitor

This is the easiest check to start with, because you only need text from public policy pages. The script reads policies written in English. Save this as `my-store.json` and replace the text:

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

Then run:

```bash
node skills/ecom-competitor-policy/scripts/policy-extract.mjs my-store.json
```

If you can't open a competitor's page, set its `status` to `blocked`. The script then reports the policy as unknown instead of assuming it's free. Check the extracted values against the quotes in the output, because policy pages vary in wording.

### Estimate search ranking costs

This check needs no file. It estimates the cost of Google ranking lookups through DataForSEO, a paid data provider, without making any calls:

```bash
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --keywords 50 --depth 30 --budget 25
```

`--depth` is the number of results to check per keyword, and `--budget` is the amount you have left in US dollars. Prices are stored in the script, so check them against DataForSEO's current pricing before you spend.

### Data for each check

The [sample file](./examples/synthetic-store-snapshot.json) shows every section in full. Include only the sections you need.

| Check | Section | What to collect |
| :--- | :--- | :--- |
| Organic orders | `seo.organicOrders` | Orders with an organic visit and the pages visited, order IDs credited to organic search by last click, and Search Console clicks |
| SEO plan | `seo.planActions` | Planned tasks with estimated revenue ranges, marking those that are out of season |
| Competitor rankings | `seo.competitorEscalationChecks` | Your position and competitors' positions for each search and country |
| Competing pages | `seo.cannibalizationChecks` | Impressions for your pages that appear for the same search |
| AI answers | `geo.quotes`, `geo.concernChecks` | Quotes from AI answers, plus the country, date and number of answers in each round of checks |
| AI traffic | `geo.aiReferrals` | Visits from AI tools, and orders that included one |
| Competitor policies | `competitorPolicy` | Shipping, returns and promotion text, plus product prices if you want to compare them |

## How to read the results

| Result | Meaning |
| :--- | :--- |
| `nonLastClickAssistedOrders` | Orders that included an organic visit but were credited to another channel |
| `checkoutOnlyAssistedOrders` | Orders whose only organic visits were to pages such as the cart, checkout or account |
| `ordersPer100Clicks` | Orders compared with Search Console clicks. It isn't a conversion rate, because the two sources count different things |
| `shouldEscalate` | `true` if a competitor outranks you for the same search in the same country |
| `observation_only` | Two of your pages appear for the same search, but there isn't enough evidence to merge or redirect them |
| `no_baseline` | There is no earlier round to compare with, so an issue can't be called new |
| `uncomparable_currency` | The two amounts are in different currencies and weren't compared |
| `wide_spread_reference_only` | Competitor prices vary too much to say whether yours are high or low |
| `confirmation_required` | The lookup costs money and needs your approval first |

## Data and privacy

- The scripts run on your computer, read the files you give them and make no network requests.
- If you use an AI agent, the data it reads may be sent to its model provider. Check that provider's policy first.
- Order IDs are enough for the SEO check. Leave out customer names, email addresses and phone numbers.

## Limitations

- **The scripts don't collect rankings or AI answers.** They check data you already have.
- **AI answers change.** The same question can get a different answer each time, so ask it more than once and compare the same country over time.
- **Revenue ranges are your own estimates.** The script adds them up. It doesn't predict sales.
- **You can't see what shoppers asked an AI tool.** Visits from AI tools don't include the question.

## FAQ

### What is the difference between SEO and GEO?

SEO helps your pages rank in search results. GEO helps AI tools mention and describe your brand accurately in their answers. They overlap, because many AI tools use web pages as sources.

### How do I check what ChatGPT says about my store?

Write down the questions your customers ask, such as "Does [your brand] offer free returns?" Ask each one several times, save the answers with the date and country, and compare them with your actual policies. `ecom-geo-evidence` helps organize the answers and find the ones that conflict.

### How do I correct wrong information in AI answers?

Make sure your own policy pages state the facts clearly and consistently, then look for other websites that AI tools cite and ask them to correct outdated details. Check again later. Nobody can guarantee that an AI tool will change its answer.

### Should I redirect two pages that rank for the same search?

Not automatically. In the sample data, the second page received only 3% of impressions, so the script suggests monitoring it. Redirects make sense for pages that are true duplicates.

### Does this only work with Shopify?

No. The scripts work with data from any store platform in the JSON format.

## Go further with Attribuly

These scripts check data you collect yourself. [Attribuly Attribution](https://attribuly.com/product/attribution/) connects orders with marketing touchpoints across channels for Shopify and WooCommerce stores.

| Repository | Use it to | Attribuly account |
| :--- | :--- | :--- |
| [`ecom-attribution-skills`](https://github.com/Attribuly-US/ecom-attribution-skills) | Find out why ad platforms and store sales don't match | Not needed |
| [`ecommerce-dtc-skills`](https://github.com/Attribuly-US/ecommerce-dtc-skills) | Analyze live Attribuly data with an AI agent | Enterprise plan or 7-day trial |
| [`attribuly-setup`](https://github.com/Attribuly-US/attribuly-setup) | Set up Attribuly with help from an AI assistant | Required |

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/Attribuly-US/ecom-seo-geo-skills/issues), and leave out any real store or customer data. Before sending a pull request, run the tests:

```bash
npm test
```

## License

[MIT](./LICENSE)
