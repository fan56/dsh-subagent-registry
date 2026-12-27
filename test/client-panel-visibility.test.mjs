// The Plugins-settings tab must be a pure projection of the Host config form:
// no cached switch value, one config key per switch, snapshot-driven UI.
// Run: node --experimental-strip-types test/client-panel-visibility.test.mjs
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { checkedOf, maxRowsOf, PANEL_VISIBILITY_FIELDS, SHOW_IN_SIDEBAR_FIELD, showInSidebarOf, WIDGET_MAX_ROWS_FIELD, WIDGET_MAX_ROWS_OPTIONS } from '../src/client/panel-visibility-state.ts'
import { panelVisibilityStringsFor } from '../src/client/strings.ts'

// --- pure derivation: user layer > resolved value > false --------------------
const snapshot = (patch = {}) => ({
  status: 'ready', value: undefined, user: undefined, base: undefined, revision: 1, writable: true, ...patch,
})
assert.deepEqual([...PANEL_VISIBILITY_FIELDS], ['hidePresetsEntry', 'hideAgyEntry'])
for (const field of PANEL_VISIBILITY_FIELDS) {
  assert.equal(checkedOf(snapshot(), field), false, 'absent field defaults to false')
  assert.equal(checkedOf(snapshot({ value: { [field]: true } }), field), true)
  assert.equal(checkedOf(snapshot({ user: { [field]: true } }), field), true)
  assert.equal(
    checkedOf(snapshot({ value: { [field]: true }, user: { [field]: false } }), field), false,
    'an explicit user value wins over the resolved value',
  )
}

// --- showInSidebar: user layer > resolved value > true -----------------------
assert.equal(SHOW_IN_SIDEBAR_FIELD, 'showInSidebar')
assert.equal(showInSidebarOf(undefined), true, 'missing snapshot defaults showInSidebar to true')
assert.equal(showInSidebarOf(snapshot()), true, 'absent showInSidebar defaults to true')
assert.equal(showInSidebarOf(snapshot({ value: { showInSidebar: false } })), false)
assert.equal(showInSidebarOf(snapshot({ user: { showInSidebar: false } })), false)
assert.equal(
  showInSidebarOf(snapshot({ value: { showInSidebar: false }, user: { showInSidebar: true } })), true,
  'an explicit user value wins over the resolved value for showInSidebar',
)

