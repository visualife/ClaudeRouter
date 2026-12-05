# Opus orchestrator: fix and upgrade (2026-12-05)

## Finding

The orchestrator's main thread is rewritten to Fable by the router itself.

- `hooks/options.ts:23` `orchModel: 'fable'` is the default; `options.ts:21` turns orchestrator mode on by default.
- `hooks/register.ts:915-917` applies it: orchestrator on, main thread, `orchModel !== 'keep'` → the request goes out on Fable (Sonnet while `fableOut` is set).
- `options.ts:14` `locks: ['fable']` keeps a session on Fable once it is there.
- Nothing outside the repo forces a model: live settings say `model: sonnet`, no `ANTHROPIC_MODEL`, `CLAUDE_CODE_SUBAGENT_MODEL` empty.
- Sub-agents never start on Fable or Opus (`register.ts:1152` maps both to Sonnet), except the inherit path at `register.ts:1160` (orchestrator off, parent locked).
- Docs disagree with code: `HANDOFF.md:3` says Fable falls back to Opus; the code falls back to Sonnet (`register.ts:822, 832, 990`).

Not confirmed: the diff of e4eb218 and the session logs were not opened.

## Part 1: fix (one coder, then test-runner, then verifier)

Files: `hooks/options.ts`, `hooks/register.ts`, `hooks/route.ts` (read), `tests/`, `README.md`, `commands/cr-orchestrator.md`, `setup/orchestrator.md`.

1. `orchModel` default `'fable'` → `'opus'`. Fable only after `/cr-orchestrator model fable` or `/cr-fable`.
2. Update the comment at `options.ts:22` and the help text at `options.ts:85-107, 230-231` (suggested default becomes opus).
3. Fallback: when `orchModel` is `fable` and Fable is unavailable, fall back to Opus, not Sonnet (matches HANDOFF 0.6.2). When `orchModel` is `opus` and Opus is rate-limited, fall back to Sonnet. Rename `fableOut` handling only if needed; keep the hold timers.
4. Hold the model for the session: once the main-thread model is chosen, do not switch back when the hold ends in the middle of a session. Each switch re-reads the whole session uncached (caches are per model). Switch back only at the next session start or on an explicit command.
5. `register.ts:1160` inherit path: a Fable or Opus parent must not pass its model to sub-agents; map to Sonnet as `spawnModel` does.
6. Tests: default is opus; `/cr-orchestrator model fable` selects Fable; both fallbacks; no switch-back mid-session; inherit path gives Sonnet.
7. Log the main-thread model choice and its reason on the `main` line (`orchModel`, `fallback`, `person`), so the next log check can count wrong picks.

Done when: the test command passes (there is no runner in the repo yet: adding `package.json` with a runner is step 0 of this part), and a new orchestrator session logs `main` lines on Opus.

## Decision 2026-12-05 (replaces step 1 of Part 1)

The orchestrator main thread defaults to **Sonnet**, not Opus. Opus and Fable stay opt-in (`/cr-orchestrator model opus|fable`). The stronger model is consulted as a sub-agent with a short brief, so it never reads the session. Fallback chain for a person-selected model is unchanged: Fable → Opus → Sonnet.

## Part 1b: `/cr-consult` (one coder, after Part 1 lands; same files)

1. Command: `/cr-consult opus <question>` and `/cr-consult fable <question>`, with aliases `/cr-consult-opus` and `/cr-consult-fable`. No model given → opus. Follows the existing `/cr-orchestrator model …`, `/cr-creative …` style in `hooks/options.ts` and `commands/`.
   - The command is a shortcut for the owner, not the brief. `<question>` is the owner's own words, short or rough, and may be empty. Sonnet writes the brief: it quotes the owner's words unchanged under "Owner's question", then adds the context the consultant lacks (goal, state, options considered, constraints, paths, form of answer). With no words given, Sonnet states the open decision at this point of the session as the question.
   - Sonnet does not answer the question itself, reword the owner's intent or drop part of it. If the words are too ambiguous to brief, it asks the owner one question first.
   - Before launching, Sonnet shows the owner one line: the question as sent and the paths given. The answer comes back in full, not summarised.
2. Agent: new `consultant` agent file in `agents/` and `setup/agents/`, tools `Read, Glob, Grep` (read-only), effort high. It answers one question and writes nothing.
3. Model pass-through: `register.ts:~1152` maps opus and fable to sonnet for every sub-agent and `guard.ts:~83` lets Fable through only when the person chose it. A consult launched by the command counts as person-chosen and keeps its model; nothing else does.
4. Rules injected for the Sonnet main thread (in `setup/orchestrator.md`):
   - The consultant has no memory: it knows only what the brief says. It has not seen the session, the earlier consults or the plan.
   - Every consult brief is self-contained: goal, current state in a few lines, the exact question, the options already considered, the constraints, the file paths it may read, and the form of answer wanted.
   - A follow-up on the same question goes to the same consultant with SendMessage (it keeps its own context); a new question is a new consult.
   - The answer is saved to `plans/` before it is acted on, so the next consult can be given the path.
   - Consult without being asked for: a design choice with two or more real options, a failed verification, anything irreversible. Otherwise only on the command.
5. Log: a `consult` line with model, tokens in / cached / out, and the question's first line. `/cr-deck` lists consults separately.
6. Tests: command parsing (model, alias, default), pass-through only for consults, rules text present.

## Part 2: upgrade (from the Perplexity review, only what the code lacks)

1. Worker report envelope. Add a fixed closing block to every roster agent file in `setup/agents/`: `status` (done / blocked / needs_review), `files_changed`, `tests`, `risks`. Parse it in `hooks/sessionlog.ts` next to `verdictOf`. Text block, not JSON: the agents write prose reports.
2. Escalation rule. In `setup/orchestrator.md`: a task that fails verification is re-run once, that task only, one step up (effort first, then model). Log it as `escalated` with the reason. No code path for this exists today.
3. Main-thread share. `hooks/orchestrate.ts:277` sums tasks and agents only; add the main thread's tokens and print its share in `/cr-deck`.
4. Cold-rebuild check. Count from the logs how many main-thread model switches happened per session before and after Part 1 step 4.

## Not adopted

- Role classifier on API requests, `cacheNamespace`: the router is a hook engine, not a proxy; sub-agents already run in separate contexts and the cache is keyed by prefix and model.
- Mission state JSON file: `HANDOFF.md` and `plans/` already do this job and the guard already limits the orchestrator to them.
- Moving per-turn metadata to the end of the message: no per-turn text is injected; rules are injected once per session (`register.ts:297-309`).
- `max_tokens: 0` keep-warm: unverified; the current fork ping at 55 min works.

## Open question

Opus as orchestrator default reverses part of f480d86 ("Move router defaults off Opus"). HANDOFF records hourly limits being hit by Opus use. If limits return, the alternative is `orchModel: 'sonnet'` with Opus only for the verifier on risky changes.
