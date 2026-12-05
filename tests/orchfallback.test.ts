import type { On } from 'claude-code'
import { type Engine, expect, mock, test } from 'claude-code/testing'

import { DEFAULT_OPTIONS, applyArgs } from '../hooks/options'
import { fromJsonl } from '../hooks/sessionlog'

// The orchestrator's main thread: Sonnet by default, Opus or Fable only when chosen, fallback Fable -> Opus -> Sonnet, and a fallback
// holds for the rest of the session (a switch back would re-read the whole session uncached).

const HOME = 'C:/Users/me'
const CWD = 'C:/work/site'
const CMD = { origin: { kind: 'composer' as const }, presentation: { isFullscreen: false, columns: 80 } }
const FABLE = 'claude-fable-5-2'
const OPUS = 'claude-opus-5-5'
const SONNET = 'claude-sonnet-5-5'
const NOW = Date.UTC(2026, 10, 18, 9, 30)
const FILES: Record<string, string> = { [`${HOME}/.claude/orchestrator.md`]: '# Orchestrator rules\nYou manage.\n' }
const SPAWN = { tool_use_id: 'u1', prompt: 'write the tests for the login flow', description: 'write tests', subagentType: 'general-purpose', provider: { plugin: 'engine', tier: 'core' as const }, parentModel: FABLE, background: true, fork: false }

// A session with the orchestrator rules present (so the orchestrator is on) and a log that can be read back
function world(on: On) {
  const sent: string[] = []
  const spawned: (string | undefined)[] = []
  const written: Record<string, string> = {}
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { USERPROFILE: HOME })
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1000, window: 1_000_000, percent: 0 }, rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(NOW + 20 * 60_000).toISOString() }], cost: { usd: 0 } } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sess-1' }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  on('ui.toast', () => ({ value: undefined }))
  on('classic.StopFailure', () => ({}))
  on('fs.read', (_$, e) => {
    const path = e.path.split('\\').join('/')
    const text = written[path] ?? FILES[path]
    if (text === undefined) throw new Error('ENOENT')
    return { value: text }
  })
  on('fs.write', (_$, e) => {
    written[e.path.split('\\').join('/')] = e.text
    return { value: undefined }
  })
  on('fs.exists', (_$, e) => ({ value: (written[e.path.split('\\').join('/')] ?? FILES[e.path.split('\\').join('/')]) !== undefined }))
  on('fs.list', () => ({ value: [] }))
  on('agent.spawn', (_$, e) => {
    spawned.push(e.model)
    return { model: e.model ?? 'inherited', agentId: 'a1' }
  })
  on('turn.step', async function* (_$, e) {
    sent.push(`${e.model}/${e.effort}`)
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage: null }
  })
  return { sent, spawned, written, clock }
}

const start = ($: Engine) => $.session.start({ cwd: CWD, surface: 'desktop', isInteractive: true })
const run = ($: Engine, command: string, args: string) => $.command.run({ command, args, ...CMD })
// One main-thread request; the engine's own model is whatever the session started on (Sonnet unless said)
async function step($: Engine, id: string, model = SONNET) {
  await $.turn.start({ turnId: id, text: 'plan the work' })
  for await (const _ of $.turn.step({ turnId: id, index: 0, model, effort: 'high', messageCount: 1 })) { /* drain */ }
  await $.turn.complete({ turnId: id, reason: 'answer', isAborted: false, durationMs: 1000, answer: '', usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, model } })
}
const fail = ($: Engine, error: string, details = 'usage limit reached') => $.classic.StopFailure({ error, error_details: details } as never)
const mainWhy = (written: Record<string, string>) => {
  const path = Object.keys(written).find(p => p.endsWith('.jsonl'))
  return fromJsonl(path ? (written[path] ?? '') : '').filter(l => l.t === 'main').map(l => l.modelWhy)
}