// --- row cap: user layer > resolved value > default 3, junk clamps -----------
assert.equal(maxRowsOf(snapshot()), 3, 'the dock defaults to three rows')
assert.equal(maxRowsOf(snapshot({ value: { widgetMaxRows: 6 } })), 6)
assert.equal(maxRowsOf(snapshot({ value: { widgetMaxRows: 6 }, user: { widgetMaxRows: 1 } })), 1)
assert.equal(maxRowsOf(snapshot({ value: { widgetMaxRows: 99 } })), 10, 'the cap clamps to the schema maximum')
assert.equal(maxRowsOf(snapshot({ user: { widgetMaxRows: 0 } })), 1, 'the cap clamps to the schema minimum')
assert.equal(maxRowsOf(snapshot({ value: { widgetMaxRows: 'junk' } })), 3, 'junk falls back to the default')
assert.deepEqual([...WIDGET_MAX_ROWS_OPTIONS], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
assert.equal(WIDGET_MAX_ROWS_FIELD, 'widgetMaxRows')

// Compile the real component, then mount it with a tiny React face.
const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = await build({
  absWorkingDir: root, entryPoints: ['src/client/PanelVisibilityTab.tsx'],
  outfile: resolve(root, 'client-panel-visibility-ui-test.js'), bundle: true, write: false,
  format: 'cjs', platform: 'browser', packages: 'external', jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
})
const uiJs = bundled.outputFiles.find(file => file.path.endsWith('.js')).text
const element = (type, props) => ({ type, props })
// Keep hook state per mounted face, like React does across re-renders.
const stateByFace = new Map()
let currentFace
let hookIndex = 0
const react = {
  createElement: element,
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  useState: (initial) => {
    if (!stateByFace.has(currentFace)) stateByFace.set(currentFace, [])
    const hooks = stateByFace.get(currentFace)
    const at = hookIndex++
    if (!(at in hooks)) hooks[at] = typeof initial === 'function' ? initial() : initial
    return [hooks[at], next => { hooks[at] = typeof next === 'function' ? next(hooks[at]) : next }]
  },
}
const uiModule = { exports: {} }
runInNewContext(uiJs, {
  module: uiModule, exports: uiModule.exports,
  require(id) {
    if (id === 'react') return react
    if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
    throw new Error(`Unexpected bundled dependency ${id}`)
  },
})
const { PanelVisibilityTab } = uiModule.exports
const descendants = node => {
  const out = []
  const walk = current => {
    if (!current || typeof current !== 'object') return
    if (Array.isArray(current)) { current.forEach(walk); return }
    out.push(current)
    if (typeof current.type === 'function') walk(current.type(current.props ?? {}))
    walk(current.props?.children)
  }
  walk(node)
  return out
}
const flush = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => {
  let resolve
  const promise = new Promise(res => { resolve = res })
  return { promise, resolve }
}

/** Minimal bound config-form face with the real getSnapshot/subscribe/set shape. */
const makeFace = (overrides = {}, setImpl) => {
  let snap = snapshot(overrides)
  const listeners = new Set()
  const calls = []
  const face = {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    getSnapshot() { return snap },
    async set(field, value) { calls.push({ field, value }); return setImpl ? setImpl(field, value) : true },
    language: 'zh',
    setSnapshot(patch) { snap = { ...snap, ...patch }; for (const listener of [...listeners]) listener() },
    calls,
  }
  return face
}
const render = face => {
  currentFace = face
  hookIndex = 0
  return descendants(PanelVisibilityTab(face))
}
const checkbox = (nodes, field) => {
  const input = nodes.find(node => node.type === 'input' && node.props?.['data-visibility-field'] === field)
  assert.ok(input, `missing checkbox for ${field}`)
  return input
}
const textOf = nodes => nodes.filter(node => typeof node.props?.children === 'string').map(node => node.props.children)

// --- default snapshot: showInSidebar true (top row), hide switches false -----
let face = makeFace({ value: {}, user: {} })
let nodes = render(face)
const allCheckboxes = nodes.filter(node => node.type === 'input' && node.props?.type === 'checkbox')
assert.equal(allCheckboxes[0]?.props?.['data-visibility-field'], SHOW_IN_SIDEBAR_FIELD, 'showInSidebar renders as the top toggle row')
assert.equal(checkbox(nodes, SHOW_IN_SIDEBAR_FIELD).props.checked, true, 'showInSidebar defaults to checked')
for (const field of PANEL_VISIBILITY_FIELDS) assert.equal(checkbox(nodes, field).props.checked, false)
assert.ok(textOf(nodes).some(text => text.includes('showInSidebar')))
assert.ok(textOf(nodes).some(text => text.includes('hidePresetsEntry')))
assert.ok(textOf(nodes).some(text => text.includes('hideAgyEntry')))

// --- showInSidebar follows user layer and writes its own key -----------------
face = makeFace({ value: { showInSidebar: true }, user: { showInSidebar: false } })
nodes = render(face)
assert.equal(checkbox(nodes, SHOW_IN_SIDEBAR_FIELD).props.checked, false)
checkbox(nodes, SHOW_IN_SIDEBAR_FIELD).props.onChange({ target: { checked: true } })
await flush()
assert.deepEqual(face.calls, [{ field: SHOW_IN_SIDEBAR_FIELD, value: true }])
assert.equal(checkbox(render(face), SHOW_IN_SIDEBAR_FIELD).props.checked, false, 'a write alone must not flip showInSidebar')
face.setSnapshot({ user: { showInSidebar: true } })
assert.equal(checkbox(render(face), SHOW_IN_SIDEBAR_FIELD).props.checked, true, 'snapshot refresh flips showInSidebar')

// --- missing form / configForms not ready never throws -----------------------
{
  const bare = { view: 'page', form: undefined, language: 'zh' }
  const bareNodes = render(bare)
  assert.equal(checkbox(bareNodes, SHOW_IN_SIDEBAR_FIELD).props.disabled, true)
  assert.ok(textOf(bareNodes).includes(panelVisibilityStringsFor('zh').disabledHint))
  assert.equal(PanelVisibilityTab({ view: 'summary', form: undefined, language: 'en' }), null)
}

// --- user layer drives the first switch --------------------------------------
face = makeFace({ value: { hidePresetsEntry: false }, user: { hidePresetsEntry: true } })
nodes = render(face)
assert.equal(checkbox(nodes, 'hidePresetsEntry').props.checked, true)
assert.equal(checkbox(nodes, 'hideAgyEntry').props.checked, false)

// --- flipping a switch writes exactly its own config key ---------------------
face = makeFace({ value: { hidePresetsEntry: false, hideAgyEntry: false }, user: {} })
nodes = render(face)
checkbox(nodes, 'hidePresetsEntry').props.onChange({ target: { checked: true } })
await flush()
assert.deepEqual(face.calls, [{ field: 'hidePresetsEntry', value: true }])
checkbox(render(face), 'hideAgyEntry').props.onChange({ target: { checked: true } })
await flush()
assert.deepEqual(face.calls, [
  { field: 'hidePresetsEntry', value: true },
  { field: 'hideAgyEntry', value: true },
])

// --- no local residue: the snapshot remains the only source of truth ----------
face = makeFace({ value: { hidePresetsEntry: false }, user: {} })
nodes = render(face)
checkbox(nodes, 'hidePresetsEntry').props.onChange({ target: { checked: true } })
await flush()
assert.equal(checkbox(render(face), 'hidePresetsEntry').props.checked, false, 'a write alone must not flip the UI')
face.setSnapshot({ user: { hidePresetsEntry: true } })
assert.equal(checkbox(render(face), 'hidePresetsEntry').props.checked, true, 'snapshot refresh follows a manual config edit')
face.setSnapshot({ user: undefined, value: { hidePresetsEntry: false } })
assert.equal(checkbox(render(face), 'hidePresetsEntry').props.checked, false, 'clearing the override reverts to the value')

// --- aria-busy follows the in-flight write -----------------------------------
const gate = deferred()
face = makeFace({}, () => gate.promise)
nodes = render(face)
checkbox(nodes, 'hideAgyEntry').props.onChange({ target: { checked: true } })
await flush()
nodes = render(face)
assert.equal(nodes[0].props['aria-busy'], true)
assert.equal(checkbox(nodes, 'hideAgyEntry').props['aria-busy'], true)
gate.resolve(true)
await flush()
nodes = render(face)
assert.equal(nodes[0].props['aria-busy'], false)

// --- disabled when the form is not ready or not writable ---------------------
for (const overrides of [{ status: 'loading' }, { status: 'unavailable' }, { writable: false }]) {
  face = makeFace(overrides)
  nodes = render(face)
  for (const field of PANEL_VISIBILITY_FIELDS) {
    assert.equal(checkbox(nodes, field).props.disabled, true, `${JSON.stringify(overrides)} disables ${field}`)
  }
  assert.ok(textOf(nodes).includes(panelVisibilityStringsFor('zh').disabledHint))
  const before = face.calls.length
  checkbox(nodes, 'hidePresetsEntry').props.onChange({ target: { checked: true } })
  await flush()
  assert.equal(face.calls.length, before, 'a disabled switch cannot write')
}

// --- the row-cap select writes its own key and follows the snapshot ----------
face = makeFace({ value: { widgetMaxRows: 3 }, user: {} })
nodes = render(face)
const select = nodes.find(node => node.type === 'select' && node.props?.['data-max-rows-field'] === WIDGET_MAX_ROWS_FIELD)
assert.ok(select, 'the settings tab renders the row-cap select')
assert.equal(select.props.value, 3)
select.props.onChange({ target: { value: '6' } })
await flush()
assert.deepEqual(face.calls.at(-1), { field: WIDGET_MAX_ROWS_FIELD, value: 6 })
assert.equal(nodes.find(node => node.type === 'select' && node.props?.['data-max-rows-field'] === WIDGET_MAX_ROWS_FIELD).props.value, 3, 'a write alone must not flip the select')
face.setSnapshot({ user: { widgetMaxRows: 6 } })
assert.equal(render(face).find(node => node.type === 'select' && node.props?.['data-max-rows-field'] === WIDGET_MAX_ROWS_FIELD).props.value, 6)
assert.ok(textOf(render(face)).some(text => text.includes('widgetMaxRows')))

// --- four-language tab label and showInSidebar copy --------------------------
assert.equal(panelVisibilityStringsFor('zh').tabLabel, '子智能体面板')
assert.equal(panelVisibilityStringsFor('en').tabLabel, 'Subagent panel')
assert.equal(panelVisibilityStringsFor('zh').showInSidebarTitle, '显示在左侧导航栏')
assert.equal(panelVisibilityStringsFor('en').showInSidebarTitle, 'Show in left sidebar')
for (const lang of ['zh', 'en', 'ru', 'es']) {
  const strings = panelVisibilityStringsFor(lang)
  assert.ok(strings.showInSidebarTitle.length > 0, `${lang} provides showInSidebarTitle`)
  assert.ok(strings.showInSidebarDesc.includes('showInSidebar'), `${lang} desc names showInSidebar`)
}

// --- failed writes show a transient alert and never cache a switch value -----
{
  face = makeFace({ value: { hidePresetsEntry: false }, user: {} }, () => false)
  nodes = render(face)
  checkbox(nodes, 'hidePresetsEntry').props.onChange({ target: { checked: true } })
  await flush()
  nodes = render(face)
  const alert = nodes.find(node => node.props?.role === 'alert')
  assert.ok(alert, 'a refused write (set => false) shows role=alert')
  assert.equal(alert.props.children, panelVisibilityStringsFor('zh').writeFailed)
  assert.equal(checkbox(nodes, 'hidePresetsEntry').props.checked, false, 'the checkbox remains snapshot-derived')
  face.setSnapshot({ user: { hidePresetsEntry: true } })
  assert.equal(checkbox(render(face), 'hidePresetsEntry').props.checked, true, 'snapshot refresh still wins')

  face = makeFace({ value: { hideAgyEntry: false }, user: {} }, () => { throw new Error('offline') })
  nodes = render(face)
  checkbox(nodes, 'hideAgyEntry').props.onChange({ target: { checked: true } })
  await flush()
  assert.ok(render(face).some(node => node.props?.role === 'alert'), 'a rejecting set shows the same alert')

  // The next successful write clears the alert.
  let ok = true
  face = makeFace({ value: { hideAgyEntry: false }, user: {} }, () => ok)
  nodes = render(face)
  checkbox(nodes, 'hideAgyEntry').props.onChange({ target: { checked: true } })
  await flush()
  assert.equal(render(face).some(node => node.props?.role === 'alert'), false)
  ok = false
  checkbox(render(face), 'hideAgyEntry').props.onChange({ target: { checked: true } })
  await flush()
  assert.ok(render(face).some(node => node.props?.role === 'alert'))
  ok = true
  checkbox(render(face), 'hideAgyEntry').props.onChange({ target: { checked: true } })
  await flush()
  assert.equal(render(face).some(node => node.props?.role === 'alert'), false, 'a later success clears the alert')
  console.log('PASS write failure: transient role=alert and no cached switch value')
}

console.log('client-panel-visibility: PASS — snapshot-only switches, per-key writes, snapshot follow, busy and disabled states')
