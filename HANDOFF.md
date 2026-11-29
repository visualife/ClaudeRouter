# HANDOFF

## Usage reduction plan (2026-11-29)

See `plans/usage-reduction.md`. The research has been checked against our transcripts. Findings:
- Every cache write on both PCs uses the 1 h TTL; the `ephemeral_5m` count is 0 everywhere.
- Keep-warm pings every 4 min of idle (`CR_WARM_EVERY_MIN` = 4). Since the cache lasts 1 h, those pings are wasted: PC-B logged about 137 real pings (the lines with no `event` field), and heartbeat lines are not API calls.
- The 30-min auto-arm window closes before the cache could expire, so it never bridges a gap longer than 60 min.
- Next steps, in order:
  1. Set the ping interval to 55 min and the window to 120 min, or turn auto-arm off.
  2. Remove Grep and Glob from art-copy.
  3. Explain the cold rebuilds after gaps under 5 min on PC-A (23% of those gaps; model switches are the suspect).

**Applied 2026-11-29 (uncommitted, branch claude/project-thread-jhgf4l):**
- Steps 1 and 2 above are done.
- `hooks/options.ts`: `CR_WARM_EVERY_MIN` now defaults to 55 (cap 55). `CR_WARM_ARM_MIN` now defaults to 120 (cap 240, 0 = off). The help text and comments are updated. A window under 55 min never pings; a 120-min window pings about twice. Manual `/cr-warm` still defaults to 2h.
- `hooks/register.ts`: successful ping lines now carry `event:'ping'`. The comments at ~63-65 and ~620 are updated.
- Tests:
  - `tests/keepwarm.test.ts`: the defaults are 55/120, and the "skip window-closed" test now uses a 2h window.
  - `tests/loghygiene.test.ts`: the ping filter is now `event === 'ping'`.
- `README.md`: the keep-warm text and the Session log line are updated.
- `~/.claude/agents/art-copy.md` (outside the repo): tools are now `Read, Write, Edit` (Grep and Glob removed). It reports a missing file instead of searching. Copy `~/.claude/agents` to the other PC.
- The verifier reviewed the code and found one failing test. The coder fixed it; the fix itself was not re-verified.
- **Tests not run** (no package.json, `claude-code/testing` missing).
- Open, pre-existing: the last assertion of the keepwarm "skip window-closed" test expects `['window-closed','window-closed']` after `/cr-warm off`. The code (`options.ts:159` sets warmUntil 0, and `register.ts:654` then sets skip to null) suggests it should be `['window-closed']`. This code is unchanged from HEAD, so the assertion should be checked on the first test run.
- Survey adds: pings per window should be ≤ 2; ping lines can now be counted directly with `event:'ping'`. Art-copy Opus calls should drop well below 177 per session.

## Survey: keep-warm 30-min auto-arm (started 2026-11-29)

**Why:** hourly limits kept being hit by Opus usage. The orchestrator runs on Fable (Opus fallback) by design, and each keep-warm ping re-sends its request, so every ping is a top-model call. The old auto-arm window was 2h: a session left idle could fire ~30 pings.

**Baseline (cr-logs, 2026-11-18 → 11-29, line counts):**
- Main thread on Opus: 290 lines in 10 sessions (by design).
- Opus subagent launches: 32 (architect ~19, art-copy 6, workflow 4, coder 1).
- Keep-warm: 5 ping lines, ~1884 warm heartbeat/skip lines; ping model not recorded.

**Changes:**
- `738c85e` (branch claude/project-thread-jhgf4l, not pushed): `CR_WARM_ARM_MIN` (default 30, cap 240, 0 = auto-arm off) replaces the 2h auto-arm. The window is rolling: each message restarts it.
  - Logs: `armed` → `via, until, minutes, armMin, everyMin`; `closed` → `reason, until, armMin, pings`; ping/skip lines → `armMin, pings`.
- `~/.claude/agents` (outside repo): architect opus → sonnet (effort high); impeccable-* inherit → sonnet. art-copy stays opus.
- Not changed: the ping model (the fork must reuse the main model to share its cache, `hooks/register.ts:~656`). Manual `/cr-warm` with no argument still opens 2h (`hooks/options.ts:52`); `commands/cr-warm.md` and `cr-kw.md` still say "default 2h".

**Not verified:** types and tests (no package.json, `claude-code` types not installed). First real session is the test.

**Survey in ~1 week (≈2026-12-06):**
- From cr-logs `closed` events: pings per window, share closed by `deadline` (idle) vs `off`.
- Opus subagent launches vs baseline 32 (should be art-copy only).
- Are hourly limits still hit? If yes, try `CR_WARM_ARM_MIN=15` or `0`. If cold-cache restarts annoy, raise to 45–60.
- Decide whether the manual `/cr-warm` default should also drop from 2h.
- From new `main` lines: sum `handsOn` and `guardBlocked` per session on Fable/Opus main threads (should be near 0 with orchestrator on).

