/**
 * Interactive subagents: continuable (background) dispatch and follow-up
 * messaging for this plugin's custom agents.
 *
 * Since dsh v0.1.2-alpha.4 a parent agent and its continuable children
 * exchange follow-up messages in both directions (`ctx.subagents.sendMessage`,
 * surfaced to models as the base `send_message` tool), and the continuation
 * manager keeps every continuable child's session durable across residency
 * epochs — a finished child goes cold and is transparently cold-resumed by
 * the next delivery. This module adapts that machinery to the agents this
 * plugin dispatches, which the stock runtime only offers one-shot:
 *
 * - `use_agent` gains a `background` switch (tool parameter, with the agent
 *   file's `background` frontmatter as the default): the child is started
 *   through `ctx.subagents.startActivation()` on the same `spawn` provider,
 *   the call returns the durable subagent id immediately, and the parent
 *   keeps working while the child runs. `ask_agent` and `send_message` then
 *   address it, and the runtime's settlement notice reports how it ended.
 * - a new `ask_agent` tool closes the loop the base tooling leaves open:
 *   `send_message` only confirms delivery, while `ask_agent` waits for the
 *   child's next turn to end and returns its reply text as the tool result —
 *   a synchronous parent↔child round trip. Reply observation uses the
 *   alpha.4 on-demand session reads (`seq`, `snapshotEvents(fromSeq)`)
 *   against the live session, falling back to persistence for a child that
 *   settled and left the registry mid-wait.
 *
 * @module dsh-subagent-registry/interactive
 */

import type { Context } from '@deepseek-ai/cordis'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SessionEvent, SessionId } from '@deepseek-ai/dsh-session'
import { SubagentError, finalAssistantOutput } from '@deepseek-ai/dsh-subagent'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import { listAgentFiles, type AgentFile } from './agents-dir.ts'
import { listDirectChildren, liveSession } from './host-compat.ts'
import {
  accountingTurnEnd,
  readStoredEvents,
  toStopReason,
  type ChildListEntry,
  type MinimalSessionEvent,
} from './resume.ts'
import {
  armRoundCapIfNeeded,
  isAgentDisabled,
  loadAgent,
  stopReasonError,
  textOf,
  builtinAgyIgnoringToggle,
  roundCapSettingsForAgent,
  type AgentRoundCapSettings,
  type AgentSwitchesInput,
  type DisabledAgentsInput,
  type RoundCapGraceInput,
} from './tool-run-agent.ts'
import { isRegistryChild } from './caller-guard.ts'
import type { RoundCapController } from './round-cap.ts'
import { BUILTIN_AGY_ID } from './builtin-agy.ts'
import { ACP_CODES, acpErrorText, classifyAcpError } from './acp/errors.ts'
import type { Language } from './preset-contract.ts'

// ---------------------------------------------------------------------------
// Dispatch-mode decision (pure)
// ---------------------------------------------------------------------------

/**
 * Resolve the dispatch mode for one `use_agent` call: an explicit tool
 * parameter wins, then the caller's resolved inline-switch/frontmatter value,
 * and absence of both means the foreground one-shot behavior. The signature is
 * intentionally unchanged; switch composition happens in `tool-run-agent.ts`.
 */
export function decideBackgroundMode(
  explicit: boolean | undefined,
  frontmatter: boolean | undefined,
): boolean {
  return explicit ?? frontmatter ?? false
}

// ---------------------------------------------------------------------------
// Follow-up target selection (pure)
// ---------------------------------------------------------------------------

/**
 * Pick the newest listable continuable child whose label matches one of
 * `labels`. The direct-child read (see `listDirectChildren`) yields entries in
 * parent-catalog event order on every host generation — pre-rc.2 through
 * `SubagentRuntime.listChildren`, rc.2 through `listDescendants` cut to its
 * depth-1 rows (the stable pre-order keeps the catalog order) — so the LAST
 * match wins. Both a resident (running) and a cold (inactive) continuable
 * child qualify — delivery steers the former and cold-resumes the latter
 * (0.1.7's durable catalog no longer carries a liveness flag, and none is
 * needed here). One-shot children never qualify: their sessions have no
 * continuation state (`sendMessage` rejects them with `NOT_RESUMABLE`), and
 * an `unknown`-mode row is not provably continuable.
 */
