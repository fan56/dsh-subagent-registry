import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { PresetsController, saveRequest, isDirty } from '../src/client/presets-state.ts'

const original = { id: 'engineer', version: 'v1', fields: { name: 'engineer', display_name: 'Engineer', model: 'custom/unlisted', thinking: 'high' }, body: 'Persona\n\n', source: '---\nname: engineer\n# comment\n---\nPersona\n\n', structured: true }
let list = { directory: 'isolated/agents', entries: [original] }
const requests = []
let saveReply = { ok: true, value: original }
let listReply = { ok: true, value: list }
let modelError
const controller = new PresetsController({
  async call(endpoint, payload) { requests.push({ endpoint, payload }); return endpoint === 'list' ? listReply : endpoint === 'save' ? saveReply : { ok: true, value: null } },
  async models() { if (modelError) throw new Error(modelError); return { default: { provider: 'p', model: 'm' }, groups: [], failures: [], routableProviders: [] } },
})
await controller.load()
assert.equal(controller.getSnapshot().status, 'ready')
controller.start('edit', original)
assert.equal(isDirty(controller.getSnapshot().draft), false)
controller.field('name', 'renamed')
assert.equal(controller.getSnapshot().draft.fields.name, 'engineer')
controller.field('description', 'Only changed field')
assert.deepEqual(saveRequest(controller.getSnapshot().draft), { id: 'engineer', version: 'v1', patch: { description: 'Only changed field' } })
assert.equal(controller.getSnapshot().draft.body, 'Persona\n\n')
controller.field('deep', '')
assert.equal(saveRequest(controller.getSnapshot().draft).patch.deep, undefined)
controller.discard('refresh')
assert.equal(controller.getSnapshot().confirmation.kind, 'discard')
controller.cancelConfirmation()
const draft = controller.getSnapshot().draft
// Losing all React subscribers represents the host switching to another panel.
const unmount = controller.subscribe(() => {})
unmount()
controller.open()
await controller.load()
assert.equal(controller.getSnapshot().draft, draft)
modelError = 'catalog offline'
await controller.loadModels()
assert.equal(controller.getSnapshot().catalogStatus, 'error')
assert.equal(controller.getSnapshot().draft.fields.model, 'custom/unlisted')
saveReply = { ok: false, code: 'conflict', error: 'External edit', field: 'description' }
await controller.save()
assert.equal(controller.getSnapshot().draft, draft)
assert.equal(controller.getSnapshot().failure.field, 'description')
controller.field('display_name', '')
const beforeConfirm = requests.length
await controller.save()
assert.equal(requests.length, beforeConfirm)
assert.equal(controller.getSnapshot().confirmation.kind, 'display')
const confirmedDraft = controller.getSnapshot().draft
controller.field('description', 'Changed after confirmation')
controller.text('body', 'Changed after confirmation')
assert.equal(controller.getSnapshot().draft, confirmedDraft)
controller.cancelConfirmation()
assert.equal(requests.length, beforeConfirm)
await controller.save()
await controller.confirm()
assert.equal(requests.at(-1).payload.confirmDisplayName, true)
assert.equal(requests.at(-1).payload.patch.display_name, null)
controller.discard('list')
await controller.confirm()
controller.start('copy', original)
assert.equal(controller.getSnapshot().draft.fields.name, undefined)
controller.field('name', 'engineer-copy')
assert.deepEqual(saveRequest(controller.getSnapshot().draft), { id: 'engineer-copy', version: null, patch: { name: 'engineer-copy', display_name: 'Engineer', model: 'custom/unlisted', thinking: 'high' }, body: 'Persona\n\n' })
assert.equal(original.fields.name, 'engineer')
controller.discard('list')
await controller.confirm()
controller.start('create')
assert.equal(isDirty(controller.getSnapshot().draft), false)
assert.deepEqual(saveRequest(controller.getSnapshot().draft), { id: '', version: null })
controller.field('deep', '0')
controller.field('background', 'false')
controller.field('maxRounds', '3')
assert.deepEqual(saveRequest(controller.getSnapshot().draft).patch, { deep: '0', background: 'false', maxRounds: '3' })
controller.discard('list')
await controller.confirm()
const broken = { ...original, structured: false, error: 'Full parser diagnostic\nsecond line' }
controller.start('edit', broken)
assert.equal(controller.getSnapshot().draft.mode, 'repair')
assert.equal(controller.getSnapshot().draft.source, broken.source)
controller.text('source', broken.source + 'Repair')
assert.deepEqual(saveRequest(controller.getSnapshot().draft), { id: 'engineer', version: 'v1', source: broken.source + 'Repair' })
saveReply = { ok: false, code: 'confirmation_required', error: 'Display label changed' }
await controller.save()
assert.equal(controller.getSnapshot().confirmation.kind, 'display')
const repairDraft = controller.getSnapshot().draft
controller.cancelConfirmation()
assert.equal(controller.getSnapshot().draft, repairDraft)
await controller.save()
saveReply = { ok: true, value: original }
await controller.confirm()
assert.equal(requests.at(-2).payload.source, broken.source + 'Repair')
assert.equal(requests.at(-2).payload.confirmDisplayName, true)
assert.equal(controller.getSnapshot().draft, undefined)
controller.askDelete(original)
controller.cancelConfirmation()
assert.equal(requests.at(-1).endpoint, 'list')
controller.askDelete(original)
await controller.confirm()
assert.deepEqual(requests.at(-2), { endpoint: 'remove', payload: { id: 'engineer', version: 'v1' } })
listReply = { ok: false, error: 'Permission denied', code: 'directory' }
await controller.load()
assert.equal(controller.getSnapshot().status, 'error')
assert.equal(controller.getSnapshot().list, list)
listReply = { ok: true, value: { directory: list.directory, entries: [] } }
await controller.load()
assert.equal(controller.getSnapshot().status, 'ready')
assert.equal(controller.getSnapshot().list.entries.length, 0)
controller.dispose()
assert.equal(controller.getSnapshot().listError, undefined)

