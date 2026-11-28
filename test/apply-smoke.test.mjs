// Smoke test for the plugin entry point `apply()` — the only test that
// exercises src/index.ts itself. Every other file tests the pieces directly,
// so deleting the tool-registration wiring from apply() would leave them all
// green; this one fails if that wiring disappears. Asserts that a mock ctx
// gets the `use_agent` tool on both the provider-present (synchronous
// ctx.effect) and provider-deferred (subagent/provider-added listener) paths,
// and that nothing else leaks onto the ctx event bus.
// Run: node test/apply-smoke.test.mjs  (after `pnpm build`)
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../lib/index.js'

/**
 * Minimal cordis ctx double for apply(): records event listeners, effects,
 * and tool registrations. `providerNames` models the live provider registry
 * so a test can register a provider after apply() (the deferred path
 * re-checks getProvider when the event fires). `skills` is recorded too:
 * apply() registers the bundled-skill provider unconditionally at the top.
 */
function mockCtx({ providerNames = [] } = {}) {
  const listeners = []
  const registeredTools = []
  const registeredSkillProviders = []
  const effects = []
  const providers = new Set(providerNames)
  return {
    listeners,
    registeredTools,
    registeredSkillProviders,
    effects,
    on(name, listener) {
      listeners.push({ name, listener })
      return () => true
    },
    effect(fn, name) {
      effects.push(name)
      fn()
    },
    subagents: {
      getProvider: (name) => (providers.has(name) ? { name } : undefined),
    },
    tools: {
      register: (tool) => registeredTools.push(tool),
    },
    skills: {
      registerProvider(create) {
        const provider = create({
          signal: new AbortController().signal,
          invalidate() {},
        })
        registeredSkillProviders.push(provider)
        return () => {}
      },
    },
  }
}

const AGENTS_DIR = mkdtempSync(join(tmpdir(), 'registry-apply-smoke-'))
writeFileSync(
  join(AGENTS_DIR, 'smoke.md'),
  '---\nname: smoke\ndescription: "smoke agent"\nthinking: high\n---\nBody.\n',
)

// ---------------------------------------------------------------------------
// Provider already present: tool registers synchronously via ctx.effect.
// ---------------------------------------------------------------------------

{
  const ctx = mockCtx({ providerNames: ['spawn'] })
  apply(ctx, { agentsDir: AGENTS_DIR, provider: 'spawn', toolName: 'use_agent', askToolName: 'ask_agent' })

  // Both tools register under the configured names: use_agent + ask_agent.
  assert.equal(ctx.registeredTools.length, 2, 'dispatch + follow-up tools registered')
  assert.deepEqual(
    ctx.registeredTools.map((tool) => tool.name),
    ['use_agent', 'ask_agent'],
    'tools carry the configured names',
  )
  // All registrations wrap in named effects: the out-of-band child-composition
  // seam (a no-op disposer while the mock lacks startActivation), the tool and
  // the agy ACP provider (its disposer cancels in-flight runs on unload).
  assert.deepEqual(
    ctx.effects,
    ['dsh-subagent-registry:acp-provider', 'dsh-subagent-registry:child-composition', 'dsh-subagent-registry:use_agent'],
    'registrations wrapped in named effects',
  )

  // The bundled usage/config skill provider registers unconditionally.
  assert.equal(ctx.registeredSkillProviders.length, 1, 'one bundled-skill provider registered')
  assert.equal(ctx.registeredSkillProviders[0].name, 'dsh-subagent-registry-config')

  // Four added listeners: round-cap end bookkeeping, hard-stop parent cleanup,
  // loader/volatile-update (T7b hot sync of the agy switches), and delegation
  // guidance. Nothing else leaks onto the event bus.
  assert.deepEqual(
    ctx.listeners.map(listener => listener.name),
    ['subagent/end', 'agent/disposed', 'loader/volatile-update', 'system-prompt/assemble'],
  )
  console.log('PASS apply(): tools registered synchronously when the provider exists')
}

// ---------------------------------------------------------------------------
// Provider absent: tool registration defers to subagent/provider-added.
// ---------------------------------------------------------------------------

{
  const ctx = mockCtx()
  apply(ctx, { agentsDir: AGENTS_DIR, provider: 'spawn', toolName: 'use_agent', askToolName: 'ask_agent' })
  assert.equal(ctx.registeredTools.length, 0, 'no tool before the provider exists')
  const added = ctx.listeners.find((l) => l.name === 'subagent/provider-added')
  assert.ok(added, 'waits on subagent/provider-added when the provider is missing')
  ctx.subagents.getProvider = () => ({ name: 'spawn' }) // provider shows up later
  added.listener()
  assert.equal(ctx.registeredTools.length, 2, 'tools register once the provider appears')
  console.log('PASS apply(): deferred path registers the tools when the provider appears')
}

// ---------------------------------------------------------------------------
// Deferred path with a never-arriving provider: the listener stays armed and
// a spurious event for a different provider does not register anything.
// ---------------------------------------------------------------------------

{
  const ctx = mockCtx()
  apply(ctx, { agentsDir: AGENTS_DIR, provider: 'fork', toolName: 'use_agent' })
  const added = ctx.listeners.find((l) => l.name === 'subagent/provider-added')
  ctx.subagents.getProvider = (name) => (name === 'spawn' ? { name: 'spawn' } : undefined)
  added.listener()
  assert.equal(ctx.registeredTools.length, 0, 'a different provider appearing does not register the tool')
  console.log('PASS apply(): deferred path ignores unrelated providers')
}

rmSync(AGENTS_DIR, { recursive: true, force: true })

console.log('\nAll apply-smoke assertions passed.')