export function pickLatestContinuableChild<T extends ChildListEntry>(
  entries: readonly T[],
  labels: readonly string[],
): T | undefined {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]
    if (entry.mode !== 'continuable') continue
    if (entry.label === undefined || !labels.includes(entry.label)) continue
    return entry
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Reply observation
// ---------------------------------------------------------------------------

/** Structural minimum of the live-session surface the wait loop reads. */
export interface LiveSessionLike {
  /** The log offset (event count) the session has appended through. */
  readonly seq: number
  /**
   * On-demand events read from `fromSeq` (inclusive) to the end.
   *
   * `snapshotEvents` is @deprecated on the 0.1.7 Session (replacement:
   * registered projections or persistence-handle reads) but still functional
   * — soft deprecation, existing logic may remain unmigrated. Kept here
   * deliberately: the poll loop needs a cheap synchronous window read on the
   * resident session, and the cold path already reads through persistence
   * ({@link readStoredEvents}). Revisit only if the soft deprecation hardens.
   */
  snapshotEvents(fromSeq?: number): readonly MinimalSessionEvent[]
}

/**
 * Read the deployment's live session store without a hard dependency: the
 * standard dsh session service is registered as `sessions`, but a bare
 * context (tests, exotic deployments) may omit it.
 */
export function getLiveSession(ctx: Context, childId: SessionId): LiveSessionLike | undefined {
  return liveSession(ctx, childId) as LiveSessionLike | undefined
}

/**
 * The event offset a follow-up reply must exceed: the child's current log
 * end, read live when resident and from persistence when cold. `undefined`
 * means the offset is unknowable (no live session, no persistence) and the
 * caller should deliver without waiting.
 */
export async function childEventBoundary(
  ctx: Context,
  childId: SessionId,
  signal?: AbortSignal,
): Promise<number | undefined> {
  const live = getLiveSession(ctx, childId)
  if (live !== undefined) return live.seq
  const events = await readStoredEvents(ctx, childId, { signal })
  return events === undefined ? undefined : events.length
}

/**
 * Events appended after `boundary`: the live session's on-demand read when
 * resident, the persistence log otherwise (both logs are contiguous from
 * offset 0, so a read at the boundary offset is the same window). All
 * failures degrade to an empty window — a lost wait yields a delivery
 * notice, never a thrown tool error over an observation gap.
 */
async function readEventsAfter(
  ctx: Context,
  childId: SessionId,
  boundary: number,
  signal?: AbortSignal,
): Promise<readonly MinimalSessionEvent[]> {
  const live = getLiveSession(ctx, childId)
  if (live !== undefined) {
    try {
      return live.snapshotEvents(boundary)
    } catch {
      // Fall through to persistence: the child may have left the registry.
    }
  }
  const stored = await readStoredEvents(ctx, childId, { offset: boundary, signal })
  return stored ?? []
}

/** The child's reply to one follow-up: final output plus the turn's stop reason. */
export interface ChildReply {
  readonly output: readonly ContentBlock[]
  readonly stopReason: string
}

/** Abortable sleep: resolves early on abort; the loop re-checks the signal. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve() }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done, { once: true })
  })
}

/** Incremental inbox-claim state for matching one specific messageId without re-scanning from 0. */
interface MessageReplyCursor {
  cursor: number
  messageId: unknown
  readonly inbox: Record<'next-turn' | 'next-step', { id: unknown }[]>
  open: number | undefined
  consumedTurn: number | undefined
  consumedAt: number
  canceled: boolean
  readonly acc: SessionEvent[]
  corrupt: boolean
}