// Compile the actual components and mount their public slot registrations with a tiny host face.
// This checks component props and lifecycle wiring; it is not a real browser/React renderer.
const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = await build({ absWorkingDir: root, entryPoints: ['src/client/index.ts'], outfile: resolve(root, 'client-test.js'), bundle: true, write: false, format: 'cjs', platform: 'browser', packages: 'external', jsx: 'automatic', loader: { '.module.css': 'local-css' } })
const css = bundled.outputFiles.find(file => file.path.endsWith('.css')).text
const js = bundled.outputFiles.find(file => file.path.endsWith('.js')).text
assert.match(css, /--dsw-alias-label-primary/)
// Minimal Host configForms service: the settings tab only needs these three members.
const configForms = {
  get() {
    const snap = { status: 'ready', value: {}, user: {}, base: undefined, revision: 1, writable: true }
    return { getSnapshot: () => snap, subscribe: () => () => {}, async set() { return true } }
  },
}
const mountedEffects = []
const element = (type, props) => ({ type, props })
const createElement = (type, props, ...children) => ({ type, props: children.length > 0 ? { ...props, children: children.length === 1 ? children[0] : children } : props })
const react = { createElement, useEffect: effect => { mountedEffects.push(effect) }, useSyncExternalStore: (_subscribe, snapshot) => snapshot(), useId: () => 'test-field', useRef: () => ({ current: null }), useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}] }
const module = { exports: {} }
const styleNodes = []
const document = { createElement: () => ({ dataset: {}, remove() { styleNodes.splice(styleNodes.indexOf(this), 1) } }), head: { append(node) { styleNodes.push(node) } } }
runInNewContext(js, { module, exports: module.exports, __PRESETS_CSS__: css, __AGY_CSS__: '', __SETTINGS_CSS__: '', __WIDGET_CSS__: '', document, require(id) {
  if (id === 'react') return react
  if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
  if (id === '@deepseek-ai/dsh-client-ui-primitives') return { Button: 'HostButton', Input: 'HostInput', Modal: 'HostModal' }
  throw new Error(`Unexpected bundled dependency ${id}`)
} })
assert.ok(module.exports.inject.includes('remote:subagents'), 'inject must declare remote:subagents so the web stop path can reach interruptByUser')
assert.ok(module.exports.inject.includes('remote:models'), 'inject must declare remote:models for the rc.1 model catalog')
const registrations = new Map()
const cleanups = []
const navigation = []
let listLanguage
const clientCtx = {
  effect(effect) { cleanups.push(effect()) },
  configForms,
  inject(deps, callback) { if (deps.includes('configForms')) callback(clientCtx) },
  slots: { inject(_slot, callback) { cleanups.push(callback()) }, register(options, component) { const key = `${options.name}:${options.key ?? options.id ?? ''}`; registrations.set(key, { options, component }); return () => registrations.delete(key) } },
  layout: { selectPanel(id) { navigation.push(id) } },
  sessions: {
    list: { getSnapshot: () => ({ ids: [], byId: {}, projectionsBySession: {} }), subscribe: () => () => {} },
    async refreshProjections() {},
  },
  connection: { rpc: { async call(channel, endpoint, payload) { assert.equal(channel, '/api'); if (endpoint === 'subagent-presets/save') return { ok: true, value: { ok: false, code: 'invalid_id', field: 'id', error: 'Unsafe name' } }; assert.equal(endpoint, 'subagent-presets/list'); assert.equal(payload, null); return { ok: true, value: { ok: true, value: listLanguage ? { ...list, language: listLanguage } : list } } } } },
  remote: {
    // rc.1: the Host-generation catalog is the `models` namespace of
    // @deepseek-ai/dsh-api-settings-controller (`models/catalog`).
    models: {
      async catalog() {
        return {
          ok: true,
          value: {
            default: { provider: 'openai', model: 'gpt-6.1-sol' },
            groups: [
              {
                id: 'openai',
                name: 'OpenAI',
                models: [
                  {
                    id: 'gpt-6.1-sol',
                    name: 'GPT-6.1 Sol',
                    reasoning: {
                      efforts: [
                        { id: 'off', name: 'Off' },
                        { id: 'low', name: 'Low' },
                        { id: 'medium', name: 'Medium' },
                        { id: 'high', name: 'High' },
                        { id: 'xhigh', name: 'Xhigh' },
                        { id: 'max', name: 'Max' },
                      ],
                      defaultEffort: 'medium',
                    },
                  },
                  { id: 'gpt-4o', name: 'GPT-4o' },
                ],
              },
              {
                id: 'deepseek',
                name: 'DeepSeek',
                models: [
                  {
                    id: 'deepseek-flash',
                    name: 'DeepSeek V4.1 Flash',
                    reasoning: {
                      efforts: [
                        { id: 'off', name: 'Off' },
                        { id: 'low', name: 'Low' },
                        { id: 'high', name: 'High' },
                        { id: 'max', name: 'Max' },
                      ],
                    },
                  },
                ],
              },
            ],
            failures: [],
          },
        }
      },
    },
    subagents: { async interruptByUser() { return { ok: true, value: { accepted: true } } } },
  },
}
module.exports.apply(clientCtx)
// Registration now waits for the one-shot presets-list bootstrap; missing
// sidebar fields deliberately keep both tabs visible.
await new Promise(resolve => setImmediate(resolve))
assert.equal(styleNodes.length, 4)
assert.equal(styleNodes[0].textContent, css)
assert.equal(styleNodes[1].textContent, '')
assert.equal(styleNodes[2].textContent, '', 'settings tab carries its own scoped style chunk')
assert.equal(styleNodes[3].textContent, '', 'subagent widget carries its own scoped style chunk')
assert.ok(registrations.has('settings.section:dsh-subagent-registry'), 'settings tab is always registered')
assert.ok(registrations.has('plugins.bundle.config:@aiwayds/dsh-subagent-registry'), 'plugins.bundle.config is registered for the bundle package')
const main = registrations.get('main:subagent-presets')
const sidebar = registrations.get('sidebar.panellist:subagent-presets')
const agyMain = registrations.get('main:subagent-agy')
const agySidebar = registrations.get('sidebar.panellist:subagent-agy')
assert.equal(main.options.key, 'subagent-presets')
assert.equal(sidebar.options.id, 'subagent-presets')
assert.equal(sidebar.options.label, '子智能体')
assert.equal(sidebar.options.order, 50)
assert.equal(agyMain, undefined, 'A7 removes the independent agy main-panel entry')
assert.equal(agySidebar, undefined, 'A7 keeps only one sidebar entry')
const widget = registrations.get('conversation.input.dock:subagent-status')
assert.ok(widget, 'the compact subagent widget rides the todo dock slot')
assert.equal(widget.options.order, 6, 'widget sits below the todo panel (order 0), clear of the host worktree entry (order 5) and above the goal bar (order 10)')
const widgetProps = widget.options.inject()
assert.equal(typeof widgetProps.openAgy, 'function', 'the dock can jump to the external-tasks tab')

