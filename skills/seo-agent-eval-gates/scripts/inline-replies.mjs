#!/usr/bin/env node
import { pathToFileURL } from "node:url";

/**
 * Zero-Leak Streaming & Anti-Spoof Extractor for Inline Quick-Reply Blocks (zero dependencies).
 * Wire format appended at the very end of assistant prose (eliminating an extra LLM tool round-trip):
 *   <!--suggest_replies:{"options":["Option A","Option B"],"allowOther":true}-->
 *
 * Guarantees:
 * - Zero marker characters leaked during streaming at EVERY character cutoff index 0..N
 * - Only accepts a single valid closed block at the very end of final prose (blocks embedded in
 *   middle of prose / external untrusted quotes are ignored)
 * - Malformed, duplicate, out-of-range, or unclosed blocks silently drop buttons & keep clean prose
 * - Preserves legitimate prose ending with '<' at finalization (e.g., "price < £50")
 */

export const INLINE_REPLIES_OPEN = "<!--suggest_replies:";
export const INLINE_REPLIES_CLOSE = "-->";
export const REPLY_MIN_OPTIONS = 2;
export const REPLY_MAX_OPTIONS = 4;
export const REPLY_MAX_CHARS = 40;
const MAX_BLOCK_CHARS = 1000;

export function normalizeReplyOptions(options) {
  if (!Array.isArray(options) || options.some((o) => typeof o !== "string")) {
    throw new Error("options must be a string array");
  }
  const cleaned = options.map((o) => o.replace(/\s+/g, " ").trim()).filter(Boolean);
  const unique = [...new Set(cleaned)];
  if (unique.length !== cleaned.length) throw new Error("duplicate options not allowed");
  if (unique.length < REPLY_MIN_OPTIONS || unique.length > REPLY_MAX_OPTIONS) {
    throw new Error(`expected ${REPLY_MIN_OPTIONS}-${REPLY_MAX_OPTIONS} options`);
  }
  const tooLong = unique.find((o) => o.length > REPLY_MAX_CHARS);
  if (tooLong) throw new Error(`option exceeds ${REPLY_MAX_CHARS} chars`);
  if (unique.some((o) => /^(?:other|其他(?:[，,]?\s*(?:自己写|自定义))?)$/i.test(o))) {
    throw new Error('do not include "Other" inside options; use allowOther: true');
  }
  return unique;
}

/**
 * Strip completed or in-progress trailing inline reply blocks AND buffer any trailing prefix
 * of `<!--suggest_replies:` so partial flushes / SSE pushes leak zero marker characters.
 */
export function stripInlineRepliesForStream(raw) {
  if (!raw) return "";
  let s = String(raw);

  // 1. Strip any closed trailing <!--suggest_replies:...--> blocks
  const closedTailRe = /\s*<!--suggest_replies:([\s\S]*?)-->\s*$/;
  while (true) {
    const m = s.match(closedTailRe);
    if (!m || m.index == null) break;
    if ((m[1]?.length ?? 0) > MAX_BLOCK_CHARS) break;
    s = s.slice(0, m.index);
  }

  // 2. Strip any unclosed trailing <!--suggest_replies:... block (bounded to avoid swallowing prose)
  const openIdx = s.lastIndexOf(INLINE_REPLIES_OPEN);
  if (openIdx >= 0) {
    const tail = s.slice(openIdx);
    if (!tail.includes(INLINE_REPLIES_CLOSE) && tail.length <= MAX_BLOCK_CHARS + 32) {
      s = s.slice(0, openIdx).replace(/\s+$/, "");
    }
  }

  // 3. Hold back any trailing substring that is a prefix of INLINE_REPLIES_OPEN
  const maxPrefix = Math.min(s.length, INLINE_REPLIES_OPEN.length - 1);
  for (let len = maxPrefix; len >= 1; len--) {
    if (s.endsWith(INLINE_REPLIES_OPEN.slice(0, len))) {
      s = s.slice(0, s.length - len).replace(/\s+$/, "");
      break;
    }
  }

  return s.trimEnd();
}

/**
 * Finalize text across ALL turn exits (success, cancel, timeout, error, fallback):
 * strips trailing marker(s) and validates a single final block without ever failing the turn.
 */
export function extractFinalInlineReplies(raw) {
  if (!raw) return { content: "", replies: null, malformed: false, blockCount: 0 };
  let s = String(raw);
  let malformed = false;

  // Strip unclosed trailing fragment (e.g., stream aborted mid-block)
  const openIdx = s.lastIndexOf(INLINE_REPLIES_OPEN);
  if (openIdx >= 0) {
    const tail = s.slice(openIdx);
    if (!tail.includes(INLINE_REPLIES_CLOSE) && tail.length <= MAX_BLOCK_CHARS + 32) {
      s = s.slice(0, openIdx).replace(/\s+$/, "");
      malformed = true;
    }
  }

  // Extract closed trailing block(s) only from the very end of the reply
  const closedBlocks = [];
  const closedTailRe = /\s*<!--suggest_replies:([\s\S]*?)-->\s*$/;
  while (true) {
    const m = s.match(closedTailRe);
    if (!m || m.index == null) break;
    const payload = m[1] ?? "";
    if (payload.length > MAX_BLOCK_CHARS) {
      malformed = true;
      break;
    }
    closedBlocks.push(payload);
    s = s.slice(0, m.index);
  }

  const blockCount = closedBlocks.length;
  const content = s.trim();
  if (blockCount === 0) {
    return { content, replies: null, malformed, blockCount: 0 };
  }
  if (blockCount > 1) {
    return { content, replies: null, malformed: true, blockCount };
  }

  try {
    const parsed = JSON.parse(closedBlocks[0].trim());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { content, replies: null, malformed: true, blockCount };
    }
    const options = normalizeReplyOptions(parsed.options);
    return {
      content,
      replies: { options, allowOther: parsed.allowOther === true },
      malformed,
      blockCount,
    };
  } catch {
    return { content, replies: null, malformed: true, blockCount };
  }
}

/** Exhaustive character-by-character streaming leakage self-check. */
export function runStreamingZeroLeakSelfCheck() {
  const prose = "Here are the top 2 actions for this week. Which one should we tackle first?";
  const full = `${prose}\n\n${INLINE_REPLIES_OPEN}{"options":["Fix return fee messaging","Optimize Black Tie collection"],"allowOther":true}${INLINE_REPLIES_CLOSE}`;

  for (let i = 0; i <= full.length; i++) {
    const chunk = full.slice(0, i);
    const streamed = stripInlineRepliesForStream(chunk);
    if (streamed.includes("<!--") || streamed.includes("suggest_replies")) {
      return { ok: false, failedAtCutoff: i, leaked: streamed };
    }
  }
  const final = extractFinalInlineReplies(full);
  const ok =
    final.content === prose &&
    !final.malformed &&
    final.blockCount === 1 &&
    final.replies?.options.length === 2 &&
    final.replies?.allowOther === true;
  return { ok, cutoffsVerified: full.length + 1, final };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.includes("--self-check")) {
    const res = runStreamingZeroLeakSelfCheck();
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }
  const input = process.argv.slice(2).join(" ");
  console.log(JSON.stringify(extractFinalInlineReplies(input), null, 2));
}