## Main-thread hands-on work (transcripts, 2026-11-29)

Counted from Claude Code transcripts (top-level JSONL, `isSidechain` excluded; script at scratchpad `tally.js`). hands = Read/Edit/Write/Bash/Grep/Glob/PowerShell/NotebookEdit; deleg = Agent/Task/Workflow. A session's model list can mix models, so calls are not split per model.

| Project | Sessions | hands | deleg |
|---|---|---|---|
| GBP (googlow) | 29 | 800 | 915 |
| locationsite | 36 | 3453 | 238 |
| locationsite-builder | 2 | 90 | 0 |

Top-model offenders:
- locationsite, Opus main: 1dc56a88 (11-17) 901 hands, Bash 664; afc65fa6 (11-15) 714, Bash 514; 7a4474d2 (11-16) 250; 5af95816 (11-15) 42.
- locationsite, Fable main: f1f4d218 (11-18) 59; 9cf01392 (11-25) 49; f7e706c4 (11-18) 39.
- GBP: 0b98734a (11-25, Opus) 130, Edit 54; 45651b4d (11-24, Fable) 122, Edit 83; cb1a95f0 (11-25, Fable) 101.

Reading: locationsite ran mostly without orchestrator mode (Bash 2458 on main threads). GBP delegated more but still ~800 hands-on calls, mostly Edit. Unknown: whether those GBP edits were to allowed files (HANDOFF/plans) or with the guard off.

## Other PC (cr-logs copy, 2026-11-29)

Source: `C:\Users\studi.REAL\Documents\ClaudeCodeProjects\cr-logs` (project log 11-24 → 11-29, 7 spare logs, transcripts in `global/projects`). Scripts: scratchpad `crcount.js`, `tally2.js`.

CR log:
- Main lines: Opus 79 (locationsite 24, DvSO90 28, fKjqX3 27), Sonnet 100, Fable 0. EB3OER and VFbXVp are Sonnet (an earlier report wrongly said Opus).
- Agent launches: 70, all haiku/sonnet except art-copy on Opus ×4 (fKjqX3).
- Ends in project log: 68, maxTurns 25 (≈37%), failed 1.
- Warm (project log): armed 13, heartbeat 100, skipped 194, ping-failed 3, closed 3, no `event` 137.

Transcripts (tool_use counts; msgs overcount split records):
| Session | Model | Main hands / deleg | Subagent hands |
|---|---|---|---|
| 33b65b6f (DvSO90) | Opus | 3 / 11 | sonnet 67, haiku 58 |
| 8907848f (fKjqX3) | Opus | 3 / 13 | **opus 177** (Grep 59, Edit 58, Read 32, Glob 15, Write 13), sonnet 51, haiku 43 |
| 96352c84 (locationsite) | Opus | 5 / 4 | sonnet 72, haiku 23 |
| 22e515fd, 7cdf8718, f0b8660c | Sonnet (few Opus msgs) | 43 / 37 / 29 hands, 0 deleg | – |

Reading: on that PC the Opus main threads delegated as intended. The Opus waste there is art-copy doing its own search (Grep/Glob/Read ≈106 calls) before writing: it should get file paths from a scout. f0b8660c and b2e8a6ce have identical counts: likely the same session copied under two project dirs.

Missing from the copy: other projects' CR logs, `~/.claude/agents`. Long paths broke the copy (use robocopy or tar).
Agent files on that PC (`global/agents`, 11 files): architect **opus**/high, art-copy **opus**/xhigh, the 4 impeccable-* **inherit** (they run on the main model, Opus/Fable). coder, verifier and integrator are sonnet; scout and test-runner are haiku. performance-optimizer has no model line. This PC's 11-29 changes (architect → sonnet, impeccable-* → sonnet) are not on the other PC yet: copy `~/.claude/agents` over.
Re-run after the user updated `global/projects` (tally3.out.json): identical counts. Still only 3 project dirs (cc, cc-locationsite, ClaudeCodeProjects-locationsite) and the same 7 main sessions, so the update added no new sessions.

## Main-thread tool logging (uncommitted, 2026-11-29)

`hooks/sessionlog.ts`, `hooks/register.ts`, `tests/log.test.ts`, `README.md`: every `main` line gets `tools` (name → count, no inputs), `handsOn` (calls that ran), `guardBlocked` (guard refusals). Subagent calls (with `agentId`) excluded. Not compiled or tested (no package.json/types). Not committed.