assert.equal(widgetProps.canOpenLocal(), false, 'no uiWorkspace injection means details stay disabled')
assert.equal(widgetProps.canOpenAgy(), true, 'the agy tab is visible, so external details are reachable')
assert.equal(typeof widgetProps.controller.setSession, 'function')
const icon = sidebar.component({ size: 16 })
assert.equal(icon.type, 'svg')
assert.equal(icon.props.width, 16)
assert.equal(icon.props.height, 16)
const pageProps = main.options.inject()
const tabRequests = []
assert.ok(pageProps.tabRequest, 'the dock and the page share one tab-request source')
const stopTabWatch = pageProps.tabRequest.subscribe(() => tabRequests.push(pageProps.tabRequest.getSnapshot()))
assert.equal(pageProps.tabRequest.getSnapshot().seq, 0, 'no request before the first click')
widgetProps.openAgy()
assert.equal(pageProps.tabRequest.getSnapshot().tab, 'agy')
assert.equal(pageProps.tabRequest.getSnapshot().seq, 1, 'a jump request is observable even when the panel is already mounted')
widgetProps.openAgy()
assert.equal(pageProps.tabRequest.getSnapshot().seq, 2, 'a repeated jump still notifies subscribers')
assert.equal(tabRequests.length, 2)
stopTabWatch()
assert.equal(pageProps.showPresets, true, 'missing sidebar.presets falls back to showing the presets tab')
assert.equal(pageProps.showAgy, true, 'missing sidebar.agy falls back to showing the external-tasks tab')
const pageController = pageProps.controller
await pageController.load()
await pageController.loadModels()
pageController.start('edit', original)
const tree = main.component(pageProps)
const nodes = []
function collect(node) { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) { node.forEach(collect); return } if (typeof node.type === 'function') { collect(node.type(node.props)); return } nodes.push(node); collect(node.props?.children) }
collect(tree)
assert.deepEqual(nodes.filter(node => node.props?.role === 'tab').map(node => node.props.children), ['子智能体', '外部任务'])
const byId = id => nodes.find(node => node.props?.id === `test-field-${id}`)
assert.equal(byId('name').props.readOnly, true)
assert.equal(byId('model').props.value, 'custom/unlisted')
assert.equal(byId('body').props.value, 'Persona\n\n')
assert.equal(byId('deep').props.value, '')
assert.equal(byId('maxRounds').props.value, '')
assert.equal(byId('thinking').type, 'select')
assert.equal(byId('background').type, 'select')
assert.ok(nodes.some(node => node.type === 'details' && node.props.open === false))
for (const id of ['name', 'display_name', 'description', 'model', 'thinking', 'body', 'deep', 'background', 'maxRounds']) assert.ok(nodes.some(node => node.type === 'label' && node.props.htmlFor === `test-field-${id}`))

// Verify dynamic model selection and reasoning efforts
pageController.field('model', 'openai/gpt-6.1-sol')
nodes.length = 0
collect(main.component(pageProps))
const solThinking = Array.from(byId('thinking').props.children.map(opt => opt.props.value))
assert.deepEqual(solThinking, ['', 'off', 'low', 'medium', 'high', 'xhigh', 'max'])
assert.equal(byId('thinking').props.disabled, false)

pageController.field('model', 'deepseek/deepseek-flash')
nodes.length = 0
collect(main.component(pageProps))
const flashThinking = Array.from(byId('thinking').props.children.map(opt => opt.props.value))
assert.deepEqual(flashThinking, ['', 'off', 'low', 'high', 'max'])
assert.equal(byId('thinking').props.disabled, false)

pageController.field('model', 'openai/gpt-4o')
nodes.length = 0
collect(main.component(pageProps))
assert.equal(byId('thinking').props.disabled, true)
assert.equal(byId('thinking').props.children[0].props.children, '不支持思考强度（继承/关闭）')

pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Verify card presentation and thinking intensity in list view
nodes.length = 0
collect(main.component(pageProps))
const card = nodes.find(node => node.type === 'article')
assert.ok(card, 'Card article must be rendered for preset entries')
const thinkingChip = nodes.find(node => node.props?.['data-kind'] === 'thinking')
assert.ok(thinkingChip, 'Thinking chip must be present in card meta')
assert.equal(thinkingChip.props?.['data-active'], 'true')
assert.equal(thinkingChip.props?.['data-level'], 'high')
assert.ok(nodes.some(node => node.props?.children === '思考强度：'))
assert.ok(nodes.some(node => node.props?.children === 'high'))
assert.ok(nodes.some(node => node.props?.['data-kind'] === 'model'))
assert.ok(nodes.some(node => node.props?.children === 'engineer.md'))
assert.ok(nodes.some(node => node.props?.['data-status'] === 'ready'))