function advanceMessageReply(state: MessageReplyCursor, chunk: readonly MinimalSessionEvent[], boundary: number): ChildReply | undefined {
  const incoming = chunk as unknown as readonly SessionEvent[]
  for (let offset = 0; offset < incoming.length; offset++) {
    const i = state.acc.length
    const event = incoming[offset]
    state.acc.push(event)
    if (state.corrupt) continue
    if (event.type === 'turn/start') state.open = event.data.turn
    if (event.type === 'agent/inbox/spliced') {
      const { target, start, removedCount = 0, inserted, outcome } = event.data
      const queue = state.inbox[target]
      if (!queue || start < 0 || start > queue.length || start + removedCount > queue.length) {
        state.corrupt = true
        return undefined
      }
      const removed = queue.splice(start, removedCount, ...inserted)
      if (inserted.some((message) => message.id === state.messageId)) state.canceled = false
      if (removed.some((message) => message.id === state.messageId)) {
        if (outcome === 'canceled') {
          state.canceled = inserted.length === 0
          // replace() inserts a successor; GUI steering can reinsert the same id later.
          if (inserted.length > 0) state.messageId = inserted[0].id
        } else {
          state.canceled = false
          state.consumedTurn = state.open
          state.consumedAt = i
        }
      }
    }
    if (event.type === 'user/message' && event.data.id === state.messageId) {
      state.consumedTurn = state.open
      state.consumedAt = i
    }
    if (event.type === 'turn/end') {
      if (state.consumedTurn === event.data.turn && i >= boundary) return {
        output: finalAssistantOutput(state.acc.slice(state.consumedAt, i + 1)) ?? [],
        stopReason: toStopReason(event.data.reason.kind),
      }
      if (state.open === event.data.turn) state.open = undefined
    }
  }
  state.cursor += incoming.length
  return state.canceled && !state.corrupt ? { output: [], stopReason: 'aborted' } : undefined
}

/**
 * Wait for the child's next accounting turn after `boundary` and return its
 * outcome. A steer into a running turn and a fresh turn on a resumed child
 * both end with exactly one accounting `turn/end`, whose final assistant
 * output is the reply. Polls the on-demand session reads (no event
 * subscription exists at this seam) and returns `undefined` when `timeoutMs`
 * elapses first; caller cancellation propagates.
 */
export async function waitForChildReply(input: {
  ctx: Context
  childId: SessionId
  boundary: number
  messageId?: unknown
  signal: AbortSignal
  /** Give up after this many ms and return undefined; absent = wait unbounded. */
  timeoutMs?: number
  /** Poll cadence in ms (tests lower it); default 300. */
  pollMs?: number
}): Promise<ChildReply | undefined> {
  const pollMs = input.pollMs ?? 300
  const deadline = input.timeoutMs !== undefined ? Date.now() + input.timeoutMs : undefined
  const state: MessageReplyCursor | undefined = input.messageId === undefined ? undefined : {
    cursor: 0,
    messageId: input.messageId,
    inbox: { 'next-turn': [], 'next-step': [] },
    open: undefined,
    consumedTurn: undefined,
    consumedAt: 0,
    canceled: false,
    acc: [],
    corrupt: false,
  }
  while (true) {
    input.signal.throwIfAborted()
    if (state !== undefined) {
      const chunk = await readEventsAfter(input.ctx, input.childId, state.cursor, input.signal)
      if (chunk.length > 0 || state.canceled) {
        const reply = advanceMessageReply(state, chunk, input.boundary)
        if (reply !== undefined) return reply
      }
    } else {
      const events = await readEventsAfter(input.ctx, input.childId, input.boundary, input.signal)
      const end = accountingTurnEnd(events)
      if (end !== undefined) {
        const kind = (end.data as { reason?: { kind?: unknown } } | undefined)?.reason?.kind
        return {
          output: finalAssistantOutput(events as unknown as readonly SessionEvent[]) ?? [],
          stopReason: toStopReason(typeof kind === 'string' ? kind : undefined),
        }
      }
    }
    if (deadline !== undefined && Date.now() >= deadline) return undefined
    await sleep(pollMs, input.signal)
  }
}

