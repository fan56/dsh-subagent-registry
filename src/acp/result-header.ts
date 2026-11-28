/**
 * Result-header grammar shared by the ACP run path (producer) and the web
 * panel (consumer). Pure functions only: no node, host or Remote imports, so
 * the client bundle can import this module directly.
 *
 * Grammar (§2.2): `[agy · <model> · <elapsed>s · <thinking|default> · <tokens> tokens · <toolCalls> tool calls]`
 * Segments 4-6 are optional and may be missing independently of each other.
 *
 * @module acp/result-header
 */

/** Thinking tiers agy confirms plus `default` for the unset case. */
export type AgyThinkingLevel = 'low' | 'medium' | 'high' | 'xhigh' | 'default'

export const AGY_THINKING_LEVELS: readonly AgyThinkingLevel[] = ['low', 'medium', 'high', 'xhigh', 'default']

/** Producer input; the last three fields are optional and independently skippable. */
export interface AgyResultHeaderInput {
  readonly model: string
  /** Seconds, rendered with one decimal to match the existing run.ts output. */
  readonly elapsedSeconds: number
  readonly thinking?: AgyThinkingLevel | string
  readonly tokens?: number
  readonly toolCalls?: number
}

/** Consumer view of one header; every absent segment is `null`. */
export interface ParsedAgyResultHeader {
  readonly model: string | null
  readonly elapsedSeconds: number | null
  readonly thinking: string | null
  readonly tokens: number | null
  readonly toolCalls: number | null
}

const ELAPSED_RE = /^\d+(?:\.\d+)?s$/
const TOKENS_RE = /^(\d+) tokens$/
const TOOL_CALLS_RE = /^(\d+) tool calls$/

function isThinking(value: unknown): value is AgyThinkingLevel {
  return typeof value === 'string' && (AGY_THINKING_LEVELS as readonly string[]).includes(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function seconds(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(1)
}

/**
 * Build the header line. A thinking value outside the confirmed tiers and a
 * non-integer/negative token or tool-call count are dropped rather than
 * producing a segment the parser cannot recognise.
 */
export function formatAgyResultHeader(input: AgyResultHeaderInput): string {
  const segments = ['agy', input.model, `${seconds(input.elapsedSeconds)}s`]
  if (isThinking(input.thinking)) segments.push(input.thinking)
  if (isCount(input.tokens)) segments.push(`${input.tokens} tokens`)
  if (isCount(input.toolCalls)) segments.push(`${input.toolCalls} tool calls`)
  return `[${segments.join(' · ')}]`
}

/**
 * Parse the first line of a text block. Segments are recognised by lexical
 * shape, so any of the last three may be absent without shifting the others.
 * Malformed input returns `null`; it never throws.
 *
 * Known limitation: a model name equal to a thinking tier is consumed as the
 * thinking segment, and a model name containing `]` is kept verbatim (the
 * parser splits on ` · ` rather than matching a bracketed group).
 */
export function parseAgyResultHeader(text: string): ParsedAgyResultHeader | null {
  if (typeof text !== 'string') return null
  const firstLine = text.split(/\r?\n/, 1)[0].trim()
  if (!firstLine.startsWith('[') || !firstLine.endsWith(']')) return null
  const parts = firstLine.slice(1, -1).split(' · ')
  if (parts[0] !== 'agy' || parts.length < 3) return null

  const parsed: {
    model: string | null
    elapsedSeconds: number | null
    thinking: string | null
    tokens: number | null
    toolCalls: number | null
  } = { model: null, elapsedSeconds: null, thinking: null, tokens: null, toolCalls: null }
  let modelTaken = false

  for (let index = 1; index < parts.length; index++) {
    const part = parts[index]
    if (ELAPSED_RE.test(part)) {
      if (parsed.elapsedSeconds !== null) return null
      parsed.elapsedSeconds = Number.parseFloat(part.slice(0, -1))
    } else if (isThinking(part)) {
      if (parsed.thinking !== null) return null
      parsed.thinking = part
    } else if (TOKENS_RE.test(part)) {
      if (parsed.tokens !== null) return null
      parsed.tokens = Number.parseInt(TOKENS_RE.exec(part)![1], 10)
    } else if (TOOL_CALLS_RE.test(part)) {
      if (parsed.toolCalls !== null) return null
      parsed.toolCalls = Number.parseInt(TOOL_CALLS_RE.exec(part)![1], 10)
    } else if (!modelTaken) {
      parsed.model = part
      modelTaken = true
    } else {
      return null
    }
  }

  if (parsed.model === null || parsed.elapsedSeconds === null) return null
  return parsed
}

/**
 * Whether a text block is only a result header: first line parses, everything
 * after it is blank. Used by the foreground settle path to avoid counting a
 * bare header as partial output.
 */
export function isPureResultHeader(text: string): boolean {
  if (typeof text !== 'string') return false
  const lines = text.split(/\r?\n/)
  if (parseAgyResultHeader(lines[0]) === null) return false
  return lines.slice(1).every(line => line.trim() === '')
}

/** Split a text block into its parsed header (if any) and the remaining text. */
export function stripResultHeader(text: string): { header: ParsedAgyResultHeader | null; rest: string } {
  if (typeof text !== 'string') return { header: null, rest: text }
  const lines = text.split(/\r?\n/)
  const header = parseAgyResultHeader(lines[0])
  return header === null ? { header: null, rest: text } : { header, rest: lines.slice(1).join('\n') }
}
