import type { On } from 'claude-code'
import { type Engine, expect, mock, test } from 'claude-code/testing'

import { CONSULT_COMMANDS, consultInstruction, parseConsult } from '../hooks/options'
import { consultLine, fromJsonl } from '../hooks/sessionlog'

// /cr-consult: the command appends one instruction and records a pending consult; the next consultant spawn keeps the chosen model.

const HOME = 'C:/Users/me'
const CWD = 'C:/work/site'
const CMD = { origin: { kind: 'composer' as const }, presentation: { isFullscreen: false, columns: 80 } }
const OPUS = 'claude-opus-5-5'
const FABLE = 'claude-fable-5-2'
const SONNET = 'claude-sonnet-5-5'

const file = (name: string, model: string, effort: string) => ['---', `name: ${name}`, 'description: test agent', `model: ${model}`, `effort: ${effort}`, '---', 'body'].join('\n')
const FILES: Record<string, string> = {
  [`${HOME}/.claude/agents/consultant.md`]: file('consultant', 'sonnet', 'medium'),
  [`${HOME}/.claude/agents/coder.md`]: file('coder', 'sonnet', 'medium'),
  [`${HOME}/.claude/orchestrator.md`]: '# Orchestrator rules\nYou manage. You never read code.\n',
}

const SPAWN = {
  tool_use_id: 'u1',
  prompt: 'Which of the two options keeps the migration reversible?',
  description: 'consult',
  subagentType: 'consultant',
  provider: { plugin: 'engine', tier: 'core' as const },
  parentModel: 'claude-sonnet-5-5',
  background: false,
  fork: false,
}

function world(on: On, failAppend = false) {
  const seen = { spawned: [] as (string | undefined)[], appended: [] as string[], written: {} as Record<string, string>, sent: [] as string[] }
  const clock = mock.clock(on, { now: Date.UTC(2026, 10, 18, 9, 30) })
  mock.env(on, { USERPROFILE: HOME })
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1000, window: 1_000_000, percent: 0 }, rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(Date.UTC(2026, 10, 18, 9, 50)).toISOString() }], cost: { usd: 0.01 } } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sess-1' }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))
  on('classic.StopFailure', () => ({}))
  on('ui.toast', () => ({ value: undefined }))
  on('session.append', (_$, e) => {
    if (failAppend) return { deny: 'append refused' }
    const content = (e as unknown as { message: { content: { text: string }[] } }).message.content
    seen.appended.push(content.map(c => c.text).join(''))
    return {}
  })
  on('fs.read', (_$, e) => {
    const path = e.path.split('\\').join('/')
    const text = seen.written[path] ?? FILES[path]
    if (text === undefined) throw new Error('ENOENT')
    return { value: text }
  })
  on('fs.write', (_$, e) => {
    seen.written[e.path.split('\\').join('/')] = e.text
    return { value: undefined }
  })
  on('fs.exists', (_$, e) => ({ value: (seen.written[e.path.split('\\').join('/')] ?? FILES[e.path.split('\\').join('/')]) !== undefined }))
  on('fs.list', () => ({ value: [] }))
  on('tool.call', () => ({ result: 'ok' }))
  on('agent.spawn', (_$, e) => {
    seen.spawned.push(e.model)
    return { model: e.model ?? 'claude-sonnet-5-5', agentId: `a${seen.spawned.length}` }
  })
  on('turn.step', async function* (_$, e) {
    seen.sent.push(`${e.model}/${e.effort}`)
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage: null }
  })
  return { ...seen, seen, clock }
}

const instructions = (seen: { appended: string[] }) => seen.appended.filter(t => t.startsWith('<cr-consult'))
const consultRows = (written: Record<string, string>) => fromJsonl(written[`${CWD}/.claude/cr-log.jsonl`] ?? '').filter(l => l.t === 'consult')

async function begin($: Engine) {
  await $.session.start({ cwd: CWD, surface: 'desktop', isInteractive: true })
  await $.turn.start({ turnId: 't1', text: 'decide the migration order' })
}

// ── Parsing ─────────────────────────────────────────────────────────────────────────────────────────────────

test('/cr-consult: the first word picks opus or fable, no word is opus, the question is kept unchanged', () => {
  expect(parseConsult('fable should we split the table?')).toEqual({ model: 'fable', effort: 'medium', question: 'should we split the table?' })
  expect(parseConsult('opus  should we split the table?')).toEqual({ model: 'opus', effort: 'medium', question: 'should we split the table?' })
  expect(parseConsult('FABLE why?')).toEqual({ model: 'fable', effort: 'medium', question: 'why?' })
  expect(parseConsult('should we split the table?')).toEqual({ model: 'opus', effort: 'medium', question: 'should we split the table?' })
  // a word that only starts with a model name is part of the question
  expect(parseConsult('opusculum or not?')).toEqual({ model: 'opus', effort: 'medium', question: 'opusculum or not?' })
})

