/**
 * Drive one `agy acp` child through a fresh ACP session and publish it as a
 * host `SubagentRun`. The wire driver lives in `acp/ndjson`; this module owns
 * process lifecycle, cancellation, two timeouts, output folding, permission
 * replies and the one diagnostic line the registry settle branch reads.
 *
 * Nothing here fetches the working directory or validates capabilities — the
 * host manager already resolved `request.cwd` and preflighted the provider.
 *
 * @module acp/run
 */

import { randomUUID } from 'node:crypto'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import {
  AssistantOutputFold,
  assertUsableCwd,
  settleRunResult,
  subprocessRunHandle,
  type SubagentResult,
  type SubagentRun,
  type SubagentStartRequest,
  type SubagentStopReason,
} from '@deepseek-ai/dsh-subagent'
import type { SubprocessHandle, SubprocessOutcome, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess'
import {
  ACP_CODES,
  AGY_THINKING_INVALID_MESSAGE,
  AcpConfigError,
  AcpError,
  acpDiagnostic,
  acpOutcomeFact,
  classifyAcpError,
  truncateUtf8,
  type AcpStage,
} from './errors.ts'
import { createAcpConnection } from './ndjson.ts'
import { formatAgyResultHeader } from './result-header.ts'
import type { AgyModelOption } from '../preset-contract.ts'
import { AGY_THINKING_TIERS } from '../shared.ts'

/** How to answer the child's `session/request_permission` prompts. */
export type AgyPermissionPolicy = 'allow' | 'reject'

/** Resolved configuration for one agy child. Timeouts/graces are in ms. */
export interface AgyRunSpec {
  /** Absolute directory already computed by the host manager. */
  cwd: string
  /** Executable, default `agy` (tests point it at the fake agent). */
  command?: string
  /** Arguments, default `['acp']`. */
  args?: readonly string[]
  /** Permission auto-answer; default `reject` (`agyPermission`). */
  permission?: AgyPermissionPolicy
  /** Whether this dispatch uses the background task deadline. */
  background?: boolean
  /** Deadline for initialize + session/new + config from `agyHandshakeTimeoutMs`; default 20s. */
  handshakeTimeoutMs?: number
  /** Foreground task deadline from `agyTimeoutMs`; default 10min. */
  agyTimeoutMs?: number
  /** Background task deadline from `agyBackgroundTimeoutMs`; default 60min. */
  agyBackgroundTimeoutMs?: number
  /** Legacy task-deadline fallback for callers that have not adopted the split keys. */
  timeoutMs?: number
  /** stdin EOF grace before escalating; default 6s. */
  eofGraceMs?: number
  /** SIGTERM → SIGKILL grace; default 3s. */
  graceMs?: number
  /** Session model to confirm through `session/set_config_option`. */
  model?: string
  /** Thinking tier to confirm through `session/set_config_option`. */
  thinking?: string
  env?: NodeJS.ProcessEnv
  /** Subprocess seam — the host's managed-range spawn. */
  spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle
  /** Host diagnostic sink; the original error (including its rpc message) goes here. */
  onError?: (error: Error, stopReason: SubagentStopReason) => void
}

/** Optional log seam; defaults to a no-op so a library caller never writes to a terminal. */
export interface AgyRunDeps {
  log?: (line: string) => void
  warn?: (line: string) => void
}

export const DEFAULT_HANDSHAKE_TIMEOUT_MS = 20_000
export const DEFAULT_TASK_TIMEOUT_MS = 600_000
/** Background task deadline default (§2.1): 60 minutes, unlike the 10-minute foreground default. */
export const DEFAULT_BACKGROUND_TASK_TIMEOUT_MS = 3_600_000
export const DEFAULT_EOF_GRACE_MS = 6_000
export const DEFAULT_GRACE_MS = 3_000
const HANDSHAKE_REQUEST_GRACE_MS = 5_000
const PROMPT_REQUEST_GRACE_MS = 1_000
const THINKING_LEVELS = AGY_THINKING_TIERS

/** Transport deadlines derived from the two host-level deadlines. */
export interface AgyTimeoutPlan {
  readonly taskTimeoutMs: number
  readonly handshakeRequestTimeoutMs: number
  readonly promptRequestTimeoutMs: number
  readonly connectionTimeoutMs: number
}

/**
 * Keep every transport timer longer than its host-level counterpart. In
 * particular, a short background task deadline must not replace the longer
 * handshake deadline while initialize/session/new are still in flight.
 */
export function timeoutPlan(spec: Pick<AgyRunSpec,
  'background' | 'handshakeTimeoutMs' | 'agyTimeoutMs' | 'agyBackgroundTimeoutMs' | 'timeoutMs'
>): AgyTimeoutPlan {
  const handshakeTimeoutMs = spec.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS
  // The legacy `timeoutMs` still wins over either default; only the final
  // fallback differs: 60 minutes in the background, 10 minutes in the
  // foreground.
  const taskTimeoutMs = spec.background
    ? spec.agyBackgroundTimeoutMs ?? spec.timeoutMs ?? DEFAULT_BACKGROUND_TASK_TIMEOUT_MS
    : spec.agyTimeoutMs ?? spec.timeoutMs ?? DEFAULT_TASK_TIMEOUT_MS
  const handshakeRequestTimeoutMs = handshakeTimeoutMs + HANDSHAKE_REQUEST_GRACE_MS
  const promptRequestTimeoutMs = taskTimeoutMs + PROMPT_REQUEST_GRACE_MS
  return {
    taskTimeoutMs,
    handshakeRequestTimeoutMs,
    promptRequestTimeoutMs,
    connectionTimeoutMs: Math.max(handshakeRequestTimeoutMs, promptRequestTimeoutMs),
  }
}

/** Last 4 KB of child stderr, for logs only (never a diagnostic). */
export const STDERR_TAIL_BYTES = 4_096
/** Cap on the tool-trace block appended to `output` on a failed/aborted run. */
export const MAX_TOOL_TRACE = 50
/** Bound on the available-family list in a "bad model" rejection (all 11 current families fit). */
export const MODEL_OPTIONS_MAX_BYTES = 320
/** Bound on a single model id quoted in a rejection (remote or local). */
const MODEL_VALUE_MAX_BYTES = 80
/** Guidance when agy reports no model families (observed on real `agy acp`). */
export const EMPTY_MODEL_OPTIONS_HINT = 'agy 未返回可选列表（本机 agy 版本行为），请用 agy models 核对模型族名'

const toError = (value: unknown): Error => value instanceof Error ? value : new Error(String(value))

/**
 * Rebuild a diagnostic-safe error: classify with the remote message (so auth /
 * quota text hints still resolve to the right code) but drop that message from
 * the emitted fact. The raw error is logged separately via `onError`/`warn`.
 */
function diagnosticError(error: unknown, stage: AcpStage): ReturnType<typeof classifyAcpError> {
  // Curated configuration facts are already safe to show; never collapse them
  // into the generic remote-error copy (which would hide the bad value).
  if (error instanceof AcpConfigError) return error
  if (!(error instanceof Error)) return classifyAcpError({ errno: String(error) }, stage)
  if (error.name !== 'AcpError') {
    const errno = (error as NodeJS.ErrnoException).code
    return classifyAcpError({ errno: typeof errno === 'string' ? errno : undefined }, stage)
  }
  const original = error as AcpError
  const { rpcCode, remoteMessage } = original
  const code = classifyAcpError({
    code: original.code === ACP_CODES.AGENT_ERROR ? undefined : original.code,
    rpcCode,
    // Pass into the classifier for text hints; the resulting fact is rebuilt below.
    ...(remoteMessage === undefined ? {} : { text: remoteMessage }),
  }, stage)
  const safe: string[] = []
  if (rpcCode !== undefined) safe.push(`jsonrpc code ${rpcCode}`)
  return new AcpError(code.code, stage, safe.join('; ') || undefined, code.nextStep)
}

/** Add safe exit facts (never stderr) to an error attributed to a dead process. */
function withOutcome(error: AcpError, observed: SubprocessOutcome | undefined): AcpError {
  if (observed === undefined) return error
  const fact = [error.fact, acpOutcomeFact(observed)].filter((part): part is string => part !== undefined).join('; ')
  return new AcpError(error.code, error.stage, fact, error.nextStep)
}

/** ACP StopReason → host stop reason; any unknown terminal reason is a failure. */
function stopReasonOf(raw: unknown): SubagentStopReason {
  switch (raw) {
    case 'end_turn': return 'completed'
    case 'max_tokens': return 'max-tokens'
    case 'refusal': return 'refusal'
    case 'cancelled': return 'aborted'
    default: return 'error'
  }
}

/** ACP prompt blocks are text-only; non-text blocks are dropped. */
function promptBlocks(prompt: readonly ContentBlock[]): ContentBlock[] {
  const blocks: ContentBlock[] = []
  for (const block of prompt) if (block.type === 'text') blocks.push(block)
  return blocks
}

/** Read the session default model from `session/new`; accept string or object entries. */
function sessionModel(session: unknown): string | undefined {
  if (session === null || typeof session !== 'object') return undefined
  const models = Reflect.get(session, 'models')
  if (!Array.isArray(models)) return undefined
  for (const item of models) {
    if (typeof item === 'string' && item !== '') return item
    if (item !== null && typeof item === 'object') {
      for (const key of ['modelId', 'id', 'name', 'value']) {
        const value = Reflect.get(item, key)
        if (typeof value === 'string' && value !== '') return value
      }
    }
  }
  return undefined
}

/** Find one `configOptions` entry by its protocol id. */
function configOption(source: unknown, configId: string): unknown {
  if (source === null || typeof source !== 'object') return undefined
  const options = Reflect.get(source, 'configOptions')
  if (!Array.isArray(options)) return undefined
  for (const item of options) {
    if (item !== null && typeof item === 'object' && Reflect.get(item, 'id') === configId) return item
  }
  return undefined
}

/** Parse one option's entries into `{ value, name? }`; accepts bare strings or objects. */
function parseConfigOptions(source: unknown, configId: string): AgyModelOption[] | undefined {
  const item = configOption(source, configId)
  if (item === null || typeof item !== 'object') return undefined
  const values = Reflect.get(item, 'options')
  if (!Array.isArray(values)) return undefined
  const parsed: AgyModelOption[] = []
  for (const value of values) {
    if (typeof value === 'string' && value !== '') parsed.push({ value })
    else if (value !== null && typeof value === 'object') {
      const id = Reflect.get(value, 'value') ?? Reflect.get(value, 'id')
      if (typeof id === 'string' && id !== '') {
        const name = Reflect.get(value, 'name')
        parsed.push({ value: id, ...(typeof name === 'string' && name !== '' ? { name } : {}) })
      }
    }
  }
  return parsed
}

/** Read one option's values; accept both bare strings and `{ value, name }` entries. */
function configOptionValues(source: unknown, configId: string): readonly string[] | undefined {
  return parseConfigOptions(source, configId)?.map(option => option.value)
}

// ---------------------------------------------------------------------------
// Last-seen model options (T7a): the subagents-page agy row suggests the
// families THIS process has actually observed. Pure side observation — no
// behavior change to the handshake.
// ---------------------------------------------------------------------------

/** Last `configOptions.model.options` seen from this process, `{value,name?}` shape. */
let seenModelOptions: readonly AgyModelOption[] = []

/** The most recent non-empty model options (session/new or set_config_option reply); empty until a run observes any. */
export function lastSeenModelOptions(): readonly AgyModelOption[] {
  return seenModelOptions
}

/** Record the model options carried by a handshake reply (no-op when absent or empty). */
function recordModelOptions(source: unknown): void {
  const parsed = parseConfigOptions(source, 'model')
  if (parsed !== undefined && parsed.length > 0) seenModelOptions = parsed
}

/** Read the effective value for a specific `session/set_config_option` configId. */
function configCurrentValue(result: unknown, configId: string): string | undefined {
  if (result === null || typeof result !== 'object') return undefined
  const item = configOption(result, configId)
  if (item !== undefined) {
    if (item === null || typeof item !== 'object') return undefined
    const value = Reflect.get(item, 'currentValue')
    return typeof value === 'string' && value !== '' ? value : undefined
  }
  const direct = Reflect.get(result, 'currentValue')
  return typeof direct === 'string' && direct !== '' ? direct : undefined
}

/** Prompt usage is optional; only non-negative integer token counts are rendered. */
function promptTokens(answer: unknown): number | undefined {
  if (answer === null || typeof answer !== 'object') return undefined
  const usage = Reflect.get(answer, 'usage')
  if (usage === null || typeof usage !== 'object') return undefined
  const totalTokens = Reflect.get(usage, 'totalTokens')
  const candidate = totalTokens !== undefined ? totalTokens : Reflect.get(usage, 'total')
  return typeof candidate === 'number' && Number.isSafeInteger(candidate) && candidate >= 0 ? candidate : undefined
}

/** Retain only the last STDERR_TAIL_BYTES bytes without decoding UTF-8 per chunk. */
function appendStderr(tail: { buf: Buffer }, chunk: Buffer | Uint8Array): void {
  const incoming = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
  const combined = incoming.byteLength >= STDERR_TAIL_BYTES
    ? incoming.subarray(incoming.byteLength - STDERR_TAIL_BYTES)
    : Buffer.concat([tail.buf, incoming])
  if (combined.byteLength <= STDERR_TAIL_BYTES) {
    tail.buf = combined
    return
  }
  tail.buf = combined.subarray(combined.byteLength - STDERR_TAIL_BYTES)
}

function decodeStderrTail(buf: Buffer): string {
  if (buf.byteLength === 0) return ''
  let start = 0
  while (start < buf.byteLength && (buf[start] & 0xc0) === 0x80) start++
  return buf.subarray(start).toString('utf8')
}

function createTimeoutRace(ms: number, code: (typeof ACP_CODES)[keyof typeof ACP_CODES], getStage: () => AcpStage): {
  promise: Promise<never>
  clear: () => void
} {
  let timer: ReturnType<typeof setTimeout> | undefined
  const promise: Promise<never> = new Promise((_, reject) => {
    timer = setTimeout(() => reject(classifyAcpError({ code }, getStage())), ms)
  })
  return { promise, clear: () => { if (timer !== undefined) clearTimeout(timer) } }
}

/**
 * Start one agy child. Startup failures reject after process cleanup; after
 * publication all failures travel through `result` (which never rejects).
 */
export async function startAgyRun(
  request: SubagentStartRequest,
  spec: AgyRunSpec,
  deps: AgyRunDeps = {},
): Promise<SubagentRun> {
  const log = deps.log ?? (() => {})
  const warn = deps.warn ?? log
  if (request.signal.aborted) throw classifyAcpError({ code: ACP_CODES.ABORTED }, 'process')
  // `''` is the schema default for agyThinking — treat it like unset, matching
  // the model branch where `''` means "use agy's own default".
  const requestedThinkingSpec = spec.thinking === '' ? undefined : spec.thinking
  if (requestedThinkingSpec !== undefined && !(THINKING_LEVELS as readonly string[]).includes(requestedThinkingSpec)) {
    throw new AcpConfigError('new-session', AGY_THINKING_INVALID_MESSAGE)
  }
  const timeouts = timeoutPlan(spec)

  let cwd: string
  try {
    cwd = assertUsableCwd('dsh-subagent-registry', 'agy cwd', spec.cwd ?? request.cwd ?? '')
  } catch {
    // assertUsableCwd throws a plain Error (no `code`), so map explicitly to
    // ACP_BAD_CWD rather than relying on an INVALID_CWD code that does not exist.
    throw classifyAcpError({ code: ACP_CODES.BAD_CWD }, 'process')
  }
  if (typeof spec.spawn !== 'function') throw classifyAcpError({ code: ACP_CODES.NO_SUBPROCESS }, 'process')

  const startedAt = Date.now()
  const argv = [spec.command ?? 'agy', ...(spec.args ?? ['acp'])]
  let child: SubprocessHandle
  try {
    child = spec.spawn({
      argv,
      cwd,
      stdio: { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
      graceMs: spec.graceMs ?? DEFAULT_GRACE_MS,
      signal: request.signal,
      env: spec.env,
    })
  } catch (error: unknown) {
    const errno = (error as NodeJS.ErrnoException)?.code
    throw classifyAcpError({ errno: typeof errno === 'string' ? errno : undefined }, 'process')
  }
  if (child.stdin === undefined || child.stdout === undefined) {
    throw classifyAcpError({ code: ACP_CODES.SPAWN_FAILED }, 'process')
  }

  // Observe exit facts from the same tick the handle arrives: a late catch can
  // leave `done`'s rejection unhandled when the child dies during startup.
  let outcome: SubprocessOutcome | undefined
  let processFailure: Error | undefined
  const done = child.done.then(
    (value) => { outcome = value; return value },
    (error: unknown) => { processFailure = toError(error); throw processFailure },
  )
  const rejected: Promise<never> = done.then(
    () => new Promise<never>(() => {}),
    (error: unknown) => Promise.reject(toError(error)),
  )
  rejected.catch(() => {})

  const stderr = { buf: Buffer.alloc(0) }
  child.stderr?.on('data', (chunk: Buffer) => appendStderr(stderr, chunk))

  const fold = new AssistantOutputFold()
  const tools: string[] = []
  let toolCalls = 0
  let tokens: number | undefined
  const flags = { cancelled: false, promptAt: undefined as number | undefined }
  let diagnostic: string | undefined
  let sessionId: string | undefined
  // `spec.model || 'agy'`: an empty model string renders as the fallback in the
  // result header instead of an empty segment the parser would reject.
  let model = spec.model || 'agy'
  let thinking: string | undefined
  let stage: AcpStage = 'initialize'

  let settleCancel!: () => void
  const cancelSettled = new Promise<void>((resolve) => { settleCancel = resolve })
  const cancelRace: Promise<never> = cancelSettled.then(
    () => { throw classifyAcpError({ code: ACP_CODES.ABORTED }, stage) },
  )
  cancelRace.catch(() => {})

  const onNotification = (method: string, params?: unknown): void => {
    if (method !== 'session/update' || params === null || typeof params !== 'object') return
    const update = Reflect.get(params, 'update')
    if (update === null || typeof update !== 'object') return
    const kind = Reflect.get(update, 'sessionUpdate')
    if (kind === 'agent_message_chunk') {
      const content = Reflect.get(update, 'content')
      if (content !== null && typeof content === 'object' && Reflect.get(content, 'type') === 'text') {
        const text = Reflect.get(content, 'text')
        if (typeof text === 'string') fold.pushText(text)
      }
      return
    }
    if (kind !== 'tool_call' && kind !== 'tool_call_update') return
    if (kind === 'tool_call') toolCalls++
    if (tools.length >= MAX_TOOL_TRACE) return
    const meta = Reflect.get(update, '_meta')
    const title = [Reflect.get(update, 'title'), meta !== null && typeof meta === 'object' ? Reflect.get(meta, 'title') : undefined]
      .find((value): value is string => typeof value === 'string' && value !== '')
    const name = [Reflect.get(update, 'name'), Reflect.get(update, 'kind')]
      .find((value): value is string => typeof value === 'string' && value !== '')
    const entry = title !== undefined && name !== undefined && name !== title ? `${name}: ${title}` : title ?? name ?? 'tool'
    tools.push(truncateUtf8(entry.replace(/[\r\n\t]+/g, ' '), 120))
  }

  const connection = createAcpConnection({
    stdin: child.stdin,
    stdout: child.stdout,
    timeoutMs: timeouts.connectionTimeoutMs,
    stage: 'prompt',
    onNotification,
    onError: (error) => { warn(`[agy-acp] transport: ${error.message}`) },
    requestHandlers: {
      // agyPermission: allow selects the first allow option, reject (default)
      // always answers `cancelled` — including when only reject options exist.
      'session/request_permission': (params?: unknown) => {
        const options = params !== null && typeof params === 'object'
          ? Reflect.get(params, 'options')
          : undefined
        if (spec.permission === 'allow' && Array.isArray(options)) {
          const allow = options.find((option) => {
            const kind = option !== null && typeof option === 'object' ? Reflect.get(option, 'kind') : undefined
            return kind === 'allow_once' || kind === 'allow_always'
          })
          if (allow !== null && allow !== undefined && typeof allow === 'object') {
            return { outcome: { outcome: 'selected', optionId: Reflect.get(allow, 'optionId') } }
          }
        }
        return { outcome: { outcome: 'cancelled' } }
      },
    },
  })

  const onAbort = (): void => {
    if (flags.cancelled) return
    flags.cancelled = true
    // Start the seam's whole-range termination synchronously; teardown still
    // owns the bounded exit proof.
    child.terminate()
    settleCancel()
    if (sessionId !== undefined) connection.notify('session/cancel', { sessionId })
  }
  request.signal.addEventListener('abort', onAbort, { once: true })
  if (request.signal.aborted) onAbort()

  const waitForExitWithin = async (ms: number): Promise<boolean> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), ms)
    try {
      return await child.waitForExit(controller.signal)
    } catch {
      return false
    } finally {
      clearTimeout(timer)
    }
  }

  // One shared teardown for startup rollback, the successful wait-for-exit and
  // the published run's dispose(). Every caller sees the same memoized promise.
  let teardownPromise: Promise<void> | undefined
  const teardown = (): Promise<void> => (teardownPromise ??= (async () => {
    try { child.stdin?.end() } catch { /* already closed */ }
    let exited = false
    try { exited = await waitForExitWithin(spec.eofGraceMs ?? DEFAULT_EOF_GRACE_MS) } catch { /* observed below */ }
    if (!exited) {
      child.terminate()
      try { await child.waitForExit() } catch { /* outcome facts are best effort */ }
    }
    if (flags.promptAt !== undefined) {
      log(`[agy-acp] result → process exit ${Date.now() - flags.promptAt}ms`)
    }
    const stderrText = decodeStderrTail(stderr.buf)
    if (stderrText !== '') log(`[agy-acp] stderr tail: ${stderrText}`)
  })())

  const textBlocks = (): readonly ContentBlock[] => fold.collect() ?? []
  const resultHeader = (): ContentBlock => ({
    type: 'text',
    text: formatAgyResultHeader({
      model,
      elapsedSeconds: (Date.now() - startedAt) / 1000,
      thinking: thinking ?? 'default',
      tokens,
      toolCalls,
    }),
  })
  const failureOutput = (): readonly ContentBlock[] => {
    const blocks: ContentBlock[] = [resultHeader(), ...textBlocks()]
    if (tools.length > 0) {
      blocks.push({ type: 'text', text: `Tools agy called before the run ended: ${tools.join(', ')}` })
    }
    return blocks
  }

  try {
    stage = 'initialize'
    const handshakeRace = createTimeoutRace(
      spec.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS,
      ACP_CODES.HANDSHAKE_TIMEOUT,
      () => stage,
    )
    const applyConfigOption = async (opts: {
      id: string
      configId: 'model' | 'thought_level'
      label: 'model' | 'thinking'
      noun: string
      source: unknown
      requested: string
      emptyHint?: string
      onlyWrapAgentError?: boolean
      onApplied?: (applied: unknown) => void
    }): Promise<string> => {
      const available = configOptionValues(opts.source, opts.configId)
      const hasOptions = available !== undefined && available.length > 0
      if (hasOptions && !available.includes(opts.requested)) {
        throw new AcpConfigError('new-session',
          `agy ${opts.label} "${truncateUtf8(opts.requested, MODEL_VALUE_MAX_BYTES)}" is not an available ${opts.noun}; ` +
          `available: ${truncateUtf8(available.join(', '), MODEL_OPTIONS_MAX_BYTES)}`)
      }
      let applied: unknown
      try {
        applied = await connection.request('session/set_config_option', {
          sessionId: opts.id, configId: opts.configId, value: opts.requested,
        }, timeouts.handshakeRequestTimeoutMs)
        opts.onApplied?.(applied)
      } catch (error: unknown) {
        if (opts.onlyWrapAgentError) {
          if (!(error instanceof AcpError) || error.code !== ACP_CODES.AGENT_ERROR) throw error
        } else if (hasOptions) {
          throw error
        }
        const original = toError(error) as AcpError
        const { rpcCode, remoteMessage } = original
        const suffix = opts.emptyHint !== undefined ? `; ${opts.emptyHint}` : ''
        throw new AcpConfigError('new-session',
          `agy set_config_option rejected ${opts.label} "${truncateUtf8(opts.requested, MODEL_VALUE_MAX_BYTES)}"` +
          `${rpcCode === undefined ? '' : ` (jsonrpc code ${rpcCode})`}${suffix}`,
          remoteMessage)
      }
      const current = configCurrentValue(applied, opts.configId)
      if (current !== undefined && current !== opts.requested) {
        const suffix = !hasOptions && opts.emptyHint !== undefined ? `; ${opts.emptyHint}` : ''
        throw new AcpConfigError('new-session',
          `agy set_config_option returned currentValue "${truncateUtf8(current, MODEL_VALUE_MAX_BYTES)}" ` +
          `instead of "${truncateUtf8(opts.requested, MODEL_VALUE_MAX_BYTES)}"${suffix}`)
      }
      return current ?? opts.requested
    }
    try {
      await Promise.race([
        (async (): Promise<void> => {
          const init = await connection.request('initialize', { protocolVersion: 1, clientCapabilities: {} }, timeouts.handshakeRequestTimeoutMs)
          if (init === undefined) throw classifyAcpError({ protocol: true }, 'initialize')
          stage = 'new-session'
          const session = await connection.request('session/new', { cwd, mcpServers: [] }, timeouts.handshakeRequestTimeoutMs)
          const id = session !== null && typeof session === 'object' ? Reflect.get(session, 'sessionId') : undefined
          if (typeof id !== 'string' || id === '') throw classifyAcpError({ protocol: true }, 'new-session')
          sessionId = id
          recordModelOptions(session)
          const requestedModel = spec.model
          let modelApplied: unknown
          if (requestedModel === undefined || requestedModel === '') {
            model = sessionModel(session) ?? model
          } else {
            model = await applyConfigOption({
              id,
              configId: 'model',
              label: 'model',
              noun: 'model family',
              source: session,
              requested: requestedModel,
              emptyHint: EMPTY_MODEL_OPTIONS_HINT,
              onApplied: (applied) => {
                modelApplied = applied
                recordModelOptions(applied)
              },
            })
          }

          const requestedThinking = requestedThinkingSpec
          if (requestedThinking !== undefined) {
            const hasRequestedModel = requestedModel !== undefined && requestedModel !== ''
            const thinkingSource = hasRequestedModel && configOption(modelApplied, 'thought_level') !== undefined
              ? modelApplied : session
            if (thinkingSource === session && hasRequestedModel) {
              log('[agy-acp] model response omitted thought_level options; using session/new options')
            }
            thinking = await applyConfigOption({
              id,
              configId: 'thought_level',
              label: 'thinking',
              noun: 'thinking level',
              source: thinkingSource,
              requested: requestedThinking,
              emptyHint: '请用 agy models 核对可用档位',
              onlyWrapAgentError: true,
            })
          }
        })(),
        handshakeRace.promise,
        cancelRace,
        rejected,
      ])
    } finally {
      handshakeRace.clear()
    }
    log(`[agy-acp] session ${sessionId} ready in ${Date.now() - startedAt}ms · cwd ${cwd} · argv ${argv.join(' ')}`)
  } catch (error: unknown) {
    request.signal.removeEventListener('abort', onAbort)
    connection.close()
    // A pre-release failure never reaches settleRunResult's onError. Keep the
    // remote message in the log (it is still absent from the thrown fact).
    const remoteMessage = (error as { remoteMessage?: string } | undefined)?.remoteMessage
    warn(`[agy-acp] startup failed: ${remoteMessage ?? toError(error).message}`)
    await teardown().catch((cleanup: unknown) => { warn(`[agy-acp] startup cleanup: ${toError(cleanup).message}`) })
    throw withOutcome(diagnosticError(error, stage), outcome)
  }

  const taskRace = createTimeoutRace(timeouts.taskTimeoutMs, ACP_CODES.TIMEOUT, () => 'prompt')

  const result: Promise<SubagentResult> = settleRunResult({
    attempt: async () => {
      try {
        const answer = await Promise.race([
          connection.request('session/prompt', {
            sessionId: sessionId as string,
            prompt: promptBlocks(request.prompt),
          }, timeouts.promptRequestTimeoutMs),
          taskRace.promise,
          cancelRace,
          rejected,
        ])
        flags.promptAt = Date.now()
        tokens = promptTokens(answer)
        const raw = answer !== null && typeof answer === 'object' ? Reflect.get(answer, 'stopReason') : undefined
        const stopReason = stopReasonOf(raw)
        if (stopReason !== 'completed') {
          diagnostic = acpDiagnostic(classifyAcpError({
            stopReason: typeof raw === 'string' ? raw : undefined,
            // Only accumulated assistant text — auth/quota hints there are safe
            // to scan; the raw JSON-RPC `message` is never put into a diagnostic.
            text: textBlocks().map((block) => block.type === 'text' ? block.text : '').join(' '),
          }, 'prompt'))
          return { output: failureOutput(), diagnostic, stopReason }
        }
        // Every successful call waits for the child to actually exit.
        await teardown()
        return {
          output: [resultHeader(), ...textBlocks()],
          stopReason: 'completed' as const,
        }
      } catch (error: unknown) {
        if (!flags.cancelled) {
          diagnostic = acpDiagnostic(withOutcome(diagnosticError(error, 'prompt'), outcome))
        }
        throw error
      } finally {
        taskRace.clear()
      }
    },
    collectOutput: failureOutput,
    collectDiagnostic: () => diagnostic,
    cancelled: () => flags.cancelled,
    onError: (error, stopReason) => {
      warn(`[agy-acp] run failed (${stopReason}): ${error.message}`)
      try { spec.onError?.(error, stopReason) } catch { /* host sink must not replace the result */ }
    },
    signal: request.signal,
    onAbort,
  })

  return subprocessRunHandle({
    id: randomUUID() as unknown as SubagentRun['id'],
    result,
    signal: request.signal,
    onAbort,
    requestCancel: () => {
      if (flags.cancelled) return
      flags.cancelled = true
      settleCancel()
    },
    teardown,
  })
}