// Issue#39: card switches shadow the edit form — the form must say so.
list = { directory: 'isolated/agents', entries: [{ ...original, switches: { model: 'openai/gpt-4o', thinking: 'low', dispatch: 'background', maxRounds: 30 }, effective: { model: 'openai/gpt-4o', thinking: 'low', dispatch: 'background', resume: 'off', maxRounds: 30 } }] }
await pageController.load()
pageController.start('edit', list.entries[0])
nodes.length = 0
collect(main.component(pageProps))
const overrideNote = nodes.find(node => node.props?.role === 'note')
assert.ok(overrideNote, 'override notice must render while card switches shadow the form')
const fieldsParagraph = [].concat(overrideNote.props.children).find(child => child?.props?.['data-override-fields'] !== undefined)
assert.ok(fieldsParagraph, 'notice must carry the machine-readable fields paragraph')
assert.equal(fieldsParagraph.props['data-override-fields'], '模型 openai/gpt-4o · 思考档位 low · 运行方式 后台 · 轮次上限 30')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// create mode has no original, so the note must stay off even with overrides live
pageController.start('create')
nodes.length = 0
collect(main.component(pageProps))
assert.ok(!nodes.some(node => node.props?.role === 'note'), 'create mode must not show the override note')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// every switch back to "follow" (null in confirmed values) means no note
list = { directory: 'isolated/agents', entries: [{ ...original, switches: { model: null, thinking: null, dispatch: null, resume: null, maxRounds: null }, effective: { dispatch: 'foreground', resume: 'off' } }] }
await pageController.load()
pageController.start('edit', original)
nodes.length = 0
collect(main.component(pageProps))
assert.ok(!nodes.some(node => node.props?.role === 'note'), 'no override notice when every switch is back to follow')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Issue#41-4: a user agy.md file card and the builtin agy card share the wire
// name `agy`. Each card must read its own state (`agy` vs `builtin:agy`), and
// the edit-form override note must work for agy.md — the old builtin-id
// exclusion (PR#40) wrongly suppressed it.
list = {
  directory: 'isolated/agents',
  entries: [{
    id: 'agy', version: 'v1', fields: { name: 'agy', display_name: 'AGY 文件', model: 'smoke/fileagy' }, body: 'x', source: '', structured: true,
    switches: { enable: true, model: 'smoke/fileagy', thinking: 'high', dispatch: 'background', maxRounds: 20 },
    effective: { model: 'smoke/fileagy', thinking: 'high', dispatch: 'background', resume: 'off', maxRounds: 20 },
  }],
  builtinMembers: [{
    id: 'agy', displayName: '外部任务', enabled: false, switches: { model: 'gemini-4-neon' },
    effective: { dispatch: 'background', resume: 'off' }, fixed: { dispatch: true, resume: true, maxRounds: true },
    modelOptions: [{ value: 'gemini-4-neon', name: 'Neon' }], thinkingOptions: ['high'], availability: { ok: true },
  }],
}
await pageController.load()
nodes.length = 0
collect(main.component(pageProps))
const agyScopes = nodes.filter(node => node.props?.['data-switch-row'] === 'agy')
assert.equal(agyScopes.length, 2, 'the agy.md file card and the builtin agy card each render a strip')
const gather = (node, bag) => {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) { node.forEach(child => gather(child, bag)); return }
  if (typeof node.type === 'function') { gather(node.type(node.props), bag); return }
  bag.push(node); gather(node.props?.children, bag)
}
const agyModelValues = agyScopes.map((scope) => { const bag = []; gather(scope, bag); return bag.find(node => node.props?.['data-switch-key'] === 'model')?.props.value })
assert.deepEqual(
  agyModelValues.slice().sort(),
  ['gemini-4-neon', 'smoke/fileagy'],
  'the two agy cards must each show their own model value',
)
const agyFileEntry = list.entries[0]
pageController.start('edit', agyFileEntry)
nodes.length = 0
collect(main.component(pageProps))
const agyNote = nodes.find(node => node.props?.role === 'note')
assert.ok(agyNote, 'agy.md edit mode must show the override note (the builtin-id exclusion is gone)')
const agyNoteFields = [].concat(agyNote.props.children).find(child => child?.props?.['data-override-fields'] !== undefined)
assert.ok(agyNoteFields, 'the agy.md note must carry the machine-readable fields paragraph')
assert.equal(agyNoteFields.props['data-override-fields'], '模型 smoke/fileagy · 思考档位 high · 运行方式 后台 · 轮次上限 20')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Issue#41-1: the thinking chip's data-level must derive from the same
// effective value as its text and active state — card switches shadow the
// frontmatter, so a file "off" with an inline "high" must NOT read level off.
list = {
  directory: 'isolated/agents',
  entries: [{
    id: 'chip', version: 'v1', fields: { name: 'chip', thinking: 'off' }, body: 'x', source: '', structured: true,
    switches: { thinking: 'high' },
    effective: { thinking: 'high', dispatch: 'foreground', resume: 'off' },
  }],
}
await pageController.load()
nodes.length = 0
collect(main.component(pageProps))
const chipOverride = nodes.find(node => node.props?.['data-kind'] === 'thinking')
assert.ok(chipOverride, 'thinking chip present on the card')
assert.equal(chipOverride.props['data-level'], 'high', 'data-level follows the effective thinking, not the frontmatter')
assert.equal(chipOverride.props['data-active'], 'true', 'an effective non-off thinking highlights the chip')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Reverse pin: no switch snapshot means the chips read the frontmatter.
// File "off" stays grey at level off; file "high" reads level high AND
// active true — data-active derives from the same effectiveThinking
// (PresetsPage isThinkingActive), so a plain file "high" can never be
// inactive; asserted per code fact.
list = { directory: 'isolated/agents', entries: [{ id: 'quiet', version: 'v1', fields: { name: 'quiet', thinking: 'off' }, body: '', source: '', structured: true }] }
await pageController.load()
nodes.length = 0
collect(main.component(pageProps))
const quietChip = nodes.find(node => node.props?.['data-kind'] === 'thinking')
assert.ok(quietChip, 'thinking chip present on the quiet card')
assert.equal(quietChip.props['data-level'], 'off', 'a file "off" with no switch snapshot reads level off')
assert.equal(quietChip.props['data-active'], 'false', 'a file "off" with no switch snapshot stays grey')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