test('/cr-consult: an optional effort word, before or after the model word, each at most once, only as the leading words', () => {
  expect(parseConsult('fable high why?')).toEqual({ model: 'fable', effort: 'high', question: 'why?' })
  expect(parseConsult('xhigh opus why?')).toEqual({ model: 'opus', effort: 'xhigh', question: 'why?' })
  expect(parseConsult('LOW why?')).toEqual({ model: 'opus', effort: 'low', question: 'why?' })
  // a repeated word, a third word or a word later in the text is the question
  expect(parseConsult('high high why?')).toEqual({ model: 'opus', effort: 'high', question: 'high why?' })
  expect(parseConsult('opus fable why?')).toEqual({ model: 'opus', effort: 'medium', question: 'fable why?' })
  expect(parseConsult('why high?')).toEqual({ model: 'opus', effort: 'medium', question: 'why high?' })
  // a first word that is neither a model nor an effort name starts the question
  expect(parseConsult('hightower or not?')).toEqual({ model: 'opus', effort: 'medium', question: 'hightower or not?' })
  expect(parseConsult('med why?')).toEqual({ model: 'opus', effort: 'medium', question: 'med why?' })
  // a first word that is a valid effort name is taken as the effort, never as the start of the question
  expect(parseConsult('high availability or cost?')).toEqual({ model: 'opus', effort: 'high', question: 'availability or cost?' })
})

test('/cr-consult: an empty question is allowed, with or without a model word', () => {
  expect(parseConsult('')).toEqual({ model: 'opus', effort: 'medium', question: '' })
  expect(parseConsult('   ')).toEqual({ model: 'opus', effort: 'medium', question: '' })
  expect(parseConsult('fable')).toEqual({ model: 'fable', effort: 'medium', question: '' })
  expect(parseConsult('high fable')).toEqual({ model: 'fable', effort: 'high', question: '' })
  expect(consultInstruction('opus', 'medium', '')).toMatch(/no words given/)
})

test('the aliases fix the model and keep every word as the question', () => {
  expect(CONSULT_COMMANDS).toEqual({ 'cr-consult': null, 'cr-consult-opus': 'opus', 'cr-consult-fable': 'fable' })
  expect(parseConsult('is this safe?', CONSULT_COMMANDS['cr-consult-opus'] ?? null)).toEqual({ model: 'opus', effort: 'medium', question: 'is this safe?' })
  expect(parseConsult('opus or fable for this?', CONSULT_COMMANDS['cr-consult-fable'] ?? null)).toEqual({ model: 'fable', effort: 'medium', question: 'opus or fable for this?' })
  // an alias still takes a leading effort word
  expect(parseConsult('high is this safe?', CONSULT_COMMANDS['cr-consult-opus'] ?? null)).toEqual({ model: 'opus', effort: 'high', question: 'is this safe?' })
  expect(parseConsult('xhigh opus or fable?', CONSULT_COMMANDS['cr-consult-fable'] ?? null)).toEqual({ model: 'fable', effort: 'xhigh', question: 'opus or fable?' })
})

test('the instruction quotes the question unchanged and carries the brief rules', () => {
  const text = consultInstruction('fable', 'high', 'Keep two tables or merge?\nSecond line')
  expect(text).toContain('model "fable", effort "high"')
  expect(text).toContain('Keep two tables or merge?\nSecond line')
  for (const rule of ['no memory', 'Owner\'s question', 'one line', 'plans/consult-<date>-<slug>.md', 'SendMessage', 'ambiguous']) expect(text).toContain(rule)
})

test('the log line keeps the model, the first line of the question (120 chars) and the outcome', () => {
  const line = consultLine(5, 2, { model: 'fable', effort: 'high', question: `${'q'.repeat(200)}\nsecond line`, outcome: 'used' })
  expect(line).toMatchObject({ t: 'consult', at: 5, n: 2, model: 'fable', effort: 'high', outcome: 'used' })
  expect((line.question as string).length).toBe(120)
  expect(consultLine(5, 2, { model: 'opus', effort: 'medium', question: 'a\nb', outcome: 'expired' }).question).toBe('a')
})

// ── Engine ──────────────────────────────────────────────────────────────────────────────────────────────────

test('the command appends one instruction and calls no model; the alias does the same', async ($, on) => {
  const w = world(on)
  await begin($)
  const reply = await $.command.run({ command: 'cr-consult', args: 'fable keep two tables?', ...CMD })
  expect(reply.text).toMatch(/consult queued/)
  expect(instructions(w)).toHaveLength(1)
  expect(instructions(w)[0]).toContain('keep two tables?')
  expect(w.spawned).toEqual([])
  expect(w.sent).toEqual([])
  await $.command.run({ command: 'cr-consult-opus', args: 'and the index?', ...CMD })
  expect(instructions(w)).toHaveLength(2)
  expect(instructions(w)[1]).toContain('model "opus", effort "medium"')
  await $.command.run({ command: 'cr-consult-opus', args: 'high and the index?', ...CMD })
  expect(instructions(w)[2]).toContain('model "opus", effort "high"')
})