// ---------------------------------------------------------------------------
// The `ask_agent` tool
// ---------------------------------------------------------------------------

/** Config of the follow-up tool (a subset of the plugin Config schema). */
export interface AskAgentConfig {
  agentsDir: string
  toolName: string
  /** The `use_agent` tool name, referenced in guidance text. */
  dispatchToolName?: string
  /** Poll cadence override (ms) for tests. */
  pollMs?: number
  /**
   * The `disabledAgents` roster toggle (same filter the dispatch tool
   * applies): disabled names vanish from the description's name list, and an
   * execute-time re-check refuses to address them by name. Addressing by the
   * raw `agent_id` of an already-dispatched background run stays allowed —
   * the toggle governs the roster, not live children.
   */
  disabledAgents?: DisabledAgentsInput
  /** Same built-in agy wiring as the dispatch tool; absent = no built-in member. */
  agy?: {
    enabled: boolean
    resolveExecutable: (name: string) => string | undefined
  }
  language?: Language
  /** Live switch/cap inputs used to give each accepted follow-up a fresh budget. */
  agentSwitches?: AgentSwitchesInput
  roundCapGrace?: RoundCapGraceInput
  roundCapController?: RoundCapController
  isWebMounted?: () => boolean
}

/**
 * The cordis `ctx.tools.register`-ready definition for the `ask_agent` tool.
 * Read-only over the agent roster (for name → label resolution) and the
 * subagent service; it never spawns.
 */