list = { directory: 'isolated/agents', entries: [{ id: 'plain', version: 'v1', fields: { name: 'plain', thinking: 'high' }, body: '', source: '', structured: true }] }
await pageController.load()
nodes.length = 0
collect(main.component(pageProps))
const plainChip = nodes.find(node => node.props?.['data-kind'] === 'thinking')
assert.ok(plainChip, 'thinking chip present on the plain card')
assert.equal(plainChip.props['data-level'], 'high', 'a file "high" with no switch snapshot reads level high')
assert.equal(plainChip.props['data-active'], 'true', 'a file "high" with no switch snapshot is active')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Issue#41-3: copy mode must flag that the source agent's inline switches do
// not travel with the copy — the prefilled fields stay the frontmatter values.
list = {
  directory: 'isolated/agents',
  entries: [{
    ...original,
    switches: { model: 'openai/gpt-4o', thinking: 'low', dispatch: 'background', maxRounds: 30 },
    effective: { model: 'openai/gpt-4o', thinking: 'low', dispatch: 'background', resume: 'off', maxRounds: 30 },
  }],
}
await pageController.load()
pageController.start('copy', list.entries[0])
nodes.length = 0
collect(main.component(pageProps))
const copyNote = nodes.find(node => node.props?.role === 'note')
assert.ok(copyNote, 'copy mode must flag the source agent’s live inline switches')
const copyNoteFields = [].concat(copyNote.props.children).find(child => child?.props?.['data-override-fields'] !== undefined)
assert.ok(copyNoteFields, 'the copy note must carry the machine-readable fields paragraph')
assert.equal(copyNoteFields.props['data-override-fields'], '模型 openai/gpt-4o · 思考档位 low · 运行方式 后台 · 轮次上限 30')
assert.equal(byId('model').props.value, 'custom/unlisted', 'copy prefill stays the frontmatter model, not the switch value')
assert.equal(byId('thinking').props.value, 'high', 'copy prefill stays the frontmatter thinking, not the switch value')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Issue#41-2: the model-profile layer (workspace .dsh-profile pin) becomes
// visible in the form when it differs from the frontmatter — a second note
// after the switch note, carrying the raw differing fields. The note reads
// the most recent list row's modelProfile. Fresh entry ids: switch records
// persist across list loads, and these fixtures carry no `switches` key, so
// a reused id would resurrect an earlier fixture's overrides.
const profileOriginal = { ...original, id: 'profiled', fields: { ...original.fields, name: 'profiled' }, source: '---\nname: profiled\n---\nPersona\n\n' }
list = {
  directory: 'isolated/agents',
  entries: [{ ...profileOriginal, modelProfile: { model: 'pinned/engineer', thinking: 'max' } }],
}
await pageController.load()
pageController.start('edit', list.entries[0])
nodes.length = 0
collect(main.component(pageProps))
const profileNote = nodes.find(node => node.props?.role === 'note')
assert.ok(profileNote, 'a pinned profile differing from the frontmatter must render the profile note')
const profileNoteChildren = [].concat(profileNote.props.children)
// issue#42-1 edit-side pin (new): the copy-context title must never leak into
// edit mode. Placed before the older title check so a "copy wording
// everywhere" regression fails on this new assertion first.
assert.ok(!profileNoteChildren.some(child => child?.props?.children === '源 agent 的模型 profile 钉住不随复制'), 'edit mode must not show the copy-context title')
assert.ok(profileNoteChildren.some(child => child?.props?.children === '模型 profile 覆盖生效中'), 'profile note title renders')
const profileFieldsParagraph = profileNoteChildren.find(child => child?.props?.['data-profile-fields'] !== undefined)
assert.ok(profileFieldsParagraph, 'profile note carries the machine-readable fields paragraph')
assert.equal(profileFieldsParagraph.props['data-profile-fields'], 'model pinned/engineer · thinking max')
assert.ok(profileNoteChildren.some(child => typeof child?.props?.children === 'string' && child.props.children.includes('.md 回退值')), 'profile note hint explains the .md fallback relation')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// issue#42-1: the profile note carries copy-context wording in copy mode —
// the pinned profile belongs to the source agent and the copy's new name
// never inherits it. Edit mode keeps the original wording.
list = {
  directory: 'isolated/agents',
  entries: [{ ...profileOriginal, id: 'profiled-copy', fields: { ...profileOriginal.fields, name: 'profiled-copy' }, modelProfile: { model: 'pinned/engineer', thinking: 'max' } }],
}
await pageController.load()
pageController.start('copy', list.entries[0])
nodes.length = 0
collect(main.component(pageProps))
const copyProfileNote = nodes.find(node => node.props?.role === 'note')
assert.ok(copyProfileNote, 'copy mode renders the profile note when the source has a pin')
const copyProfileChildren = [].concat(copyProfileNote.props.children)
assert.ok(copyProfileChildren.some(child => child?.props?.children === '源 agent 的模型 profile 钉住不随复制'), 'copy mode uses the copy-specific profile title')
assert.ok(!copyProfileChildren.some(child => child?.props?.children === '模型 profile 覆盖生效中'), 'copy mode must not show the edit-context title')
assert.ok(copyProfileChildren.some(child => typeof child?.props?.children === 'string' && child.props.children.includes('不会带上')), 'copy hint says the copy does not inherit the pin')
assert.ok(copyProfileChildren.find(child => child?.props?.['data-profile-fields'])?.props['data-profile-fields'] === 'model pinned/engineer · thinking max', 'copy note still carries the raw source pin values')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// Profile equal to the frontmatter → no note (the pinned profile adds nothing
// the form does not already show).
list = {
  directory: 'isolated/agents',
  entries: [{ ...profileOriginal, id: 'profiled-same', fields: { ...profileOriginal.fields, name: 'profiled-same' }, modelProfile: { model: 'custom/unlisted', thinking: 'high' } }],
}
await pageController.load()
pageController.start('edit', list.entries[0])
nodes.length = 0
collect(main.component(pageProps))
assert.ok(!nodes.some(node => node.props?.role === 'note'), 'a profile equal to the frontmatter must not render the note')
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()

// test hygiene: hand the untouched list back to the later sections
list = { directory: 'isolated/agents', entries: [original] }
await pageController.load()

pageController.start('create')
pageController.field('name', '../unsafe')
await pageController.save()
nodes.length = 0
collect(main.component(pageProps))
assert.equal(byId('name').props['aria-invalid'], true, 'backend file id errors must target the internal-name input')
assert.ok(nodes.some(node => node.props?.id === 'test-field-name-error' && node.props.children === 'Unsafe name'))

// A list reply carrying language: 'ru' must switch the rendered strings to the Russian table.
pageController.discard('list')
if (pageController.getSnapshot().confirmation) await pageController.confirm()
listLanguage = 'ru'
await pageController.load()
nodes.length = 0
collect(main.component(pageProps))
assert.equal(pageController.getSnapshot().language, 'ru')
assert.ok(nodes.some(node => node.props?.children === 'Модель: '), 'list reply language=ru must render the Russian model chip label')
assert.ok(!nodes.some(node => node.props?.children === '模型：'), 'Chinese chip label must be replaced under language=ru')

