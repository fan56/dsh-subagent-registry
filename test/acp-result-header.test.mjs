import assert from 'node:assert/strict'
import {
  AGY_THINKING_LEVELS,
  formatAgyResultHeader,
  isPureResultHeader,
  parseAgyResultHeader,
  stripResultHeader,
} from '../src/acp/result-header.ts'

const full = {
  model: 'gemini-3.8-flash',
  elapsedSeconds: 1.2,
  thinking: 'high',
  tokens: 128,
  toolCalls: 3,
}

// Format/parse round-trip for all segments.
const fullLine = formatAgyResultHeader(full)
assert.equal(fullLine, '[agy · gemini-3.8-flash · 1.2s · high · 128 tokens · 3 tool calls]')
assert.deepEqual(parseAgyResultHeader(fullLine), {
  model: 'gemini-3.8-flash',
  elapsedSeconds: 1.2,
  thinking: 'high',
  tokens: 128,
  toolCalls: 3,
})

// All four thinking tiers and `default` round-trip.
for (const thinking of AGY_THINKING_LEVELS) {
  const line = formatAgyResultHeader({ ...full, thinking })
  assert.equal(parseAgyResultHeader(line).thinking, thinking, `thinking ${thinking}`)
}

// Segments 4-6 may be absent independently; the remaining ones never shift.
const cases = [
  { label: 'thinking only', input: { model: 'm', elapsedSeconds: 3, thinking: 'low' }, expected: { thinking: 'low', tokens: null, toolCalls: null } },
  { label: 'tokens only', input: { model: 'm', elapsedSeconds: 3, tokens: 7 }, expected: { thinking: null, tokens: 7, toolCalls: null } },
  { label: 'tool calls only', input: { model: 'm', elapsedSeconds: 3, toolCalls: 2 }, expected: { thinking: null, tokens: null, toolCalls: 2 } },
  { label: 'thinking + tokens', input: { model: 'm', elapsedSeconds: 3, thinking: 'xhigh', tokens: 9 }, expected: { thinking: 'xhigh', tokens: 9, toolCalls: null } },
  { label: 'thinking + tool calls', input: { model: 'm', elapsedSeconds: 3, thinking: 'medium', toolCalls: 1 }, expected: { thinking: 'medium', tokens: null, toolCalls: 1 } },
  { label: 'tokens + tool calls', input: { model: 'm', elapsedSeconds: 3, tokens: 4, toolCalls: 6 }, expected: { thinking: null, tokens: 4, toolCalls: 6 } },
  { label: 'none', input: { model: 'm', elapsedSeconds: 3 }, expected: { thinking: null, tokens: null, toolCalls: null } },
]
for (const { label, input, expected } of cases) {
  const line = formatAgyResultHeader(input)
  const parsed = parseAgyResultHeader(line)
  assert.equal(parsed.model, 'm', label)
  assert.equal(parsed.elapsedSeconds, 3, label)
  assert.equal(parsed.thinking, expected.thinking, label)
  assert.equal(parsed.tokens, expected.tokens, label)
  assert.equal(parsed.toolCalls, expected.toolCalls, label)
}

// Illegal token counts drop the segment instead of emitting an unparsable one.
const illegalTokens = formatAgyResultHeader({ model: 'm', elapsedSeconds: 1, tokens: Number.NaN, toolCalls: 2 })
assert.equal(illegalTokens, '[agy · m · 1.0s · 2 tool calls]')
assert.equal(parseAgyResultHeader(illegalTokens).tokens, null)

// Old three-segment header still parses with absent segments as null.
const legacy = '[agy · legacy-model · 2.5s]'
assert.deepEqual(parseAgyResultHeader(legacy), {
  model: 'legacy-model',
  elapsedSeconds: 2.5,
  thinking: null,
  tokens: null,
  toolCalls: null,
})

// Pure-result-header determination: first line is a header, remainder is blank.
assert.equal(isPureResultHeader('[agy · m · 1.0s]'), true)
assert.equal(isPureResultHeader('[agy · m · 1.0s]\n'), true)
assert.equal(isPureResultHeader('[agy · m · 1.0s]\n  \n'), true)
assert.equal(isPureResultHeader('[agy · m · 1.0s]\npartial answer'), false)
assert.equal(isPureResultHeader('partial answer\n[agy · m · 1.0s]'), false)
assert.equal(isPureResultHeader('not a header'), false)
assert.deepEqual(stripResultHeader('[agy · m · 1.0s]\npartial'), {
  header: parseAgyResultHeader('[agy · m · 1.0s]'),
  rest: 'partial',
})
assert.deepEqual(stripResultHeader('plain text'), { header: null, rest: 'plain text' })

// Known limitation: a model name containing `]` is kept verbatim; parsing
// splits on ` · `, so later segments are not truncated at the `]`.
const bracketModel = formatAgyResultHeader({ ...full, model: 'wei]rd' })
assert.equal(bracketModel, '[agy · wei]rd · 1.2s · high · 128 tokens · 3 tool calls]')
const bracketParsed = parseAgyResultHeader(bracketModel)
assert.equal(bracketParsed.model, 'wei]rd')
assert.equal(bracketParsed.elapsedSeconds, 1.2)
assert.equal(bracketParsed.tokens, 128)
assert.equal(bracketParsed.toolCalls, 3)

// Known limitation: a model name equal to a thinking tier is consumed as the
// thinking segment, so the header cannot round-trip its model.
const tierModel = formatAgyResultHeader({ model: 'high', elapsedSeconds: 5 })
assert.equal(tierModel, '[agy · high · 5.0s]')
assert.equal(parseAgyResultHeader(tierModel), null)

// Malformed inputs return null rather than throwing.
for (const bad of ['', 'agy · m · 1s', '[agy · m]', '[other · m · 1s]', '[agy · 1s]', '[agy · m · 1s · junk · extra]', undefined, null, 42]) {
  assert.equal(parseAgyResultHeader(bad), null, `bad input ${String(bad)}`)
}

console.log('Agy result-header format/parse checks passed (round-trip, gaps, legacy, pure header, limits).')
