---
name: seo-agent-eval-gates
description: >-
  Use this skill when optimizing an SEO/GEO AI agent's latency, token cost, prompt
  caching, or MCP isolation, replacing extra quick-reply tool turns with a zero-leak
  inline protocol, or building strict fact/sign/currency/routing/safety evaluation
  gates and ABBA A/A benchmarks.
---

# Production SEO/GEO AI Agent Speed, Reliability & Fact-Checking Gates

Make analytical AI agents **fast, isolated, cost-disciplined, and mathematically trustworthy** using real telemetry probes and strict regression gates rather than guesswork.

## Core Workflow

1. **Eliminate Hidden MCP Pollution & Context Bloat First**
   - Always enable `strictMcpConfig: true` (or strict allowlisted server config) on agent runtimes so personal IDE/cloud connectors (Gmail, Notion, Calendar, Docs) never connect asynchronously mid-turn — a silent connector arrival can inject **+46K–130K tokens of `ephemeral_1h` cache writes** on Step 2 and breach permission boundaries.
   - Record observed MCP servers and non-allowlisted tools from the SDK `init` frame and **fail the gate** if any external tool leaks in.
2. **Cut Extra Model Round-Trips & Shrink Tool Payloads**
   - Replace forced `suggest_replies` tool calls (which add a full extra thinking step of 6–10s + ~150K tokens) with a **zero-leak inline tail block** (`<!--suggest_replies:{"options":[...],"allowOther":true}-->`) stripped cleanly during streaming via a tail-prefix buffer and persisted before turn completion.
   - Serialize tool outputs as **compact JSON** (`JSON.stringify(out)`) with structured per-tool projections and hard byte budgets — never dump 96 KB raw payloads that cause the model to answer `"no data available"`.
   - Split static instructions from per-tenant dynamic context with `SYSTEM_PROMPT_DYNAMIC_BOUNDARY`, and tier reasoning `effort` by task complexity (`low` for direct lookups/concepts, `medium` for multi-step diagnosis).
3. **Measure Real Telemetry Before Optimizing**
   - Instrument monotonic per-stage timings (`prep`, `sdkFirstEvent`, `firstToolUse`, `toolWallClock` vs `toolCumulative`, `firstSubstantiveTextMs`, `turnDoneMs`), per-step deduplicated tokens (`input`, `cacheWrite 5m/1h`, `cacheRead`, `output`, `thinking`), and **list-price reference cost** (`listCostUsd` separate from billed `costUsd`).
   - Do **not** lock `firstSubstantiveTextMs` on short tool-preamble frames when the SDK splits text and `tool_use` into separate `assistant` frames for the same `message.id`.
4. **Gate Every Optimization With Strict Fact, Routing, Safety & ABBA Benchmarks**
   - Assert every required fact on `{ metricKey, entityId, from/to, market, currency, unit, signedValue, basis, evidenceRef }`.
   - Compare money in minor units (`money_minor`) with **strict sign preservation** (never use `Math.abs`, which lets `+£315` pass for `-£315`!).
   - Separate **`upstream_fact_failure`** (tool returned wrong trend/number) from prose misreporting; both fail the case.
   - Verify **first business `tool_use` step order** (wrong first tool followed by recovery still fails) and real DB/provider side effects (never hardcode `unexpectedWrites = 0`).
   - Run **ABBA interleaved A/A** first to quantify noise; gate `p1-2` / `p1-3` on **list-price cost per successful task** (including failed turns in the numerator) and **fail on any missing metric**.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| `strictMcpConfig`, inline quick-reply streaming buffer, compact MCP budgets, prompt cache boundary, tiered effort | [`references/latency-and-caching.md`](./references/latency-and-caching.md) |
| Strict `money_minor`/sign/currency assertions, routing & safety gates, post-generation numeric check, ABBA stage gates | [`references/fact-routing-gates.md`](./references/fact-routing-gates.md) |

## Verification Scripts

```bash
# 1. Exhaustive character-by-character zero-leak test for inline quick-reply streaming & anti-spoofing
node skills/seo-agent-eval-gates/scripts/inline-replies.mjs --self-check

# 2. Run strict signed fact assertions, post-generation numeric verification, and ABBA stage gates
node skills/seo-agent-eval-gates/scripts/fact-gate-check.mjs examples/synthetic-store-snapshot.json
```

## Done Criteria

- Zero non-allowlisted MCP servers/tools observed at init.
- Inline quick-reply stripping leaks zero tag characters at every cutoff index `0..N` and drops malformed/spoofed blocks without failing the turn.
- Every numeric/currency/sign/basis counter-example is caught; missing latency or list-cost metrics always fail the stage gate.