for (const cleanup of cleanups.reverse()) cleanup()
assert.equal(styleNodes.length, 0)
assert.equal(registrations.size, 0)
// H3: bootstrap must synchronize the server language into the agy controller and
// must no longer expose the torn-read session/history side channels.
{
  const seamCleanups = []
  const seamRegistrations = new Map()
  listLanguage = 'es'
  module.exports.apply({
    effect(effect) { seamCleanups.push(effect()) },
    configForms,
    slots: { inject(_slot, callback) { seamCleanups.push(callback()) }, register(options, component) { const key = `${options.name}:${options.key ?? options.id ?? ''}`; seamRegistrations.set(key, { options, component }); return () => seamRegistrations.delete(key) } },
    sessions: { list: { getSnapshot: () => ({ ids: [], byId: {}, projectionsBySession: {} }), subscribe: () => () => {} }, async refreshProjections() {} },
    connection: { rpc: { async call(_channel, endpoint) { assert.equal(endpoint, 'subagent-presets/list'); return { ok: true, value: { ok: true, value: { ...list, language: listLanguage, sidebar: { presets: false, agy: true } } } } } } },
    remote: {},
  })
  await new Promise(resolve => setImmediate(resolve))
  const injected = seamRegistrations.get('main:subagent-presets').options.inject()
  assert.equal(injected.language, 'es')
  assert.equal(injected.agyController.getSnapshot().language, 'es', 'list.language must reach the agy controller')
  assert.equal(injected.showPresets, false)
  assert.equal(injected.showAgy, true)
  assert.equal('currentSessionId' in injected, false, 'snapshot owns the row session id')
  assert.equal('historyWindow' in injected, false, 'snapshot owns the history window')
  for (const cleanup of seamCleanups.reverse()) cleanup()
}

function mountTabPage(showPresets = true, showAgy = true) {
  let hookIndex = 0
  const states = []
  const refs = []
  const reactStub = {
    createElement,
    useState(initial) {
      const index = hookIndex++
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value }]
    },
    useEffect() {},
    useRef(initial) {
      const index = hookIndex++
      if (!(index in refs)) refs[index] = { current: initial }
      return refs[index]
    },
    useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    useId: () => 'tab-smoke',
  }
  const tabModule = { exports: {} }
  runInNewContext(js, { module: tabModule, exports: tabModule.exports, __PRESETS_CSS__: css, __AGY_CSS__: '', __SETTINGS_CSS__: '', __WIDGET_CSS__: '', require(id) {
    if (id === 'react') return reactStub
    if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
    if (id === '@deepseek-ai/dsh-client-ui-primitives') return { Button: 'HostButton', Input: 'HostInput', Modal: 'HostModal' }
    throw new Error(`Unexpected bundled dependency ${id}`)
  } })
  const render = () => {
    hookIndex = 0
    return tabModule.exports.SubagentPage({ controller: {}, agyController: {}, showPresets, showAgy, language: 'en' })
  }
  return { render, exports: tabModule.exports }
}

function shallowNodes(tree) {
  const found = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(visit); return }
    found.push(node)
    visit(node.props?.children)
  }
  visit(tree)
  return found
}

// M5: roving tabindex supports arrows/Home/End, moves focus, and renders one live panel.
{
  const mounted = mountTabPage()
  const focusCalls = []
  let tabs = shallowNodes(mounted.render()).filter(node => node.props?.role === 'tab')
  assert.deepEqual(tabs.map(tab => tab.props.tabIndex), [0, -1])
  for (const tab of tabs) tab.props.ref({ focus() { focusCalls.push(tab.props.id) } })
  const press = (key, index) => {
    let prevented = false
    tabs[index].props.onKeyDown({ key, preventDefault() { prevented = true } })
    assert.equal(prevented, true)
    tabs = shallowNodes(mounted.render()).filter(node => node.props?.role === 'tab')
  }
  press('ArrowRight', 0)
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), [false, true])
  assert.deepEqual(tabs.map(tab => tab.props.tabIndex), [-1, 0])
  assert.equal(focusCalls.at(-1), 'subagent-presets-agy-tab')
  press('Home', 1)
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), [true, false])
  press('End', 0)
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), [false, true])
  press('ArrowLeft', 1)
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), [true, false])
  press('ArrowRight', 0)
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), [false, true])
  let panels = shallowNodes(mounted.render()).filter(node => node.props?.role === 'tabpanel')
  assert.equal(panels.length, 1, 'inactive tab panel must not be rendered')
  assert.equal(panels[0].props['aria-labelledby'], tabs[1].props.id)
  tabs[1].props.onFocus()
  tabs = shallowNodes(mounted.render()).filter(node => node.props?.role === 'tab')
  assert.match(tabs[1].props.style.outline, /dsw-focus-ring-color/)
  tabs[1].props.onBlur()
  tabs = shallowNodes(mounted.render()).filter(node => node.props?.role === 'tab')
  assert.equal(tabs[1].props.style.outline, undefined)

  for (const [showPresets, showAgy, expected] of [[false, true, 'agy'], [true, false, 'presets']]) {
    const visible = mountTabPage(showPresets, showAgy)
    const visibleNodes = shallowNodes(visible.render())
    const visibleTabs = visibleNodes.filter(node => node.props?.role === 'tab')
    const visiblePanels = visibleNodes.filter(node => node.props?.role === 'tabpanel')
    assert.equal(visibleTabs.length, 1)
    assert.equal(visiblePanels.length, 1, 'hidden tabs must not leave dangling panel references')
    assert.equal(visiblePanels[0].props['aria-labelledby'], visibleTabs[0].props.id)
    assert.equal(visiblePanels[0].props.id, `subagent-presets-${expected}-panel`)
  }
  assert.equal(mountTabPage(false, false).render(), null)
}

// Low-cost AgyPage smoke: result metrics, one-decimal duration, expansion and empty details.
{
  const mounted = mountTabPage(false, true)
  const top = shallowNodes(mounted.render())
  const agyElement = top.find(node => typeof node.type === 'function')
  assert.deepEqual(Object.keys(agyElement.props), ['controller'])
  const smokeNow = 1_800_000_000_000
  const expanded = new Set(['empty'])
  const snapshot = {
    status: 'ready',
    rows: [
      { id: 'measured', label: 'Measured', createdAt: smokeNow - 1_000, outcome: 'completed' },
      { id: 'empty', label: 'Empty', createdAt: smokeNow - 1_000, outcome: 'completed' },
    ],
    language: 'en', sessionId: 'parent', historyWindow: { truncated: false, earliestTime: null }, observedAt: smokeNow,
    busy: {}, backgroundTimeoutMs: 3_600_000, expanded: {},
  }
  const agyController = {
    subscribe: () => () => {}, getSnapshot: () => snapshot, open() {}, close() {}, refresh() {},
    isExpanded: (_sessionId, id) => expanded.has(id),
    toggleExpanded: (_sessionId, id) => { if (expanded.has(id)) expanded.delete(id); else expanded.add(id) },
    settlementBody: (_sessionId, id) => id === 'measured' ? ['[agy · smoke-model · 0.8s · high · 12 tokens · 2 tool calls]', 'answer body'] : [],
  }
  nodes.length = 0
  collect(agyElement.type({ controller: agyController }))
  assert.ok(nodes.some(node => node.type === 'dl', 'metric grid must render'))
  assert.ok(nodes.some(node => node.type === 'dd' && node.props.children === '12'))
  assert.ok(nodes.some(node => node.type === 'dd' && node.props.children === '2'))
  assert.ok(nodes.some(node => node.type === 'p' && Array.isArray(node.props.children) && node.props.children.join('') === 'Elapsed: 0.8s'))
  assert.ok(nodes.some(node => node.type === 'p' && node.props.children === 'No settlement details'))
  assert.ok(!nodes.some(node => node.props?.children === 'answer body'))
  const expand = nodes.find(node => node.type === 'HostButton' && node.props['aria-label'] === 'View result Measured')
  expand.props.onClick()
  nodes.length = 0
  collect(agyElement.type({ controller: agyController }))
  assert.ok(nodes.some(node => node.props?.children === 'answer body'), 'expansion must reveal the cached settlement body')
}

