// Run from the package: node --experimental-strip-types test/switches-rpc.test.mjs
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { registerPresetsRpc } from '../src/presets-rpc.ts'
import { writeRegistryConfig } from '../src/subagents-command.ts'
import { createAgyMemberReader, createAgySwitchWriter } from '../src/agy-switches.ts'

const METHOD = 'subagent-presets/switch-set'
const PATH = `/api/${METHOD}`
const URL_BASE = 'http://localhost'

/**
 * Fake host: the real writeRegistryConfig against an in-memory settings service,
 * so T7's plan-based conflict retry is exercised (not a stubbed writer).
 * `setAgySwitch` is a stub that records calls and mimics line ①'s two-key write.
 */
async function harness(options = {}) {
  const root = await mkdtemp(join(tmpdir(), 'switches-rpc-'))
  const directory = join(root, 'agents')
  await mkdir(directory)
  await writeFile(join(directory, 'worker.md'), '---\nname: worker\nmodel: smoke/worker\nthinking: medium\n---\nworker\n')
  await writeFile(join(directory, 'scribe.md'), '---\nname: scribe\nmodel: smoke/scribe\n---\nscribe\n')
  const config = {
    value: { agentSwitches: {}, disabledAgents: [], ...(options.initial ?? {}) },
    revision: 1,
  }
  let conflictOnce = options.conflict === true
  const writes = []
  let activeWrites = 0
  let peakWrites = 0
  const settings = {
    describe() {
      return [{ ns: 'dsh-subagent-registry', revision: config.revision, value: config.value }]
    },
    async mutate(ns, ops, expectedRevision) {
      assert.equal(ns, 'dsh-subagent-registry')
      activeWrites += 1
      peakWrites = Math.max(peakWrites, activeWrites)
      try {
        if (options.delayMs !== undefined) await new Promise((resolve) => setTimeout(resolve, options.delayMs))
        else await new Promise((resolve) => setImmediate(resolve))
        // Check the revision at COMMIT time, like the host: a writer overtaken
        // while waiting is refused, and T7's plan writer re-reads/retries.
        if (options.enforceRevision !== false && expectedRevision !== undefined && expectedRevision !== config.revision) {
          throw Object.assign(new Error('conflict'), { code: 'SETTINGS_CONFLICT' })
        }
        if (conflictOnce) {
          conflictOnce = false
          if (options.onConflict !== undefined) options.onConflict(config)
          throw Object.assign(new Error('conflict'), { code: 'SETTINGS_CONFLICT' })
        }
      } finally { activeWrites -= 1 }
      writes.push(ops.map((op) => ({ ...op })))
      for (const op of ops) {
        if (op.path.length !== 1) continue
        if (op.op === 'set') config.value[op.path[0]] = structuredClone(op.value)
        else delete config.value[op.path[0]]
      }
      config.revision += 1
    },
  }
  const rootCtx = { get: (name) => name === 'settings' ? settings : undefined }
  let refreshes = 0
  const handlers = new Map()
  const ctx = { connection: { fetch: { register(spec) { handlers.set(spec.path, spec) } } } }

  const agyRow = () => ({
    id: 'agy',
    displayName: 'agy',
    enabled: config.value.agyEnabled === true,
    switches: {
      ...(config.value.agyModel ? { model: config.value.agyModel } : {}),
      ...(config.value.agyThinking ? { thinking: config.value.agyThinking } : {}),
    },
    effective: {
      ...(config.value.agyModel ? { model: config.value.agyModel } : {}),
      ...(config.value.agyThinking ? { thinking: config.value.agyThinking } : {}),
      dispatch: 'background',
      resume: 'off',
    },
    fixed: { dispatch: true, resume: true, maxRounds: true },
  })
  const agyCalls = []
  let agyBusy = false
  const defaultAgyDeps = {
    readBuiltinMembers: () => [agyRow()],
    setAgySwitch: async (patch) => {
      agyCalls.push({ ...patch })
      if (agyBusy && patch.enable === false) throw Object.assign(new Error('agy 有任务在运行'), { code: 'agy_busy' })
      const ops = []
      if (patch.enable !== undefined) {
        const enabled = patch.enable === true
        ops.push({ op: 'set', path: ['agyEnabled'], value: enabled })
        const before = config.value.disabledAgents ?? []
        const disabled = [...before]
        if (enabled) {
          const index = disabled.indexOf('agy')
          if (index >= 0) disabled.splice(index, 1)
        } else if (!disabled.includes('agy')) disabled.push('agy')
        if (disabled.length !== before.length || !enabled) {
          ops.push({ op: 'set', path: ['disabledAgents'], value: disabled })
        }
      }
      if (patch.model !== undefined) ops.push({ op: 'set', path: ['agyModel'], value: patch.model ?? '' })
      if (patch.thinking !== undefined) ops.push({ op: 'set', path: ['agyThinking'], value: patch.thinking === 'default' ? '' : patch.thinking })
      for (const op of ops) config.value[op.path[0]] = structuredClone(op.value)
      config.revision += 1
      return agyRow()
    },
    getAgyBackgroundTimeoutMs: () => 600000,
    getAgyActiveRuns: () => ({}),
    getWidgetMaxRows: () => 3,
    isPresetsTabVisible: () => true,
    isAgyTabVisible: () => true,
  }
  const switchDeps = {
    writeConfig: (plan) => writeRegistryConfig(rootCtx, plan),
    readConfig: () => ({ current: config.value, revision: config.revision }),
    // issue#41-2: the seam is optional — injected only when a test asks for it,
    // so every pre-existing harness case keeps its byte-identical behavior.
    ...(options.composeProfile ? { composeProfile: options.composeProfile } : {}),
  }
  await registerPresetsRpc(
    ctx,
    directory,
    async () => { refreshes += 1 },
    () => 'zh',
    options.agyDeps === null ? undefined : (options.agyDeps ?? defaultAgyDeps),
    switchDeps,
  )
  const handler = handlers.get(PATH)
  assert(handler, 'switch-set endpoint must be registered')
  const call = async (payload, { contentType, body } = {}) => {
    const request = new Request(URL_BASE + PATH, {
      method: 'POST',
      headers: { 'content-type': contentType ?? 'application/json' },
      body: body ?? JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: METHOD, payload }),
    })
    const response = await handler.fetch(request)
    assert.equal(response.status, 200)
    const envelope = await response.json()
    assert.equal(envelope.type, 'server-response')
    assert.equal(envelope.result.ok, true)
    const reply = envelope.result.value
    // Flatten the success envelope so payload fields (effective/applied/…)
    // sit beside ok; failures keep their PresetReply code/field/error shape.
    return reply.ok ? { ok: true, ...reply.value } : reply
  }
  const callList = async () => {
    const listHandler = handlers.get('/api/subagent-presets/list')
    assert(listHandler, 'list endpoint must be registered')
    const request = new Request('http://localhost/api/subagent-presets/list', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'subagent-presets/list', payload: null }),
    })
    const response = await listHandler.fetch(request)
    assert.equal(response.status, 200)
    const envelope = await response.json()
    const reply = envelope.result.value
    return reply.ok ? reply.value : reply
  }
  const callRemove = async (payload) => {
    const method = 'subagent-presets/remove'
    const removeHandler = handlers.get(`/api/${method}`)
    assert(removeHandler, 'remove endpoint must be registered')
    const request = new Request(URL_BASE + `/api/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method, payload }),
    })
    const response = await removeHandler.fetch(request)
    assert.equal(response.status, 200)
    const reply = (await response.json()).result.value
    return reply.ok ? reply.value : reply
  }
  return {
    config, writes, agyCalls, handler, call, callList, callRemove, directory,
    get refreshes() { return refreshes },
    get peakWrites() { return peakWrites },
    setBusy(value) { agyBusy = value },
    async dispose() { await rm(root, { recursive: true, force: true }) },
  }
}

// ---------------------------------------------------------------------------
// Envelope validation: content-type / JSON / method are HTTP-level refusals.
// ---------------------------------------------------------------------------
{
  const h = await harness()
  try {
    const badType = await h.handler.fetch(new Request(URL_BASE + PATH, {
      method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}',
    }))
    assert.equal(badType.status, 415)
    const badJson = await h.handler.fetch(new Request(URL_BASE + PATH, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
    }))
    assert.equal(badJson.status, 400)
    const wrongMethod = await h.handler.fetch(new Request(URL_BASE + PATH, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'subagent-presets/list', payload: null }),
    }))
    assert.equal(wrongMethod.status, 400)
    for (const payload of [null, 7, [], {}, { agent: 'worker' }, { agent: 'worker', patch: null }]) {
      const reply = await h.call(payload)
      assert.equal(reply.ok, false, `payload ${JSON.stringify(payload)}`)
      assert.equal(reply.code, 'invalid_input', `payload ${JSON.stringify(payload)}`)
    }
    console.log('PASS envelope: content-type, JSON, method, payload shape and agent required')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// list: file agents carry their saved switches and computed effective values,
// so a freshly opened panel does not render an all-"follow" strip (P0-4).
// ---------------------------------------------------------------------------
{
  const h = await harness({
    initial: {
      agentSwitches: { worker: { model: 'smoke/worker', maxRounds: 7 } },
      disabledAgents: ['scribe'],
      agyEnabled: true,
    },
  })
  try {
    const list = await h.callList()
    const worker = list.entries.find((entry) => entry.id === 'worker')
    const scribe = list.entries.find((entry) => entry.id === 'scribe')
    assert.deepEqual(worker.switches, { enable: true, model: 'smoke/worker', maxRounds: 7 })
    assert.equal(worker.effective.model, 'smoke/worker')
    assert.equal(worker.effective.dispatch, 'foreground')
    assert.equal(worker.effective.resume, 'auto')
    assert.equal(worker.effective.maxRounds, 7)
    assert.deepEqual(scribe.switches, { enable: false })
    assert.equal(scribe.effective.model, 'smoke/scribe', 'frontmatter still feeds the effective value')
    assert.equal(list.builtinMembers[0].enabled, true)
    assert.equal(list.builtinMembers[0].effective.dispatch, 'background')
    assert.deepEqual(list.agyActiveRuns, {}, 'the list reply exposes in-flight agy runs keyed by parent Session')
    assert.equal(h.refreshes, 0, 'reading the list never refreshes the roster')
    console.log('PASS list: switches/effective injected for file agents; read stays refresh-free')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// issue#41-2: with the optional composeProfile seam injected, the model-profile
// layer (the workspace .dsh-profile pin) feeds file effective resolution and
// the list rows carry it as `modelProfile`. The block above is simultaneously
// the regression proof for the no-seam path: it is byte-identical to its
// pre-seam form and asserts profile-blind effective values.
// ---------------------------------------------------------------------------
{
  const h = await harness({
    initial: { agentSwitches: { worker: { model: 'smoke/worker', maxRounds: 7 } } },
    // Faithful fake: `base` is the frontmatter pair, the pin overrides per
    // agent — exactly the composeAgentRuntime shape (base merged with pin).
    composeProfile: (agent, base) => ({
      ...(agent === 'worker' ? { model: 'pinned/worker' } : agent === 'scribe' ? { model: 'pinned/scribe' } : base.model ? { model: base.model } : {}),
      ...(agent === 'worker' ? { thinking: 'xhigh' } : base.thinking ? { thinking: base.thinking } : {}),
    }),
  })
  try {
    const list = await h.callList()
    const worker = list.entries.find((entry) => entry.id === 'worker')
    const scribe = list.entries.find((entry) => entry.id === 'scribe')
    // Inline switch outranks the profile layer (agent-switches priority);
    // the profile still outranks the frontmatter for keys it pins alone.
    assert.equal(worker.effective.model, 'smoke/worker', 'inline switch outranks the pinned profile')
    assert.equal(worker.effective.thinking, 'xhigh', 'pinned profile outranks frontmatter when no inline switch sets the key')
    assert.deepEqual(worker.modelProfile, { model: 'pinned/worker', thinking: 'xhigh' })
    // Profile-only override (scribe has no inline switches) reaches effective.
    assert.equal(scribe.effective.model, 'pinned/scribe', 'profile-only override shows up in effective')
    assert.deepEqual(scribe.modelProfile, { model: 'pinned/scribe' })
    // The switch-set reply shares fileEffective, so it resolves the same layer.
    const reply = await h.call({ agent: 'scribe', patch: { maxRounds: 5 } })
    assert.equal(reply.ok, true, reply.error)
    assert.equal(reply.effective.model, 'pinned/scribe', 'the switch-set reply resolves the profile layer too')
    console.log('PASS issue#41-2: composeProfile seam fills effective + list modelProfile; inline switches still outrank it')
  } finally { await h.dispose() }
}

// issue#42-3: the list handler must call composeProfile ONCE per entry. Before
// the fix it called it twice (explicitly for the row + again inside fileEffective).
{
  let calls = 0
  const h = await harness({
    composeProfile: (agent, base) => {
      calls += 1
      return agent === 'worker' ? { model: 'pinned/worker' } : { model: 'pinned/scribe' }
    },
  })
  try {
    const list = await h.callList()
    assert.equal(list.entries.length, 2, 'fixture has two file agents')
    console.log(`LIST_COMPOSE_CALLS=${calls}`)
    assert.equal(calls, 2, 'composeProfile must be called exactly once per entry (issue#42-3)')
    console.log('PASS issue#42-3: list calls composeProfile once per entry')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// Field-level errors: invalid / fixed / unknown agent; provider-only model.
// ---------------------------------------------------------------------------
{
  const h = await harness()
  try {
    const unknown = await h.call({ agent: 'ghost', patch: { model: 'p/m' } })
    assert.equal(unknown.code, 'unknown_agent')
    assert.equal(unknown.field, 'agent')
    const cases = [
      [{ model: 'provider-only' }, 'model'],
      [{ model: '' }, 'model'],
      [{ model: 5 }, 'model'],
      [{ thinking: 'bogus' }, 'thinking'],
      [{ dispatch: 'sideways' }, 'dispatch'],
      [{ resume: 'maybe' }, 'resume'],
      [{ maxRounds: 0 }, 'maxRounds'],
      [{ maxRounds: 1.5 }, 'maxRounds'],
      [{ enable: 'yes' }, 'enable'],
      [{ futureField: 1 }, 'futureField'],
    ]
    for (const [patch, field] of cases) {
      const reply = await h.call({ agent: 'worker', patch })
      assert.equal(reply.ok, false, JSON.stringify(patch))
      assert.equal(reply.code, 'invalid_input', JSON.stringify(patch))
      assert.equal(reply.field, field, JSON.stringify(patch))
    }
    for (const field of ['dispatch', 'resume', 'maxRounds']) {
      const value = field === 'maxRounds' ? 5 : field === 'resume' ? 'on' : 'background'
      const reply = await h.call({ agent: 'agy', patch: { [field]: value } })
      assert.equal(reply.code, 'fixed_switch')
      assert.equal(reply.field, field)
    }
    assert.deepEqual(h.agyCalls, [], 'field errors must not reach the agy writer')
    console.log('PASS field validation: invalid_input with field, fixed_switch, unknown_agent')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// File agent write: dictionary upsert, null clears the key, authoritative reply.
// ---------------------------------------------------------------------------
{
  const h = await harness({ initial: { agentSwitches: { scribe: { model: 'smoke/kept' } } } })
  try {
    const reply = await h.call({ agent: 'worker', patch: { model: 'smoke/new', thinking: 'high', maxRounds: 9 } })
    assert.equal(reply.ok, true, reply.error)
    assert.deepEqual(reply.applied, { model: 'smoke/new', thinking: 'high', maxRounds: 9 })
    assert.equal(reply.agent, 'worker')
    assert.equal(reply.effective.model, 'smoke/new')
    assert.equal(reply.effective.thinking, 'high')
    assert.equal(reply.effective.maxRounds, 9)
    assert.equal(reply.effective.dispatch, 'foreground')
    assert.equal(reply.serverRevision, h.config.revision)
    assert.equal(reply.updatedElsewhere, false)
    assert.deepEqual(h.config.value.agentSwitches.worker, { model: 'smoke/new', thinking: 'high', maxRounds: 9 })
    assert.equal(h.config.value.agentSwitches.scribe.model, 'smoke/kept', 'other agent untouched')
    const cleared = await h.call({ agent: 'worker', patch: { model: null } })
    assert.equal(cleared.ok, true, cleared.error)
    assert.equal(h.config.value.agentSwitches.worker.model, undefined, 'null drops the dictionary key')
    assert.equal(h.config.value.agentSwitches.worker.thinking, 'high', 'sibling keys survive')
    const empty = await h.call({ agent: 'worker', patch: { thinking: null, maxRounds: null } })
    assert.equal(empty.ok, true, empty.error)
    assert.equal(h.config.value.agentSwitches.worker, undefined, 'empty entry drops the agent name')
    assert.equal(h.config.value.agentSwitches.scribe.model, 'smoke/kept')
    console.log('PASS file write: dict upsert, null=delete key, other agent preserved, authoritative snapshot')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// Conflict retry: plan re-reads the newest value and keeps another agent's key.
// ---------------------------------------------------------------------------
{
  const h = await harness({
    conflict: true,
    onConflict: (config) => { config.value.agentSwitches.scribe = { thinking: 'low' } },
  })
  try {
    const reply = await h.call({ agent: 'worker', patch: { model: 'smoke/writer' } })
    assert.equal(reply.ok, true, reply.error)
    assert.equal(h.config.value.agentSwitches.worker.model, 'smoke/writer')
    assert.equal(h.config.value.agentSwitches.scribe.thinking, 'low', 'concurrent field must survive')
    assert.equal(h.writes.length, 1, 'the conflicted attempt wrote nothing')
    console.log('PASS conflict retry: re-read merge keeps the other agent field')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// Serial queue: two calls for the same agent must not overlap (peak === 1) and
// both patches must land; a different agent overlaps with a worker call (peak 2).
// ---------------------------------------------------------------------------
{
  const h = await harness({ delayMs: 15 })
  try {
    const [a, b] = await Promise.all([
      h.call({ agent: 'worker', patch: { model: 'smoke/one' } }),
      h.call({ agent: 'worker', patch: { thinking: 'high' } }),
    ])
    assert.equal(a.ok, true, a.error)
    assert.equal(b.ok, true, b.error)
    assert.equal(h.peakWrites, 1, 'same-agent writes must not overlap')
    assert.equal(h.config.value.agentSwitches.worker.model, 'smoke/one')
    assert.equal(h.config.value.agentSwitches.worker.thinking, 'high', 'queued write re-reads and merges')

    const [c, d] = await Promise.all([
      h.call({ agent: 'worker', patch: { maxRounds: 4 } }),
      h.call({ agent: 'scribe', patch: { model: 'smoke/parallel' } }),
    ])
    assert.equal(c.ok, true, c.error)
    assert.equal(d.ok, true, d.error)
    assert.equal(h.peakWrites, 2, 'different agents run in parallel')
    assert.equal(h.config.value.agentSwitches.worker.maxRounds, 4)
    assert.equal(h.config.value.agentSwitches.scribe.model, 'smoke/parallel')
    console.log('PASS serial queue: same-agent writes serialize and merge; cross-agent runs parallel')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// Only enable refreshes the roster.
// ---------------------------------------------------------------------------
{
  const h = await harness()
  try {
    await h.call({ agent: 'worker', patch: { model: 'smoke/m', thinking: 'low', dispatch: 'background', resume: 'on', maxRounds: 3 } })
    assert.equal(h.refreshes, 0)
    const enabled = await h.call({ agent: 'worker', patch: { enable: true } })
    assert.equal(enabled.ok, true, enabled.error)
    assert.equal(h.refreshes, 1, 'enable is the only roster-affecting switch')
    assert.deepEqual(h.config.value.disabledAgents, [])
    const disabled = await h.call({ agent: 'worker', patch: { enable: false } })
    assert.equal(disabled.ok, true, disabled.error)
    assert.equal(h.refreshes, 2)
    assert.deepEqual(h.config.value.disabledAgents, ['worker'])
    console.log('PASS roster refresh: enable only; five value switches never re-register tools')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// agy branch: delegation seam, two-key enable, model/thinking mapping, busy.
// ---------------------------------------------------------------------------
{
  const h = await harness({ initial: { disabledAgents: ['agy'] }, agyDeps: null })
  try {
    const missing = await h.call({ agent: 'agy', patch: { enable: true } })
    assert.equal(missing.ok, false)
    assert.equal(missing.code, 'invalid_input')
    assert.match(missing.error, /requires the registry external-tasks data layer/)
    console.log('PASS agy seam: no injected data layer degrades to invalid_input')
  } finally { await h.dispose() }
}
{
  const h = await harness({ initial: { disabledAgents: ['agy'] } })
  try {
    const enabled = await h.call({ agent: 'agy', patch: { enable: true } })
    assert.equal(enabled.ok, true, enabled.error)
    assert.deepEqual(h.agyCalls, [{ enable: true }])
    assert.equal(h.config.value.agyEnabled, true)
    assert.deepEqual(h.config.value.disabledAgents, [], 'enable removes agy from disabledAgents')
    assert.equal(enabled.effective.model, undefined)
    assert.equal(enabled.serverRevision, h.config.revision)
    const chosen = await h.call({ agent: 'agy', patch: { model: 'google/gemini', thinking: 'high' } })
    assert.equal(chosen.ok, true, chosen.error)
    assert.deepEqual(h.agyCalls[1], { model: 'google/gemini', thinking: 'high' })
    assert.equal(h.config.value.agyModel, 'google/gemini')
    assert.equal(h.config.value.agyThinking, 'high')
    assert.equal(chosen.effective.model, 'google/gemini')
    assert.equal(chosen.effective.thinking, 'high')
    h.setBusy(true)
    const busy = await h.call({ agent: 'agy', patch: { enable: false } })
    assert.equal(busy.ok, false)
    assert.equal(busy.code, 'agy_busy', 'writer error code passes through unchanged')
    assert.equal(h.config.value.agyEnabled, true, 'a refused disable writes nothing')
    console.log('PASS agy branch: delegated enable/model/thinking writes and agy_busy passthrough')
  } finally { await h.dispose() }
}

// ---------------------------------------------------------------------------
// Identity routing (issue#41-4): a user agy.md and the built-in member share
// the `agy` wire name, so routing keys off an explicit `kind: 'builtin'` and,
// absent one, off the roster. Old clients (no kind) keep working: without a
// user file their request still reaches the built-in member.
// ---------------------------------------------------------------------------
{
  const h = await harness()
  try {
    // No file + no kind -> built-in member (legacy wire shape, byte-compatible).
    const legacy = await h.call({ agent: 'agy', patch: { model: 'gemini-4-neon' } })
    assert.equal(legacy.ok, true, legacy.error)
    assert.deepEqual(h.agyCalls.at(-1), { model: 'gemini-4-neon' })
    assert.equal(h.config.value.agentSwitches.agy, undefined, 'no file: nothing lands in the file dictionary')
    assert.equal(legacy.effective.dispatch, 'background', 'the builtin echo is unchanged for legacy callers')
    // The kind value domain is exactly {undefined, 'builtin'}.
    const badKind = await h.call({ agent: 'agy', kind: 'file', patch: { model: 'smoke/x' } })
    assert.equal(badKind.code, 'invalid_input')
    assert.equal(badKind.field, 'kind')
    const wrongAgent = await h.call({ agent: 'worker', kind: 'builtin', patch: { model: 'smoke/x' } })
    assert.equal(wrongAgent.code, 'invalid_input', 'non-agy agents may not carry kind')
    assert.equal(wrongAgent.field, 'kind')
    console.log('PASS routing: legacy no-kind agy stays builtin; the kind value domain is enforced')
  } finally { await h.dispose() }
}
{
  const h = await harness()
  await writeFile(join(h.directory, 'agy.md'), '---\nname: agy\nmodel: smoke/fileagy\n---\nuser-owned\n')
  try {
    // File present + explicit kind:'builtin' -> the built-in member's keys.
    const builtin = await h.call({ agent: 'agy', kind: 'builtin', patch: { model: 'gemini-4-neon' } })
    assert.equal(builtin.ok, true, builtin.error)
    assert.deepEqual(h.agyCalls.at(-1), { model: 'gemini-4-neon' })
    assert.equal(h.config.value.agyModel, 'gemini-4-neon')
    assert.equal(h.config.value.agentSwitches.agy, undefined, 'kind=builtin never writes the file dictionary')
    // File present + a bare write (the file card's wire shape) -> the file
    // dictionary with plain file rules: builtin-fixed fields are writable.
    const file = await h.call({ agent: 'agy', patch: { model: 'smoke/fileagy', thinking: 'high', dispatch: 'background', resume: 'on', maxRounds: 5 } })
    assert.equal(file.ok, true, file.error)
    assert.deepEqual(h.config.value.agentSwitches.agy, { model: 'smoke/fileagy', thinking: 'high', dispatch: 'background', resume: 'on', maxRounds: 5 })
    assert.deepEqual(h.agyCalls, [{ model: 'gemini-4-neon' }], 'the builtin writer is unreachable from the file route')
    // The agy_busy gate is reachable only through the builtin route.
    h.setBusy(true)
    const busyBuiltin = await h.call({ agent: 'agy', kind: 'builtin', patch: { enable: false } })
    assert.equal(busyBuiltin.code, 'agy_busy', 'the busy gate lives on the builtin route alone')
    h.setBusy(false)
    // File-route enable writes disabledAgents AND refreshes the roster — the
    // old builtin exemption must no longer swallow the file identity.
    const enabled = await h.call({ agent: 'agy', patch: { enable: false } })
    assert.equal(enabled.ok, true, enabled.error)
    assert.deepEqual(h.config.value.disabledAgents, ['agy'], 'file enable parks the agy.md name')
    assert.equal(h.refreshes, 1, 'file-route enable refreshes the roster')
    // An empty patch on the file route echoes the file's own effective values.
    const echo = await h.call({ agent: 'agy', patch: {} })
    assert.equal(echo.ok, true, echo.error)
    assert.equal(echo.effective.model, 'smoke/fileagy', 'the file-route echo reads file layers')
    console.log('PASS routing: explicit kind=builtin, bare agy writes the file identity, roster refresh fixed')
  } finally { await h.dispose() }
}

// issue#42-4: pin the thinking whitelist difference between the two routes.
// Builtin agy accepts `default` (AGY_THINKING_LEVELS) but not off/max; a file
// agent — including a user agy.md — accepts off/max (THINKING_LEVELS) but not
// `default`. `high` is accepted by BOTH routes and is the control case: it
// rules out the degenerate "validation rejects every thinking value" failure
// that a default/off/max-only table could not distinguish. Previous tests
// pinned the split only via dispatch/resume/maxRounds.
{
  const builtin = await harness()
  try {
    const okDefault = await builtin.call({ agent: 'agy', kind: 'builtin', patch: { thinking: 'default' } })
    assert.equal(okDefault.ok, true, 'builtin route accepts thinking=default')
    const okHigh = await builtin.call({ agent: 'agy', kind: 'builtin', patch: { thinking: 'high' } })
    assert.equal(okHigh.ok, true, 'builtin route accepts thinking=high (shared-value control)')
    for (const rejected of ['off', 'max']) {
      const bad = await builtin.call({ agent: 'agy', kind: 'builtin', patch: { thinking: rejected } })
      assert.equal(bad.code, 'invalid_input', `builtin route rejects thinking=${rejected}`)
      assert.equal(bad.field, 'thinking')
    }
    console.log('PASS issue#42-4: builtin thinking accepts default+high, rejects off/max')
  } finally { await builtin.dispose() }
}
{
  const file = await harness()
  await writeFile(join(file.directory, 'agy.md'), '---\nname: agy\nmodel: smoke/fileagy\n---\nuser-owned\n')
  try {
    for (const accepted of ['off', 'max', 'high']) {
      const ok = await file.call({ agent: 'agy', patch: { thinking: accepted } })
      assert.equal(ok.ok, true, `file route (agy.md) accepts thinking=${accepted}${accepted === 'high' ? ' (shared-value control)' : ''}`)
    }
    const bad = await file.call({ agent: 'agy', patch: { thinking: 'default' } })
    assert.equal(bad.code, 'invalid_input', 'file route rejects thinking=default')
    assert.equal(bad.field, 'thinking')
    console.log('PASS issue#42-4: file route (agy.md) thinking accepts off/max/high, rejects default')
  } finally { await file.dispose() }
}

// ---------------------------------------------------------------------------
// Cross-line wiring (post-merge T17a): the REAL line ① writer/reader
// (agy-switches.ts) behind the switch-set agy branch. The write must land in
// the config store and fire the T7b hot-sync hook — index.ts wires
// onSwitchWritten -> syncAgyProvider, so a fired hook is the convergence
// trigger — and the member row must converge to the new enabled state.
// ---------------------------------------------------------------------------
{
  const syncCalls = []
  const realDeps = {
    language: 'zh',
    readLive: () => ({
      enabled: config.value.agyEnabled === true,
      background: config.value.agyBackground !== false,
      model: config.value.agyModel ?? '',
      thinking: config.value.agyThinking ?? '',
      disabledAgents: config.value.disabledAgents ?? [],
      backgroundTimeoutMs: 3600000,
      resume: 'off',
    }),
    resolveAgyCommand: () => '/fake/agy',
    resolveAgyCommandFailureReason: () => undefined,
    hasSubprocessService: () => true,
    hasUserAgyFile: () => false,
    observedModelOptions: () => [],
    providerActive: () => 0,
    // Mirror writeRegistryConfig's plan commit: materialize against the newest
    // snapshot, apply the ops, bump the revision.
    persistOps: async (plan) => {
      const ops = plan(config.value)
      for (const op of ops) {
        if (op.op === 'set') config.value[op.path[0]] = structuredClone(op.value)
        else delete config.value[op.path[0]]
      }
      config.revision += 1
      return undefined
    },
    refreshRoster: async () => {},
    // The wired hook owns the single roster refresh and is awaited by the writer.
    onSwitchWritten: async (changed) => { syncCalls.push(changed); await realDeps.refreshRoster() },
  }
  const realAgyDeps = {
    readBuiltinMembers: createAgyMemberReader(realDeps),
    setAgySwitch: createAgySwitchWriter(realDeps),
    getAgyBackgroundTimeoutMs: () => 3600000,
    getAgyActiveRuns: () => ({}),
    isAgyTabVisible: () => true,
  }
  // A direct registerPresetsRpc call over an in-memory store: the agyDeps
  // argument is the REAL line ① delegate pair, switchDeps the real
  // writeRegistryConfig against a fake settings service.
  const root = await mkdtemp(join(tmpdir(), 'switches-rpc-real-'))
  const directory = join(root, 'agents')
  await mkdir(directory)
  const config = { value: { agentSwitches: {}, disabledAgents: ['agy'] }, revision: 1 }
  const settings = {
    describe() { return [{ ns: 'dsh-subagent-registry', revision: config.revision, value: config.value }] },
    async mutate(ns, ops) {
      for (const op of ops) {
        if (op.path.length !== 1) continue
        if (op.op === 'set') config.value[op.path[0]] = structuredClone(op.value)
        else delete config.value[op.path[0]]
      }
      config.revision += 1
    },
  }
  const rootCtx = { get: (name) => name === 'settings' ? settings : undefined }
  const captured = []
  const fakeCtx = {
    connection: { fetch: { register: (route) => captured.push(route) } },
  }
  await registerPresetsRpc(
    fakeCtx, directory, async () => {}, () => 'zh', realAgyDeps,
    { writeConfig: (plan) => writeRegistryConfig(rootCtx, plan), readConfig: () => ({ current: config.value, revision: config.revision }) },
  )
  const route = captured.find((entry) => entry.path.endsWith('switch-set'))
  assert(route, 'the switch-set route must be registered')
  const post = async (payload) => {
    const response = await route.fetch(new Request('http://localhost' + route.path, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'subagent-presets/switch-set', payload }),
    }))
    const envelope = await response.json()
    return envelope.result.ok ? envelope.result.value : envelope.result
  }
  try {
    const enabled = await post({ agent: 'agy', patch: { enable: true } })
    assert.equal(enabled.ok, true, enabled.error)
    assert.equal(config.value.agyEnabled, true, 'the real writer persisted agyEnabled=true')
    assert.deepEqual(config.value.disabledAgents, [], 'the real writer unparked agy')
    assert.equal(syncCalls.length, 1, 'the write fired the hot-sync hook (syncAgyProvider trigger)')
    assert.deepEqual(syncCalls[0], { enable: true }, 'an enable flip is reported to the hot-sync hook')
    assert.equal(createAgyMemberReader(realDeps)()[0].enabled, true, 'member row converged to enabled')
    const disabled = await post({ agent: 'agy', patch: { enable: false } })
    assert.equal(disabled.ok, true, disabled.error)
    assert.equal(config.value.agyEnabled, false, 'the real writer persisted agyEnabled=false')
    assert.equal(syncCalls.length, 2, 'the disable write fired the hot-sync hook again')
    assert.equal(createAgyMemberReader(realDeps)()[0].enabled, false, 'member row converged to disabled')
    // Endpoint layer: agy model families are bare names (no provider/model
    // routing), so a bare value must pass validation and land on agyModel.
    const bareModel = await post({ agent: 'agy', patch: { model: 'gemini-4-neon' } })
    assert.equal(bareModel.ok, true, bareModel.error)
    assert.equal(config.value.agyModel, 'gemini-4-neon', 'the bare-family model was persisted, not rejected as invalid_input')
    assert.deepEqual(syncCalls.at(-1), { enable: false }, 'a model-only change does not request a provider re-registration')
    console.log('PASS cross-line wiring: real agy writer persists, fires the sync hook, row converges')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

// --- remove orphan cleanup: both keys for a file agent, agy exempt -----------
{
  const h = await harness({
    initial: { agentSwitches: { worker: { model: 'smoke/worker', maxRounds: 7 } }, disabledAgents: ['worker'] },
  })
  try {
    const listed = await h.callList()
    const worker = listed.entries.find(entry => entry.id === 'worker')
    assert(worker, 'worker is listed')
    assert.deepEqual(worker.switches, { enable: false, model: 'smoke/worker', maxRounds: 7 })
    const reply = await h.callRemove({ id: 'worker', version: worker.version })
    assert.equal(reply, null, 'remove returns null on success')
    assert.equal(h.config.value.agentSwitches.worker, undefined, 'orphan agentSwitches entry removed')
    assert.ok(!h.config.value.disabledAgents.includes('worker'), 'orphan disabledAgents membership removed')
    assert.equal(h.refreshes, 1, 'remove refreshes the roster once')
    console.log('PASS remove cleanup: file agent drops both agentSwitches and disabledAgents keys')
  } finally { await h.dispose() }
}

{
  const h = await harness({
    initial: { agentSwitches: { agy: { model: 'stale/value' } }, disabledAgents: ['agy'] },
  })
  try {
    await writeFile(join(h.directory, 'agy.md'), '---\nname: agy\n---\nuser-owned\n')
    const listed = await h.callList()
    const agy = listed.entries.find(entry => entry.id === 'agy')
    assert(agy, 'user-owned agy.md is listed')
    assert.equal(agy.switches.model, undefined, 'an agy dictionary entry is never echoed as a file switch')
    await h.callRemove({ id: 'agy', version: agy.version })
    assert.equal(h.config.value.agentSwitches.agy, undefined, 'orphan agy dictionary entry removed')
    assert.ok(h.config.value.disabledAgents.includes('agy'), 'the built-in toggle key survives an agy.md deletion')
    console.log('PASS remove cleanup: agy.md deletion exempts disabledAgents and normalizes the echo')
  } finally { await h.dispose() }
}

console.log('switches-rpc: PASS')
