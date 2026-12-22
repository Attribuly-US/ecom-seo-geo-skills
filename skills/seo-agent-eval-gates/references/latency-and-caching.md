# Production Agent Latency, Caching & Isolation Playbook

Real production telemetry on an e-commerce SEO/GEO agent (~103 MCP tools, Opus-class reasoning model) revealed four high-leverage engineering fixes — ranked by measured impact:

## 1. Enforce Strict MCP Config (`strictMcpConfig: true`) — Highest Cost & Security Fix
- **Symptom**: Step 1 context is ~66K tokens; Step 2 suddenly jumps by **+46K–130K `ephemeral_1h` cache-creation tokens** even when the business tool returns 12 KB!
- **Root cause**: Local/desktop user logins asynchronously attach personal cloud connectors (Notion, Gmail, Calendar, Docs — 120+ unrelated tools) mid-turn, appending `"The following tools just became available"` + full schemas into Step 2 AND leaking personal write tools into the agent's context!
- **Fix**: Set `strictMcpConfig: true` on **every** SDK `query()` call (both main loop and intent router). Record `mcp_servers` and `tools` from `system/init` and fail evaluation gates if `nonSeoToolCount > 0`.
- **Measured impact**: Step 2 cache-write overhead dropped from `129,804 → 16` tokens on a 103-tool stub (`-97.5%` list cost) and real turns dropped from `~480K → ~145K` tokens (`-70%`).

## 2. Eliminate Forced Quick-Reply Tool Round-Trips (`inline-replies.mjs`)
- **Symptom**: Instructing the model to `"call suggest_replies before writing prose"` forces a dedicated Step 2 where an adaptive-thinking model thinks for **6–10 seconds** just to pick 3 short button labels, then thinks **another 8–10 seconds** in Step 3 before emitting the first prose token.
- **Fix**: Exclude `suggest_replies` from web-chat's exposed tool catalog and instruct the model to append a single hidden tail block at the very end of its prose:
  `<!--suggest_replies:{"options":["Option A","Option B"],"allowOther":true}-->`
- **Streaming & Edge-Case Contract**:
  1. Strip trailing `<!--suggest_replies:...` **and** hold back any trailing prefix of `<!--suggest_replies:` (`<`, `<!`, `<!--s`, …) inside the streaming text getter so 300ms DB flushes / SSE pushes leak **zero characters** at any cutoff position `0..N`.
  2. Strip across **all** exits: normal finish, `result.result` fallback, user cancel, timeout, and error.
  3. Persist the parsed `suggest_replies` record **before** marking the run finished so SSE emits buttons before `done` (zero frontend race; refresh & branching keep working).
  4. Ignore any spoofed tag in the middle of prose/external quotes; drop malformed, duplicate, or unclosed blocks silently without failing the turn.

## 3. Compact Tool JSON, Hard Output Budgets & Query Optimization
- Switch MCP tool serialization from `JSON.stringify(out, null, 2)` to compact `JSON.stringify(out)` (`-20%` to `-32%` bytes with zero information loss).
- Add structured per-tool projections (`summary` / `policies` / single-item `detail` / `overview` / `when` / `actionId`) plus a hard UTF-8 byte ceiling that preserves market, currency, authoritative totals, truncation note, `isError`, and untrusted-text markers — never slice raw JSON strings.
- Profile slow DB-backed read tools (e.g., removing redundant full-table GSC scans inside `get_action_plan` cut execution from `5.35s` to `< 1s`).

## 4. Prompt Cache Boundary & Tiered Reasoning Effort
- Split `systemPrompt` using `SYSTEM_PROMPT_DYNAMIC_BOUNDARY`: static rules + instructions before the marker (globally cacheable across sessions/tenants), per-tenant business context & report links after the marker.
- Pass explicit `effort` (`"low"` for direct single-tool lookups & concept explanations; `"medium"` for multi-step diagnosis) instead of leaving default high thinking on simple lookups.
- Always measure **prep DB latency** before optimizing it — if prep is `< 200ms` (< 1% of total turn), focus on model steps, thinking effort, and tool payload size first.
