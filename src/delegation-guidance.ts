import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'

/** rc.1 ToolsService uses getAll()+projection; legacy doubles expose schemas(). */
function visibleSchemas(tools: { getAll?: (scope?: object) => readonly ToolDefinition[], schemas?: (scope?: object) => readonly ToolDefinition[] }, scope?: object): readonly ToolDefinition[] {
  if (typeof tools.getAll === 'function') return scope === undefined ? tools.getAll() : tools.getAll(scope)
  return (scope === undefined ? tools.schemas!() : tools.schemas!(scope)) as readonly ToolDefinition[]
}
import type {} from '@deepseek-ai/dsh-system-prompt'

// Match only the host's generated delegation section, not arbitrary persona text.
const HOST_GUIDANCE = /^Start independent (?:delegations with (`[^`\r\n]+`(?: or `[^`\r\n]+`)*)|([^`\s]+) delegations) together in one assistant message and continue useful work while they run\./

function hostDelegationNames(text: string): string[] {
  const match = HOST_GUIDANCE.exec(text)
  if (match === null) return []
  return match[2] === undefined ? [...match[1].matchAll(/`([^`]+)`/g)].map(item => item[1]) : [match[2]]
}

/** Keep native delegation available while preferring the visible custom-agent roster. */
export function registerDelegationGuidance(ctx: Context, dispatch: ToolDefinition, askToolName: string): () => void {
  return ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
    const assembly = await next()
    // 0.2.2-rc.1: the assemble waterfall carries the PromptPresentation only —
    // tool declarations are provider-owned and merged into PromptAssembly after
    // the waterfall, so `assembly.tools` no longer exists here. The scoped
    // schema view is the presentation-independent source for both branches the
    // old code distinguished: PTC mode exposes only its reserved transport on
    // the wire while scoped schemas retain SDK tools (the old PTC branch called
    // exactly this), and outside PTC the scoped view differs from the assembled
    // set only by conditional registrations not admitted this step — the
    // section-presence gating below already absorbs that (a native delegation
    // section only exists when its tool was actually presented).
    const schemas = visibleSchemas(ctx.tools, context.scope)
    const visible = new Set(schemas.map(tool => tool.name))
    // rc.1 exposes a restriction-aware registered() seam: a denied inherited
    // tool reads as absent there, while names().known still lists every
    // registration and getAll() only shows what a root puts on the wire. Use
    // registered() as the authority whenever it exists (both native and PTC
    // roots resolve registrations through it); fall back to the visible ∪ known
    // registry view only on older hosts that expose no registered() seam.
    const tools = ctx.tools as unknown as {
      names?: (scope?: object) => { known?: readonly string[] }
      registered?: (name: string, scope?: object) => unknown
    }
    const ptcKnown = new Set(tools.names?.(context.scope)?.known ?? [])
    const hasRegistered = typeof tools.registered === 'function'
    const present = (name: string): boolean => hasRegistered
      ? tools.registered!(name, context.scope) !== undefined
      : visible.has(name) || ptcKnown.has(name)
    const isDispatch = hasRegistered
      ? tools.registered!(dispatch.name, context.scope) === dispatch
      : ctx.tools.get(dispatch.name, context.scope) === dispatch
    if (!present(dispatch.name) || !isDispatch) return assembly

    const originals = assembly.sections.filter(section =>
      hostDelegationNames(section.text).some(name => section.name === `tool:${name}`),
    )
    const nativeNames = [...new Set(originals.flatMap(section =>
      hostDelegationNames(section.text).filter(name => present(name)),
    ))]
    const text = [
      `When delegating, use a matching role from the \`${dispatch.name}\` roster with a self-contained prompt.${nativeNames.includes('subagent_fork') ? ' Use `subagent_fork` only when inheriting the current conversation is necessary.' : ''}`,
      'Start independent custom-agent calls together; use `background=true` and continue useful work. Wait in the foreground only when your next step depends on the result. Do not batch agy with other calls: dispatch only one agy task at a time.',
      ...(present(askToolName) ? [
        `Use \`${askToolName}\` to follow up with a background custom agent and wait for its reply; external agy tasks cannot be followed up.`,
      ] : []),
    ].join('\n\n')

    // Preserve every tool schema, runtime context and unrelated prompt section.
    let replaced = false
    const sections = assembly.sections.map(section => {
      if (!originals.includes(section)) return section
      const replacement = { ...section, text: replaced ? '' : text }
      replaced = true
      return replacement
    })
    if (!replaced) sections.push({ name: `tool:${dispatch.name}:delegation`, text, order: Number.MAX_SAFE_INTEGER })
    return { ...assembly, sections }
  })
}
