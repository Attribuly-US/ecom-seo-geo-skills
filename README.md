# ecom-seo-geo-skills

[简体中文](./README.zh-CN.md)

Companion repository: [`Attribuly-US/ecom-attribution-skills`](https://github.com/Attribuly-US/ecom-attribution-skills) (Multi-Touch Attribution Reconciliation, Journey Hygiene, DiD Incrementality Uplift, CAPI/Tracking Audits & Dark Social Triangulation).

Battle-tested, **revenue-first E-Commerce SEO**, **evidence-grade GEO (AI search visibility)**, **competitor commercial policy intelligence**, **paid SEO API cost guardrails**, and **production AI agent evaluation gates** — packaged as cross-agent skills with **zero-dependency runnable Node.js scripts** and automated unit tests.

Unlike generic SEO checklists or speculative "GEO score" calculators, every rule and script in this repository comes from real production failure modes caught on live multi-currency e-commerce storefronts and AI search monitoring pipelines:

- Never divide mismatched scopes (`orders / GSC clicks` or `AI-assisted orders / AI sessions`) and call it conversion rate.
- Never inflate monthly SEO opportunity totals with off-season holiday pages.
- Never report `"newly appeared"` negative AI sentiment when the prior complete market batch had zero samples (`no_baseline`).
- Never merge quotes with conflicting facts (`14 days` vs `28 days`, `£6.99` vs `€6.99`, `free` vs `not free`).
- Never compare single-item Google Shopping prices against multi-item cart AOV, compare `€250` against `£150`, read `"80% recycled fabric"` as a discount, or treat a `403 blocked` return policy page as `"free returns (£0)"`.
- Never let personal MCP connectors leak into an agent session, waste an extra LLM round-trip on quick-reply buttons, or accept sign-flipped numbers (`Math.abs`) in agent evaluations.

---

## Included Skills

| Skill | Focus | Runnable Script (Zero Deps) |
|---|---|---|
| [`ecom-seo-revenue`](./skills/ecom-seo-revenue/SKILL.md) | First-party attribution discipline, set-difference assisted orders, off-season deferral, strict exact-keyword escalation, cannibalization share guard | [`seo-audit-check.mjs`](./skills/ecom-seo-revenue/scripts/seo-audit-check.mjs) |
| [`ecom-geo-evidence`](./skills/ecom-geo-evidence/SKILL.md) | Market-isolated complete sampling batches, `no_baseline` vs true `new` trends, 3-layer AI referral reporting, Claim Ledger, fact-protected quote deduplication | [`geo-quote-dedupe.mjs`](./skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs) |
| [`ecom-competitor-policy`](./skills/ecom-competitor-policy/SKILL.md) | Multi-currency shipping/return/discount extraction, equal-free & cross-currency comparison guards, quartile unit-price positioning | [`policy-extract.mjs`](./skills/ecom-competitor-policy/scripts/policy-extract.mjs) |
| [`seo-api-cost-guard`](./skills/seo-api-cost-guard/SKILL.md) | Date/depth/flag-aware DataForSEO SERP pricing (incl. 2026-12-21 default extra-page rule), multi-engine AI sampling budgets, mandatory human confirmation gate | [`serp-cost-estimator.mjs`](./skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs) |
| [`seo-agent-eval-gates`](./skills/seo-agent-eval-gates/SKILL.md) | Strict MCP isolation (`strictMcpConfig`), zero-leak inline quick-reply protocol, static/dynamic prompt caching, strict `money_minor`/sign/currency/basis & list-cost gates | [`inline-replies.mjs`](./skills/seo-agent-eval-gates/scripts/inline-replies.mjs) · [`fact-gate-check.mjs`](./skills/seo-agent-eval-gates/scripts/fact-gate-check.mjs) |

---

## Installation

### Claude Code
```bash
# Add as a local marketplace or directly from GitHub:
claude plugin marketplace add Attribuly-US/ecom-seo-geo-skills
claude plugin install ecom-seo-geo-skills
```
Or copy individual skill folders from `skills/` into `~/.claude/skills/` or `<project>/.claude/skills/`.

### Antigravity / Codex / Cursor / Open Agent Skills
Copy `skills/*` into your project's `.agents/skills/` (or `.cursor/skills/` / `~/.codex/skills/`), or reference this repository directly via `.agents/skills.json`.

---

## Quick Start (Zero `npm install`, Node >= 22)

Run the full test suite immediately using Node's built-in test runner:

```bash
npm test
```

Try the standalone CLI helpers against the included synthetic store fixture ([`examples/synthetic-store-snapshot.json`](./examples/synthetic-store-snapshot.json)):

```bash
# 1. Audit SEO attribution, off-season deferral, cannibalization & exact-keyword escalation
node skills/ecom-seo-revenue/scripts/seo-audit-check.mjs examples/synthetic-store-snapshot.json

# 2. Deduplicate AI concern quotes with factual conflict protection & check batch trends
node skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs examples/synthetic-store-snapshot.json

# 3. Extract multi-currency competitor policies & run unit-price quartile positioning
node skills/ecom-competitor-policy/scripts/policy-extract.mjs examples/synthetic-store-snapshot.json

# 4. Estimate DataForSEO SERP & AI sampling costs before spending
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --depth 30 --date 2026-12-22 --keywords 50

# 5. Verify inline quick-reply zero-leak streaming & strict signed fact assertions
node skills/seo-agent-eval-gates/scripts/inline-replies.mjs --self-check
node skills/seo-agent-eval-gates/scripts/fact-gate-check.mjs examples/synthetic-store-snapshot.json
```

---

## Design Principles

1. **Progressive Disclosure**: Every `SKILL.md` stays concise with an explicit Reference Routing table so agents only load deep reference docs (`references/*.md`) when needed.
2. **Deterministic Verification Scripts**: Rules that LLMs routinely get wrong (currency parsing, `£1,000` vs `£1`, sign flips, off-season totals, `no_baseline` trends, streaming tag buffers) are backed by pure, unit-tested ESM scripts.
3. **Zero Vendor Lock-in & Privacy Safe**: No proprietary SaaS dependencies, no external npm packages, no hardcoded API keys, and 100% synthetic example fixtures.

## License

[MIT](./LICENSE)