test('a failed append starts no consult', async ($, on) => {
  const w = world(on, true)
  await begin($)
  expect((await $.command.run({ command: 'cr-consult', args: 'opus why?', ...CMD })).text).toMatch(/consult not started/)
  await $.agent.spawn({ ...SPAWN, model: 'opus' })
  expect(w.spawned[0]).toBe('sonnet')
})

test('a consultant spawned with a consult pending keeps opus, then fable', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'opus which order?', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'opus' })
  expect(w.spawned[0]).toBe('opus')
  await $.command.run({ command: 'cr-consult-fable', args: 'which order?', ...CMD })
  // the Agent call forgot the model: the chosen one is still sent
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2' })
  expect(w.spawned[1]).toBe('fable')
  // the consultant's own requests then pass the guard untouched
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, agentId: 'a2', model: FABLE, effort: 'high', messageCount: 1 })) { /* drain */ }
  expect(w.sent.at(-1)).toBe(`${FABLE}/medium`)
})

test('a consult with high sends the consultant's own request at high, whatever the request carries; the log line has the effort', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'high opus which order?', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'opus' })
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, agentId: 'a1', model: OPUS, effort: 'medium', messageCount: 1 })) { /* drain */ }
  expect(w.sent.at(-1)).toBe(`${OPUS}/high`)
  expect(consultRows(w.written)[0]).toMatchObject({ model: 'opus', effort: 'high', outcome: 'used' })
})

test('a consultant spawned with no consult pending is sent to Sonnet', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'opus' })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2', model: 'fable' })
  expect(w.spawned).toEqual(['sonnet', 'sonnet'])
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u3' })
  // no model on the call: the agent file's own model (Sonnet) is kept, so the spawn goes through with none set
  expect(w.spawned[2]).toBeUndefined()
})

test('another agent spawned while a consult is pending is not raised and does not consume it', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'opus which order?', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', subagentType: 'coder', prompt: 'list the files under src', description: 'list' })
  // the coder file sets its model, so the call passes through unchanged (none set)
  expect(w.spawned[0]).toBeUndefined()
  expect(consultRows(w.written)).toHaveLength(0)
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2', model: 'opus' })
  expect(w.spawned[1]).toBe('opus')
})

test('the pending state clears after use: a second consultant is sent to Sonnet, and the log has one used line', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'fable which order?\nmore detail', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'fable' })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2', model: 'fable' })
  expect(w.spawned).toEqual(['fable', 'sonnet'])
  const rows = consultRows(w.written)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ model: 'fable', effort: 'medium', question: 'which order?', outcome: 'used' })
})

test('a consult nobody used expires after 10 minutes and is logged as expired', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'opus which order?', ...CMD })
  await w.clock.advance(11 * 60_000)
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'opus' })
  expect(w.spawned[0]).toBe('sonnet')
  const rows = consultRows(w.written)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ model: 'opus', outcome: 'expired' })
})

test('an Opus consultant's own request goes out on Opus', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-consult', args: 'opus which order?', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'opus' })
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, agentId: 'a1', model: OPUS, effort: 'high', messageCount: 1 })) { /* drain */ }
  expect(w.sent.at(-1)).toBe(`${OPUS}/medium`)
})

test('Fable out of usage: a Fable consultant goes out on Opus, another sub-agent on Sonnet', async ($, on) => {
  const w = world(on)
  await begin($)
  await $.command.run({ command: 'cr-orchestrator', args: 'model fable', ...CMD })
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: FABLE, effort: 'high', messageCount: 1 })) { /* drain */ }
  await $.turn.complete({ turnId: 't1', reason: 'answer', isAborted: false, durationMs: 1, answer: '', usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, model: FABLE } })
  await $.classic.StopFailure({ error: 'rate_limit', error_details: 'usage limit reached' } as never)
  await $.command.run({ command: 'cr-consult', args: 'fable which order?', ...CMD })
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u1', model: 'fable' })
  expect(w.spawned[0]).toBe('fable')
  await $.turn.start({ turnId: 't2', text: 'decide the migration order' })
  for await (const _ of $.turn.step({ turnId: 't2', index: 0, agentId: 'a1', model: FABLE, effort: 'high', messageCount: 1 })) { /* drain */ }
  expect(w.sent.at(-1)).toBe(`${OPUS}/medium`)
  await $.agent.spawn({ ...SPAWN, tool_use_id: 'u2', subagentType: 'coder', prompt: 'list the files under src', description: 'list' })
  for await (const _ of $.turn.step({ turnId: 't2', index: 1, agentId: 'a2', model: FABLE, effort: 'medium', messageCount: 1 })) { /* drain */ }
  expect(w.sent.at(-1)).toBe(`${SONNET}/medium`)
})