console.log('Client state and compiled slot/component checks passed (patches, draft lifetime, confirmations, failures, fields, launcher effect, scoped styles and disposal).')

// --- Live sidebar visibility: conditional registration following `list.sidebar` (A6/A7). ---
// The vm sandbox above has no timers, so this harness supplies a manually ticked
// interval to drive the resync path deterministically without waiting 3 seconds.
function mountLive({ sidebar = { presets: true, agy: true }, failBootstrap = false, withoutSettings = false } = {}) {
  const cleanups = []
  const registrations = new Map()
  const timers = new Map()
  let timerSeq = 0
  let listCalls = 0
  let next = { ...list, language: 'zh', sidebar, agyActiveRuns: {} }
  let formSnapshot = { status: 'ready', value: {}, user: {}, base: undefined, revision: 1, writable: true }
  const formListeners = new Set()
  const localForms = {
    get() {
      return {
        getSnapshot: () => formSnapshot,
        subscribe(listener) { formListeners.add(listener); return () => formListeners.delete(listener) },
        async set() { return true },
      }
    },
  }
  let hookIndex = 0
  const states = []
  const refs = []
  const reactStub = {
    createElement,
    useState(initial) {
      const index = hookIndex++
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value }]
    },
    useEffect() {},
    useRef(initial) {
      const index = hookIndex++
      if (!(index in refs)) refs[index] = { current: initial }
      return refs[index]
    },
    useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    useId: () => 'live-tab',
  }
  const ctx = {
    effect(effect) { const dispose = effect(); if (typeof dispose === 'function') cleanups.push(dispose) },
    slots: {
      inject(_slot, callback) { const dispose = callback(); if (typeof dispose === 'function') cleanups.push(dispose); return dispose },
      register(options, component) {
        const key = `${options.name}:${options.key ?? options.id ?? ''}`
        registrations.set(key, { options, component })
        return () => registrations.delete(key)
      },
    },
    layout: { selectPanel() {} },
    sessions: { list: { getSnapshot: () => ({ ids: [], byId: {}, projectionsBySession: {} }), subscribe: () => () => {} }, async refreshProjections() {} },
    connection: { rpc: { async call(_channel, endpoint) {
      assert.equal(endpoint, 'subagent-presets/list')
      listCalls++
      if (failBootstrap && listCalls === 1) throw new Error('bootstrap offline')
      return { ok: true, value: { ok: true, value: next } }
    } } },
    remote: {},
    ...(withoutSettings ? {} : {
      configForms: localForms,
      inject(deps, callback) { if (deps.includes('configForms')) callback(ctx) },
    }),
  }
  const sandbox = {
    __PRESETS_CSS__: css, __AGY_CSS__: '', __SETTINGS_CSS__: '', __WIDGET_CSS__: '', document,
    setInterval(callback) { const id = ++timerSeq; timers.set(id, callback); return id },
    clearInterval(id) { timers.delete(id) },
    require(id) {
      if (id === 'react') return reactStub
      if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
      if (id === '@deepseek-ai/dsh-client-ui-primitives') return { Button: 'HostButton', Input: 'HostInput', Modal: 'HostModal' }
      throw new Error(`Unexpected bundled dependency ${id}`)
    },
  }
  sandbox.module = { exports: {} }
  sandbox.exports = sandbox.module.exports
  runInNewContext(js, sandbox)
  sandbox.module.exports.apply(ctx)
  const main = () => registrations.get('main:subagent-presets')
  const tabs = () => shallowNodes(main().component(main().options.inject())).filter(node => node.props?.role === 'tab').map(node => node.props.children)
  return {
    registrations,
    async ready() { await new Promise(resolve => setImmediate(resolve)) },
    tick() { for (const callback of [...timers.values()]) callback() },
    setSidebar(value) { next = { ...next, sidebar: value } },
    injected: () => main()?.options.inject(),
    tabs,
    activePanel() { return shallowNodes(main().component(main().options.inject())).find(node => node.props?.role === 'tabpanel')?.props.id },
    listCalls: () => listCalls,
    notifyForm(patch) {
      formSnapshot = { ...formSnapshot, ...patch }
      for (const listener of [...formListeners]) listener()
    },
    timerCount: () => timers.size,
    dispose() { for (const cleanup of cleanups.reverse()) cleanup() },
  }
}

{
  const live = mountLive({ sidebar: { presets: true, agy: true } })
  await live.ready()
  assert.equal(live.registrations.has('main:subagent-presets'), true)
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true)
  const firstMain = live.registrations.get('main:subagent-presets')

  // agy=false: tab2 is dropped while the single entry stays.
  live.setSidebar({ presets: true, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.notEqual(live.registrations.get('main:subagent-presets'), firstMain, 'a visibility change must rebuild the registration')
  assert.equal(live.injected().showAgy, false)
  assert.deepEqual(live.tabs(), ['子智能体'])

  // agy=true: tab2 is registered again.
  live.setSidebar({ presets: true, agy: true })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.injected().showAgy, true)
  assert.deepEqual(live.tabs(), ['子智能体', '外部任务'])

  // The active tab is remembered across a conditional re-registration.
  live.injected().onActiveChange('agy')
  live.setSidebar({ presets: false, agy: true })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.activePanel(), 'subagent-presets-agy-panel', 'active tab survives the tab-set change')

  // Both false: even the sidebar entry is unregistered.
  live.setSidebar({ presets: false, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.has('main:subagent-presets'), false, 'both tabs hidden unregisters the main panel')
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), false, 'both tabs hidden unregisters the sidebar entry')
  assert.equal(live.registrations.has('conversation.input.dock:subagent-status'), false, 'the widget follows the panel visibility switch')

  // Any recovery rebuilds the whole entry.
  live.setSidebar({ presets: true, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.has('main:subagent-presets'), true)
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true)
  assert.equal(live.registrations.has('conversation.input.dock:subagent-status'), true, 'recovery re-registers the dock widget')
  assert.deepEqual(live.tabs(), ['子智能体'])
  live.dispose()
  assert.equal(live.registrations.size, 0)
  assert.equal(live.timerCount(), 0)
}

