# HANDOFF

2026-12-03: version 0.6.2. Fable now falls back to Opus whenever it is unavailable (overloaded, model not found, not on the plan, access error), not only on usage rate limits (`isFableUnavailable` in `hooks/register.ts`). The default for flagship creative work is Opus `medium` (craft copy on Opus too); `creativeCap` stays `xhigh` as a ceiling only; `/cr-creative fable` still selects Fable. Tests were updated but not run: no runner in the repo.

## Sonnet orchestrator and /cr-consult (2026-12-05, uncommitted, branch sonnet-defaults)

Plan and decisions: `plans/opus-orchestrator.md` (its Part 1 still describes the first, replaced Opus default; the "Decision 2026-12-05" section is the current one).

**Cause found:** the orchestrator main thread ran on Fable because `orchModel: 'fable'` was the coded default in `hooks/options.ts`, applied at turn.step in `hooks/register.ts`. Nothing outside the repo forced a model.

**Changed (not run: no test runner, no tsc on this machine; one verifier read the diff):**
- `orchModel` default is `sonnet`. Opus and Fable only via `/cr-orchestrator model opus|fable`, `/cr-fable` or a pin.
- Main-thread fallback: Fable out → Opus, Opus out → Sonnet. This replaces the Fable → Sonnet fallback and makes the 0.6.2 line above true for the main thread.
- Session hold (`mainHold`): after a fallback, no switch back in the same session; reset at session.start or by a person's model command.
- Inherit path: an Opus or Fable parent no longer passes its model to sub-agents.
- `main` log lines carry `modelWhy`; new `t:'consult'` lines with `outcome: used|expired`.
- `/cr-consult [opus|fable] <question>` plus `/cr-consult-opus`, `/cr-consult-fable` (default opus, question may be empty). It appends an instruction to the main thread and sets a pending consult (10 min). Only the next `consultant` spawn keeps Opus or Fable. A Fable consultant goes to Opus while Fable is out.
- Consult effort: default `medium` for Opus and Fable (`CONSULT_EFFORT`), optional effort word `low|medium|high|xhigh` in either order with the model (`/cr-consult opus high <question>`). A question whose first word is an effort name is read as the effort. The consult's effort is held on the consultant's requests and overrides its frontmatter, the Agent-call effort and `CLAUDE_CODE_EFFORT_LEVEL`; whether the env override should win is not decided.
- New agent `consultant` (Read, Glob, Grep) in `agents/` and `setup/agents/`. `setup/orchestrator.md`: consultant row, "Consult" section (no memory, owner's words quoted unchanged, answer saved to `plans/consult-<date>-<slug>.md`), and the rule that workers run commands in the foreground with a timeout.
- Tests: new `tests/orchfallback.test.ts`, `tests/consult.test.ts`; `tests/orchestrator.test.ts` and `tests/passthrough.test.ts` updated.

**Verifier result:** main-thread logic passed by reading; six defects found and then fixed by a coder; those fixes were not re-verified.

**Open:**
- Nothing has been executed. First live session is the test. Watch for: does `/cr-consult` start a turn at once or wait for the next message (the 10 min expiry may then be too short); does the command stub ("print the reply, no tool call") win over the instruction to launch the consultant; is an Opus consultant's first request held on Opus; does the engine accept the repeated turnId in the new Fable-out test.
- Decided 2026-12-05 (owner): an Agent call with an explicit `model: opus|fable` keeps passing through for non-consultant agents (the spawn chain's `: e.model` branch), so a worker can be raised on purpose. Do not block it.
- Committed 2026-12-05 as `132a764` on sonnet-defaults (0.6.3, 32 files), not pushed. This HANDOFF edit came after the commit.
- Installed on this PC 2026-12-05: `claude plugin marketplace update router-mods`, then `claude plugin update agent-ClaudeRouter@router-mods -s user` and `-s project` (0.6.0 → 0.6.3; cache now holds 0.6.0, 0.6.2, 0.6.3). The marketplace source `C:\Users\studi\Documents\GitHub\ClaudeRouter` is a symlink to `O:\claude\GitHub\ClaudeRouter`. `~/.claude/orchestrator.md` replaced from `setup/` (backup `orchestrator.md.bak-2026-12-05`; the live file had nothing the repo copy lacked) and `~/.claude/agents/consultant.md` added. Sessions need a restart or `/reload-plugins`.
- Other PC: not updated. Pull, run the same two plugin commands, copy `setup/orchestrator.md` and `setup/agents/consultant.md`.
- Possible line-ending changes in `types/index.d.ts` and `tests/consult.test.ts`.
- Lesson: the first coder stalled three times waiting on its own background command and was stopped; it had left a duplicated block in `hooks/register.ts`.
- Not started: Part 2 of the plan (worker report block, escalation rule, main-thread share in `/cr-deck`, model-switch count).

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

## Log check (2026-12-02)

Source: `.claude/cr-log.jsonl`, lines 121+ (since 2026-11-29). Spare logs and the plugin-cache copy not read.
- Keep-warm: armed 8, heartbeat 36, skipped 58 (all `not-due`), ping 4, ping-failed 1, closed 2. Max 2 pings per window. Line 504 ping-failed `not-answered`, after a rate-limit probe at line 503 (Opus five_hour 100%); that window closed as `failed-ping`, the other on `deadline`.
- Main lines: Opus 56, Fable 18, Sonnet 0. handsOn/guardBlocked: aa192863 (Opus) 3/0, 2ea29c95 (Fable) 6/1, line 632 (Fable) 2/0.
- Launches: 38, none on Opus or Fable (baseline 32 Opus). scout 12, coder 13, test-runner 6, verifier 2, integrator 2, architect 1 (sonnet), web-fetch 1, claude-code-guide 1. No art-copy launch in the period.
- Ends: 50 lines for 38 launches (resumed agents log an end each time). maxTurns 8: scout 6 (3 agents, 2 each), integrator 2 (one agent). failed 2: verifier (line 486), architect (line 494), both shortly before the rate-limit probe at 503; cause not confirmed.
- Open: scout's 12-turn limit is too low for log reading (hit twice in this check).
- Other project logs, 12-01/12-02 UTC: GBP 12-01 main Fable 2, Opus 18, Sonnet 27; pings Opus 6, Sonnet 6, ping-failed 10 (`not-answered`). locationsite 12-02 main Fable 39 (one session, handsOn 10, guardBlocked 2), Fable pings 2. No agent launched on Fable or Opus in either.
- Fable on workers (transcripts, 2026-12-02): none. Sub-agent files by dominant model: locationsite deb026cc 21 files (sonnet 11, haiku 10), GBP c70eb5c1 11 (sonnet 9, haiku 2), ClaudeRouter aa192863 9 (sonnet 7, haiku 2). Fable was the main thread: deb026cc 228 assistant lines, c70eb5c1 29 (plus opus 23, sonnet 139). Live settings: `CLAUDE_CODE_SUBAGENT_MODEL` = sonnet, `model` = sonnet, no Fable in settings or backups; agents all haiku/sonnet, art-copy opus. Log agent `model` comes from `result.model` (`hooks/register.ts:1168`). Not checked: the few opus-mention lines inside sub-agent files; other sessions.
- Context diet: report in `plans/context-diet.md`. Live `~/.claude` is readable from this session (scout read it).
- ClaudeRouter profile applied (2026-12-02): new `.claude/settings.json` (untracked, not git-ignored, not committed). `enabledPlugins` 42 keys: true for `agent-ClaudeRouter@router-mods`, `cache-tax@claude-code-mods`, `mattpocock-skills@mattpocock`, `github@anthropic-plugin-directory`; the other 38 false (includes `n8n-mcp-skills@n8n-mcp-skills` and every `@synced`). `permissions.deny`: `Agent(impeccable-asset-producer)`, `Agent(impeccable-documenter)`, `Agent(impeccable-finish-reviewer)`, `Agent(impeccable-manual-edit-applier)`, `Agent(performance-optimizer)`. Observed in the running session: those 5 agents left the roster at once. Result, new ClaudeRouter session `/context` (2026-12-02, owner screenshot): 105.6K sent against the 105.8K baseline, so no real gain. Skills 9.9K unchanged, system tools 34K, Messages 28.2K, MCP tools 15.9K, system prompt 9.6K, MCP instructions 5.4K (was 6.1K), memory 1K (was 2K), agents 1.2K and still 16 listed, deferred MCP 387.9K with 583 tools (was 436.3K, 658). The router bar still showed `logo-design`, `gsap-skills` +25 plugins, both set false in the file. Conclusion: project-level `enabledPlugins` false did not remove plugin skills in the desktop app, for `@synced` and marketplace plugins alike; the `Agent()` deny hides agents from the roster but not from the `/context` count. The small drops match one connector disconnecting, not the file. Not checked: whether the keys are spelled as the app expects (the coder wrote them by hand from one read of the user block); whether the CLI honours the file. Context7 is a connector, not a plugin: untouched. Connectors are not changed by this file; the owner toggles them with `/mcp` (keep GitHub, Context7; off: Vercel, Supabase, Figma, n8n, DataForSEO, analytics-mcp, twenty, caveman).
- `/context` baseline, new session in empty folder `ClaudeCodeProjects\hi` (2026-12-02, from the user): 105.8K of 200K sent (confirmed by first-assistant usage in transcript 18710e9f: input 2, cache write 59,841, cache read 45,925); the 33K autocompact reserve is on top, not inside. Sent: system tools 34K, Messages 27K, MCP tools loaded 15.9K, skills 9.9K, system prompt 9.6K, MCP instructions 6.1K, memory 2K, agents 1.2K (16). Messages at start, scout estimates only (ran out of turns): deferred tool-name list (590-658 names; Vercel ~190, n8n ~85, Figma ~65, Supabase ~50, GitHub ~40), n8n-mcp-skills SessionStart hook in full (~13K chars, not a 2K preview), orchestrator rules (~12K chars), agent listing, both CLAUDE.md (~2.4K chars each), a Stripe SessionStart hint. Transcript records hold duplicate copies, so char counts there overstate. Deferred, not loaded: MCP 436.3K (658 tools, Vercel about half), system tools 27.3K. Open: what the 27K Messages holds at start (deferred-name list, hook output, skill/agent listings: unverified). Test keys `sales@synced`/`design@synced` false are in ClaudeRouter `.claude/settings.local.json`; result not read yet.
- Start-context inventory (2026-12-02): `~/.claude/settings.json` has 13 of 41 plugins true, yet sessions list skills from plugins set false (sales, stripe, cloudflare, design, figma). The n8n SessionStart injection is not in settings.json (probably the n8n-mcp-skills plugin, unverified). GBP and locationsite start files are small (HANDOFF 36 and 47 lines). Research prompt for the context diet was given to the user in chat; target report `plans/context-diet.md`.

## Setup folder (2026-12-03)

- `setup/` added: the 7 roster agents, `orchestrator.md`, `routing/*.md`, `hooks/jev_rules.py`, `settings-snippet.json` and `INSTALL.md` (second-PC guide). Copies, not linked; no secrets or hard-coded user paths found in them. Not committed.
- `~/.claude/orchestrator.md`: architect row fixed from opus to sonnet (high), and "outside architect and art-copy" became "outside art-copy". The table was the stale side (architect moved to sonnet earlier).
- art-copy effort lowered xhigh -> medium (Opus 5.5 at medium is the stated default; raise per call when needed). Changed in `~/.claude/agents/art-copy.md` and the orchestrator.md table.
- `~/.claude/settings.json`: `CLAUDE_CODE_AUTO_COMPACT_WINDOW` raised 200000 -> 400000 on this PC. Backup: `settings.json.bak-2026-12-03`.
- MAP.md does not exist in this repo, so no setup/ entry was added.
- Open: `n8n-mcp-skills` is enabled at user level and disabled in this project's `.claude/settings.json`, yet still loads in desktop sessions. Cause not found.
