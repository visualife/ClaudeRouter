# Usage reduction: the research checked against our logs (2026-11-29)

Sources:
- the deep-research report and the Jev addendum, pasted by the user on 2026-11-29;
- the keep-warm code (`hooks/register.ts`, `hooks/options.ts`);
- transcripts from both PCs, counted by scratchpad `gaps.js`:
  - PC-A (this PC): 111 files, 2449 gaps;
  - PC-B (cr-logs copy): 7 files, 64 gaps.

## What our data settles

| Research claim | Our evidence | Verdict |
|---|---|---|
| Within plan, the main thread gets a 1 h cache TTL | `ephemeral_5m` = 0 on every message, on both PCs and for all four models. All cache writes are 1 h. | **Confirmed.** This also holds for haiku and sonnet main threads. |
| Pings sent before minute 55 save nothing | Gaps under 55 min rarely rebuild cold: PC-A 18/353 (5–30 m) and 5/38 (30–55 m), probably resumes or compactions. Over 65 min, 35/42 go cold. | **Confirmed.** |
| Keep-warm costs ~100 pings | A heartbeat is only a log line (`register.ts:643`). A real ping is a `$.model.fork` (`:674`), logged **with no `event` field**. PC-B has 137 such lines, so about 137 real pings on Opus at ~165 k context each. | **Confirmed, and worse than estimated.** |
| Break-even is ~50 pings per avoided rebuild | PC-B has 3 gaps over 65 min and 137 pings. PC-A has 27 gaps of 55–180 min out of 2449 (1.1%). | The current settings never break even, for the reasons below. |

**Why the current keep-warm is all cost:**
- It pings every **4 min** of idle (`CR_WARM_EVERY_MIN` default 4, `options.ts:40-50`), but the cache lasts 60 min, so every one of those pings is redundant.
- The auto-arm window is 30 min, so it closes **before** the cache could expire. It cannot bridge the gaps that matter (over 60 min).

**Main-thread output by model (PC-A):**

| Model | Output tokens | Weighted (output 5 × model weight) |
|---|---|---|
| Fable | 2.89 M | ≈ 144 M units (weight 10) |
| Opus | 0.77 M | ≈ 8.5 M units (weight 2.2) |

The research's case for an Opus orchestrator rests on this ~17× gap. It is recorded here once. Fable stays the design choice, and this plan does not change it.

**Open question:** on PC-A, 23% of gaps under 5 min rebuild cold (460 of 2013). Expiry cannot explain that. Likely causes:
- model switches inside a session: the next-turn split is mixed fable/opus/sonnet, and a model switch breaks the cache;
- compaction;
- system-prompt or plugin changes mid-session.

This is not checked yet, and it may be the largest remaining leak.

## Ranked plan

1. **Keep-warm: stop the 4-min pings.** Est. impact: high, and certain.
   - Change `CR_WARM_EVERY_MIN` from default 4 to **55**, and the auto-arm window `CR_WARM_ARM_MIN` from 30 to **120**.
   - The result is at most 2 pings per idle period. Those pings bridge gaps of up to ~2 h, which our data shows go cold.
   - Alternative: `CR_WARM_ARM_MIN=0` (auto-arm off). Gaps over 60 min are only ~1% of all gaps.
   - Also change the manual `/cr-warm` default from 2h to the same rule, and fix the docs in `commands/cr-warm.md` and `cr-kw.md`.
2. **art-copy: remove search tools.** Est. impact: high on Opus spend.
   - In `~/.claude/agents/art-copy.md`: `disallowedTools: Grep, Glob`, and no Bash.
   - Briefs get file paths from a scout first.
   - Reason: on PC-B, art-copy made 177 Opus calls, of which ~106 were search.
3. **Find the cause of the 23% cold rebuilds under 5 min.** Est. impact: unknown, possibly the largest.
   - Extend `gaps.js`: for each cold rebuild, check whether the model changed since the previous turn, whether there was a compaction boundary, or whether the session was resumed.
   - If the cause is model switches, the fix is a rule: one main model per session, and no mid-session `/model` hops.
4. **Subagent cache TTL.** Est. impact: medium.
   - The research says subagents and forks fall in the 5 m bucket. Our gaps data covered main threads only.
   - Run the same 1h/5m count on `subagents/` transcripts.
   - If the count is 5 m, set `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL=1h`.
   - Then revisit the "use SendMessage for follow-ups" rule: resuming an idle agent after 5 min rebuilds its cache (#94728).
5. **Runs that hit maxTurns: 37% (25/68).** Est. impact: medium.
   - Add a SubagentStop hook that tags these runs as `partial`, per the Jev addendum.
   - Then raise maxTurns on the agents that are cut off most, or tighten their briefs.
6. **Brief-scoring hook on the Agent tool, in shadow mode.** Est. impact: later.
   - It only advises at precision ≥ 0.85, and only blocks at ≥ 0.95.
   - Start it after items 1–3 have a week of logs.
7. **Logging.**
   - Commit the uncommitted `tools` / `handsOn` / `guardBlocked` change.
   - Add `src` (main|agentType|warm|jev) to log lines.
   - Give ping lines `event: 'ping'`, so pings stop hiding among the lines with no `event`.

## Not adopted
- An Opus orchestrator instead of Fable. This conflicts with the user's design choice. The numbers are recorded above.

## Survey (≈2026-12-06)
- Ping count per idle period: should be ≤ 2.
- Cold rebuilds over 65 min: should drop if item 1 bridges them.
- Opus calls by art-copy.
- The cold-rebuild rate under 5 min, after item 3.