test('the default orchestrator model is sonnet; opus and fable only when chosen', async ($, on) => {
  expect(DEFAULT_OPTIONS.orchModel).toBe('sonnet')
  expect(applyArgs('orchestrator model opus', DEFAULT_OPTIONS, 0).next).toMatchObject({ orchModel: 'opus' })
  expect(applyArgs('orchestrator model fable', DEFAULT_OPTIONS, 0).next).toMatchObject({ orchModel: 'fable' })
  const { sent } = world(on)
  await start($)
  await step($, 't1', OPUS)
  expect(sent[0]).toBe(`${SONNET}/high`)
  await step($, 't2', FABLE)
  expect(sent[1]).toBe(`${SONNET}/high`)
  expect((await run($, 'cr-orchestrator', 'model opus')).text).toMatch(/^orchestrator model: opus/)
  await step($, 't3')
  expect(sent[2]).toBe(`${OPUS}/high`)
  expect((await run($, 'cr-orchestrator', 'model fable')).text).toMatch(/^orchestrator model: fable · Opus while Fable is out of usage/)
  await step($, 't4')
  expect(sent[3]).toBe(`${FABLE}/high`)
})

test('sonnet has no fallback: a failure on the default manager changes nothing', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await step($, 't1')
  await fail($, 'rate_limit')
  await fail($, 'overloaded', 'Overloaded')
  await step($, 't2')
  expect(sent[1]).toBe(`${SONNET}/high`)
})

test('Fable out of usage: a Fable manager goes to Opus, not Sonnet', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model fable')
  await step($, 't1')
  expect(sent[0]).toBe(`${FABLE}/high`)
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
})

test('Fable unavailable (model not found) also goes to Opus', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model fable')
  await step($, 't1')
  await fail($, 'not_found', 'model: claude-fable-5-2 not found')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
})

test('Opus out of usage: an Opus manager goes to Sonnet', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model opus')
  await step($, 't1')
  expect(sent[0]).toBe(`${OPUS}/high`)
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${SONNET}/high`)
})

test('the whole chain: Fable out goes to Opus, then Opus unavailable goes to Sonnet', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model fable')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
  await fail($, 'overloaded', 'Overloaded')
  await step($, 't3')
  expect(sent[2]).toBe(`${SONNET}/high`)
})

test('a failure that is not a usage cap or an unavailable model changes nothing', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model opus')
  await step($, 't1')
  await fail($, 'network_error', 'ECONNRESET')
  await fail($, 'timeout', 'request timed out')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
})

test('no switch back within a session after the hold timer ends; a new session returns to the configured model', async ($, on) => {
  const { sent, clock } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model fable')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
  // the rate-limit window resets in 20 minutes: well past it, Fable is not tried again
  for (let i = 0; i < 6; i++) await clock.advance(10 * 60_000)
  await step($, 't3')
  expect(sent[2]).toBe(`${OPUS}/high`)
  await start($)
  await step($, 't4')
  expect(sent[3]).toBe(`${FABLE}/high`)
})

test('a model command ends the hold', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model opus')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${SONNET}/high`)
  await run($, 'cr-orchestrator', 'model opus')
  await step($, 't3')
  expect(sent[2]).toBe(`${OPUS}/high`)
})

test('fableFallback off turns the Opus fallback off too', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model opus')
  await run($, 'cr-fable', 'off')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[1]).toBe(`${OPUS}/high`)
})

test('fableFallback off: a Fable main thread is not swapped after a rate limit', async ($, on) => {
  const { sent } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model fable')
  await run($, 'cr-fable', 'off')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  expect(sent[0]).toBe(`${FABLE}/high`)
  expect(sent[1]).toBe(`${FABLE}/high`)
})

test('inherit path: an Opus or Fable parent never hands its model to a sub-agent', async ($, on) => {
  const { spawned } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'off')
  await $.turn.start({ turnId: 't1', text: 'split the task' })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', parentModel: FABLE })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2', parentModel: OPUS })
  expect(spawned).toEqual(['sonnet', 'sonnet'])
})

test('the main log line says why the model was chosen: orchModel, fallback, person', async ($, on) => {
  const { written } = world(on)
  await start($)
  await run($, 'cr-orchestrator', 'model opus')
  await step($, 't1')
  await fail($, 'rate_limit')
  await step($, 't2')
  await run($, 'cr-pin', 'haiku')
  await step($, 't3')
  expect(mainWhy(written)).toEqual(['orchModel', 'fallback', 'person'])
})