// Bootstrap fail-open is unchanged, and live sync takes over on the next read.
{
  const live = mountLive({ failBootstrap: true })
  await live.ready()
  assert.equal(live.injected().showPresets, true, 'failed bootstrap keeps the presets tab')
  assert.equal(live.injected().showAgy, true, 'failed bootstrap keeps the agy tab')
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true)
  live.setSidebar({ presets: true, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.injected().showAgy, false, 'live sync takes over after a fail-open bootstrap')
  live.dispose()
}

// Disposing while a resync is in flight must not leave a registration or timer behind.
{
  const live = mountLive({ sidebar: { presets: true, agy: true } })
  await live.ready()
  live.setSidebar({ presets: false, agy: false })
  live.tick()
  live.dispose()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.size, 0, 'in-flight resync must not re-register after dispose')
  assert.equal(live.timerCount(), 0, 'dispose clears the resync timer')
  assert.equal(live.listCalls(), 2, 'no list read is issued after dispose')
}

console.log('Live conditional sidebar registration checks passed (tab toggling, recovery, fail-open and disposal).')

// --- optional configForms: settings tab is additive, never a hard dependency ---
{
  const live = mountLive({ withoutSettings: true })
  await live.ready()
  assert.equal(live.registrations.has('main:subagent-presets'), true, 'no configForms must not block the main panel')
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true, 'no configForms must not block the sidebar')
  assert.equal(live.registrations.has('settings.section:dsh-subagent-registry'), false, 'no settings tab without configForms')
  const bundleConfig = live.registrations.get('plugins.bundle.config:@aiwayds/dsh-subagent-registry')
  assert.ok(bundleConfig, 'plugins.bundle.config stays registered without configForms')
  assert.equal(bundleConfig.options.key, '@aiwayds/dsh-subagent-registry')
  const bundleFace = bundleConfig.options.inject()
  assert.equal(bundleFace.getSnapshot().status, 'unavailable', 'bundle config reports unavailable until configForms arrives')
  live.dispose()
  console.log('PASS optional settings: hosts without configForms keep both main panels and show unavailable bundle config')
}

// --- config-form notifications resync the sidebar without the 3s poll --------
{
  const live = mountLive()
  await live.ready()
  const before = live.listCalls()
  live.setSidebar({ presets: false, agy: true })
  live.notifyForm({ user: { hidePresetsEntry: true } })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.listCalls(), before + 1, 'a settings write triggers an immediate list re-read')
  assert.equal(live.injected().showPresets, false, 'sidebar follows the settings toggle without a poll tick')
  assert.equal(live.registrations.has('settings.section:dsh-subagent-registry'), true)
  assert.equal(live.registrations.has('plugins.bundle.config:@aiwayds/dsh-subagent-registry'), true)
  // Bound accessors must be stable across slot re-injection (useSyncExternalStore).
  const face = live.registrations.get('settings.section:dsh-subagent-registry').options.inject()
  const again = live.registrations.get('settings.section:dsh-subagent-registry').options.inject()
  assert.equal(again.subscribe, face.subscribe, 'subscribe identity stays stable')
  assert.equal(again.getSnapshot, face.getSnapshot, 'getSnapshot identity stays stable')
  assert.equal(again.set, face.set, 'set identity stays stable')
  live.dispose()
  console.log('PASS immediate resync: config-form notifications drive the sidebar; bound accessors are stable')
}

// --- showInSidebar toggles ONLY sidebar.panellist, never main or dock widget -
{
  const live = mountLive({ sidebar: { presets: true, agy: true } })
  await live.ready()
  const initialMain = live.registrations.get('main:subagent-presets')
  const initialDock = live.registrations.get('conversation.input.dock:subagent-status')
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true)

  // Flip off: unmount sidebar synchronously, keep main and dock untouched.
  live.notifyForm({ user: { showInSidebar: false } })
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), false, 'showInSidebar=false unmounts sidebar.panellist immediately')
  assert.equal(live.registrations.get('main:subagent-presets'), initialMain, 'main registration stays mounted untouched')
  assert.equal(live.registrations.get('conversation.input.dock:subagent-status'), initialDock, 'dock registration stays mounted untouched')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), false, 'RPC resync preserves showInSidebar=false')

  // Hide both tabs: unmounts main and dock; sidebar remains absent.
  live.setSidebar({ presets: false, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.has('main:subagent-presets'), false)
  assert.equal(live.registrations.has('conversation.input.dock:subagent-status'), false)
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), false)

  // Recover a tab while showInSidebar is still false: main and dock return, sidebar stays hidden.
  live.setSidebar({ presets: true, agy: false })
  live.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(live.registrations.has('main:subagent-presets'), true)
  assert.equal(live.registrations.has('conversation.input.dock:subagent-status'), true)
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), false, 'sidebar stays hidden while showInSidebar=false')

  // Flip back on: remount sidebar synchronously, keep main and dock untouched.
  const recoveredMain = live.registrations.get('main:subagent-presets')
  const recoveredDock = live.registrations.get('conversation.input.dock:subagent-status')
  live.notifyForm({ user: { showInSidebar: true } })
  assert.equal(live.registrations.has('sidebar.panellist:subagent-presets'), true, 'showInSidebar=true remounts sidebar.panellist immediately')
  assert.equal(live.registrations.get('main:subagent-presets'), recoveredMain, 'main registration stays untouched when sidebar remounts')
  assert.equal(live.registrations.get('conversation.input.dock:subagent-status'), recoveredDock, 'dock registration stays untouched when sidebar remounts')
  live.dispose()
  console.log('PASS showInSidebar: toggles only sidebar.panellist while keeping main and dock mounted')
}