export function askAgentTool(ctx: Context, cfg: AskAgentConfig) {
  const dispatchTool = cfg.dispatchToolName ?? 'use_agent'
  const { agents, broken } = listAgentFiles(cfg.agentsDir)
  const visible = agents.filter((agent) => !isAgentDisabled(agent.meta.name, cfg.disabledAgents))
  const nameList = visible.map((agent) => agent.meta.name).join(', ')
  const brokenNote = broken.length > 0 ? ` (unparsable agents excluded: ${broken.map((b) => b.path).join(', ')})` : ''
  // The built-in agy is a one-shot external worker: it is deliberately NOT in
  // this follow-up roster (name list above comes from files only), and naming
  // it at execute time earns the stable ACP_FOREGROUND_ONLY copy.
  const agyMember = cfg.agy === undefined ? undefined : builtinAgyIgnoringToggle(cfg.agentsDir, {
    enabled: cfg.agy.enabled,
    resolveExecutable: cfg.agy.resolveExecutable,
    disabledAgents: cfg.disabledAgents,
    language: cfg.language,
  })

  const findAgentForChild = async (
    childId: SessionId,
    parentId: SessionId,
    signal: AbortSignal,
    cachedEntries?: readonly ChildListEntry[],
  ): Promise<AgentFile | undefined> => {
    let entries = cachedEntries
    if (entries === undefined) {
      try {
        entries = await listDirectChildren(ctx, parentId, signal)
      } catch {
        return undefined
      }
    }
    const row = entries.find(entry => String(entry.id) === String(childId) && entry.mode === 'continuable')
    if (row?.label === undefined) return undefined
    const matches = agents.filter(agent => agent.meta.displayName === row.label || agent.meta.name === row.label)
    return matches.length === 1 ? matches[0] : undefined
  }

  const description =
    `Send a follow-up message to a background custom agent and WAIT for its reply. ` +
    `Targets are agents previously dispatched with ${dispatchTool} in background mode; ` +
    `address one by its agent name (${nameList || 'none defined'}${brokenNote}) or by the exact ` +
    `subagent id the dispatch returned. A mid-turn agent takes the message at its nearest ` +
    `step boundary; a finished agent's durable session resumes and the message starts a new ` +
    `turn. This call blocks until the agent's turn ends and returns its reply text, with a ` +
    `status line when the turn ended abnormally. For fire-and-forget steering without a ` +
    `reply, use the base send_message tool instead.`

  return defineTool({
    name: cfg.toolName,
    description,
    parameters: {
      agent: {
        type: 'string',
        description: `The name of the local agent to follow up with. One of: ${nameList}`,
      },
      agent_id: {
        type: 'string',
        description: 'The exact durable subagent id a background dispatch returned. Mutually exclusive with `agent` — pass exactly one of the two.',
      },
      message: {
        type: 'string',
        required: true,
        description: 'The follow-up message for the agent.',
      },
      timeout: {
        type: 'number',
        description: 'Seconds to wait for the reply before giving up (the message stays delivered; the reply arrives later as a settlement or agent message). Omit to wait until the conversation moves on.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', required: true, const: 'agent-reply' },
          output: { type: 'array', required: true, items: { type: 'json' } },
        },
      },
      render: (_args, value) => [{ type: 'text', text: textOf(value.output) }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec.agent
      if (parent === undefined) {
        throw new Error(`${cfg.toolName} requires a calling agent (exec.agent was undefined)`)
      }
      if (typeof args.message !== 'string' || args.message.trim() === '') {
        throw new Error(`${cfg.toolName}: "message" is required and must be non-empty`)
      }
      const hasName = typeof args.agent === 'string' && args.agent.trim() !== ''
      const hasId = typeof args.agent_id === 'string' && args.agent_id.trim() !== ''
      if (hasName && agyMember !== undefined && args.agent === BUILTIN_AGY_ID) {
        throw new Error(acpErrorText(classifyAcpError({ code: ACP_CODES.FOREGROUND_ONLY }, 'process')))
      }
      if (hasName === hasId) {
        throw new Error(
          `${cfg.toolName}: pass exactly one of "agent" (an agent name) or "agent_id" (the durable subagent id a background dispatch returned)`,
        )
      }

      let childId: SessionId
      let targetAgent: AgentFile | undefined
      let cachedEntries: readonly ChildListEntry[] | undefined
      if (hasId) {
        childId = (args.agent_id as string) as unknown as SessionId
        try {
          cachedEntries = await listDirectChildren(ctx, parent.id, exec.signal)
        } catch {
          // Catalog observation is best-effort here. If it is unavailable, keep
          // the original delivery path and let the host report target errors.
        }
        if (cachedEntries?.some((entry) => String(entry.id) === String(childId) && entry.mode === 'external')) {
          throw new Error(
            `${cfg.toolName}: subagent "${String(childId)}" is an external task; it cannot receive follow-ups. ` +
            `Wait for its settlement notice.`,
          )
        }
      } else {
        const available = visible.map((agent) => agent.meta.name)
        const agent = loadAgent(cfg.agentsDir, args.agent as string, available)
        // Same live toggle re-check the dispatch tool applies: the
        // description's name list may lag a hot-swap of disabledAgents.
        if (isAgentDisabled(args.agent as string, cfg.disabledAgents)) {
          throw new Error(
            `${cfg.toolName}: agent "${args.agent}" is disabled by the disabledAgents plugin config ` +
            `(roster toggle) — enable it via the /registry-config command or the plugin entry config`,
          )
        }
        targetAgent = agent
        const labels = [...new Set([agent.meta.displayName ?? agent.meta.name, agent.meta.name])]
        let entries: readonly ChildListEntry[]
        try {
          entries = await listDirectChildren(ctx, parent.id, exec.signal)
        } catch (error) {
          throw new Error(
            `${cfg.toolName}: cannot enumerate this conversation's subagent children (${String(error)}) — ` +
            `if you have the agent's durable id from its dispatch, pass agent_id instead`,
          )
        }
        const candidate = pickLatestContinuableChild(entries, labels)
        if (candidate === undefined) {
          throw new Error(
            `${cfg.toolName}: no background run of agent "${args.agent}" was found in this conversation — ` +
            `dispatch one with ${dispatchTool}(agent: "${args.agent}", ..., background: true) first, ` +
            `or address an earlier run by its subagent id`,
          )
        }
        childId = candidate.id as SessionId
      }

      // Capture the reply boundary BEFORE delivery: the offset the reply turn
      // must exceed. Unknowable (bare deployment) → deliver without waiting.
      const boundary = await childEventBoundary(ctx, childId, exec.signal)
      const controller = cfg.roundCapController
      const previous = controller?.ledger.get(childId)
      if (targetAgent === undefined && controller !== undefined) {
        targetAgent = await findAgentForChild(childId, parent.id, exec.signal, cachedEntries)
      }
      const capSettings: AgentRoundCapSettings | undefined = targetAgent === undefined
        ? (previous === undefined ? undefined : { cap: previous.cap, grace: previous.grace })
        : roundCapSettingsForAgent(targetAgent.meta.name, targetAgent.meta, cfg)
      const activationEntry = boundary === undefined ? undefined : armRoundCapIfNeeded({
        controller,
        childId,
        parentId: parent.id,
        parent,
        agent: ctx.agents?.get?.(childId) ?? previous?.agent ?? null,
        cap: capSettings?.cap,
        grace: capSettings?.grace ?? 0,
        boundarySeq: boundary,
        registryDispatched: isRegistryChild(childId),
        isWebMounted: cfg.isWebMounted,
      })
      let messageId: unknown
      try {
        messageId = await ctx.subagents.sendMessage(
          parent as Agent,
          childId,
          [{ type: 'text', text: args.message }],
          { signal: exec.signal },
        )
        if (activationEntry !== undefined && controller !== undefined) {
          const child = ctx.agents?.get?.(childId)
          if (child !== undefined) controller.bindAgent(childId, child)
        }
      } catch (error) {
        if (activationEntry !== undefined && previous === undefined && controller !== undefined) {
          controller.remove(childId)
        }
        if (error instanceof SubagentError && error.code === 'NOT_RESUMABLE') {
          throw new Error(
            `${cfg.toolName}: subagent ${String(childId)} is not continuable — only background dispatches ` +
            `(${dispatchTool} with background: true) accept follow-ups; one-shot runs do not. ` +
            `Re-dispatch the agent with background: true to start an interactive conversation.`,
            { cause: error },
          )
        }
        throw error
      }
      if (boundary === undefined) {
        return replyOutput([
          {
            type: 'text',
            text:
              `Message delivered to subagent ${String(childId)} (message ${String(messageId)}); ` +
              'its session is not observable here, so the reply is not awaited — it will arrive as an agent message.',
          },
        ])
      }

      const reply = await waitForChildReply({
        ctx,
        childId,
        boundary,
        messageId,
        signal: exec.signal,
        timeoutMs: typeof args.timeout === 'number' && Number.isFinite(args.timeout) && args.timeout > 0
          ? args.timeout * 1000
          : undefined,
        pollMs: cfg.pollMs,
      })
      if (reply === undefined) {
        return replyOutput([
          {
            type: 'text',
            text:
              `Message delivered to subagent ${String(childId)} (message ${String(messageId)}), ` +
              'but no reply turn completed within the wait budget — the agent may still be working. ' +
              'Call again later, or collect the outcome from the settlement notice.',
          },
        ])
      }
      if (reply.stopReason !== 'completed') {
        const text = textOf(reply.output as unknown as readonly unknown[])
        const headline = `${stopReasonError(reply.stopReason)} (follow-up to subagent ${String(childId)})`
        return replyOutput([
          {
            type: 'text',
            text: text.length === 0 ? headline : `${headline}\nPartial output before the turn ended:\n${text}`,
          },
        ])
      }
      if (reply.output.length === 0) {
        return replyOutput([
          { type: 'text', text: `Subagent ${String(childId)} acknowledged the message but produced no text output.` },
        ])
      }
      return replyOutput(reply.output)
    },
  })
}

/** Wrap reply blocks into the tool's output contract. */
function replyOutput(blocks: readonly ContentBlock[]): { kind: 'agent-reply'; output: JsonValue[] } {
  return {
    kind: 'agent-reply',
    output: blocks as unknown as JsonValue[],
  }
}
