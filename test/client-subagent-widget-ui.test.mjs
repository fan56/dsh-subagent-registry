// Rendered-dock checks for the compact subagent widget: rows, statuses, glyphs,
// cap, disabled details and the empty state.
// Run: node --experimental-strip-types test/client-subagent-widget-ui.test.mjs
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = await build({
  absWorkingDir: root, entryPoints: ['src/client/SubagentWidget.tsx'],
  outfile: resolve(root, 'client-subagent-widget-ui-test.js'), bundle: true, write: false,
  format: 'cjs', platform: 'browser', packages: 'external', jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
})
const uiJs = bundled.outputFiles.find(file => file.path.endsWith('.js')).text
const element = (type, props) => ({ type, props })

let effects = []
const react = {
  createElement: element,
  useEffect: effect => { effects.push(effect) },
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
}
const module = { exports: {} }
runInNewContext(uiJs, {
  module, exports: module.exports,
  require(id) {
    if (id === 'react') return react
    if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
    if (id === '@deepseek-ai/dsh-client-ui-primitives') return { StateDot: props => element('StateDot', props) }
    throw new Error(`Unexpected bundled dependency ${id}`)
  },
})
const { SubagentWidgetDock, formatDuration } = module.exports

const row = (patch = {}) => ({
  id: 'child', title: 'child', mode: 'one-shot', status: 'running',
  createdAt: 1_000, evidenceAt: 1_000, ...patch,
})
const snapshot = (patch = {}) => ({
  sessionId: 'parent', rows: [], hiddenCount: 0, totalCount: 0, runningCount: 0,
  language: 'en', observedAt: 10_000, ...patch,
})
const controllerFor = state => ({ setSession() {}, open() {}, close() {}, subscribe: () => () => {}, getSnapshot: () => state })
const props = (state, patch = {}) => ({
  sessionId: 'parent', controller: controllerFor(state),
  canOpenLocal: () => true, openLocal: () => { props.opened = true },
  canOpenAgy: () => true, openAgy: () => { props.openedAgy = true },
  ...patch,
})

// Formatting helper: seconds, minutes, hours.
assert.equal(formatDuration(0), '0s')
assert.equal(formatDuration(59_999), '59s')
assert.equal(formatDuration(61_000), '1m 1s')
assert.equal(formatDuration(3_700_000), '1h 1m')

// Empty state renders nothing at all.
assert.equal(SubagentWidgetDock(props(snapshot())), null)

// One running local child: header count, status label, and the enabled card.
const nodes = []
const collect = node => {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) { node.forEach(collect); return }
  nodes.push(node)
  if (typeof node.type === 'function') { collect(node.type(node.props ?? {})); return }
  collect(node.props?.children)
}
collect(SubagentWidgetDock(props(snapshot({
  rows: [
    row({ model: 'Hy4 flash Free', effort: 'high', turns: 2, steps: 7 }),
    row({ id: 'done', title: 'done', status: 'ended', evidenceAt: 9_000, detail: 'all good' }),
  ],
  totalCount: 2, runningCount: 1,
}))))
const text = nodes.filter(node => typeof node.props?.children === 'string').map(node => node.props.children)
assert.ok(text.includes('1 running · 2 total'), 'header reports running and total')
const cards = nodes.filter(node => node.type === 'button' && node.props?.['data-status'] !== undefined)
assert.equal(cards.length, 2)
assert.equal(cards[0].props['data-status'], 'running')
assert.equal(cards[0].props['aria-disabled'], undefined, 'an available card is a normal button')
assert.equal(cards[1].props['data-status'], 'ended')
assert.ok(text.includes('all good'), 'the reducer-provided detail renders inline')
assert.ok(text.includes('Hy4 flash Free · high'), 'the model route renders beside the name')
assert.ok(text.includes('2 turns · 7 steps'), 'turn and step counts render on the same line')
assert.equal(text.filter(value => value === 'Running').length, 1, 'status is labelled once per row')
assert.ok(text.includes('Running') && text.includes('Ended'))
assert.ok(nodes.some(node => node.type === 'StateDot' && node.props.state === 'ongoing'), 'a running row spins in the glyph slot')
assert.ok(nodes.some(node => node.type === 'svg' && node.props.viewBox === '0 0 12 12'), 'an ended row replaces the spinner with a check')
assert.ok(!nodes.some(node => node.type === 'StateDot' && node.props.state === 'done'), 'no finished dot where the check belongs')

// External agy rows open the agy panel; unavailable local details disable the card.
props.opened = false
props.openedAgy = false
nodes.length = 0
collect(SubagentWidgetDock(props(snapshot({
  rows: [row({ id: 'agy-1', mode: 'external', title: 'agy' })],
  totalCount: 1, runningCount: 1,
}))))
let card = nodes.find(node => node.type === 'button' && node.props?.['data-status'] !== undefined)
card.props.onClick()
assert.equal(props.openedAgy, true, 'external rows route to the external-tasks panel')

nodes.length = 0
collect(SubagentWidgetDock(props(snapshot({ rows: [row()], totalCount: 1, runningCount: 1 }), { canOpenLocal: () => false })))
card = nodes.find(node => node.type === 'button' && node.props?.['data-status'] !== undefined)
assert.equal(card.props['aria-disabled'], true, 'a host without workspace navigation marks the card unavailable')
assert.equal(card.props.disabled, undefined, 'the card stays focusable so the reason is reachable')
assert.equal(card.props.title, 'This host cannot open subagent details')
// Clicking an unavailable card must not navigate and must not throw; the
// visible reason rides the card tooltip/notice, never a silent no-op crash.
let opened = 0
nodes.length = 0
collect(SubagentWidgetDock(props(snapshot({ rows: [row()], totalCount: 1, runningCount: 1 }), {
  canOpenLocal: () => false,
  openLocal: () => { opened += 1 },
})))
card = nodes.find(node => node.type === 'button' && node.props?.['data-status'] !== undefined)
card.props.onClick()
assert.equal(opened, 0, 'an unavailable card never opens a session')

// Overflow and unknown rows keep the widget honest.
nodes.length = 0
collect(SubagentWidgetDock(props(snapshot({
  rows: [row({ id: 'u', status: 'unknown', evidenceAt: 5_000 })],
  hiddenCount: 3, totalCount: 6, runningCount: 0,
}))))
const moreText = nodes.filter(node => typeof node.props?.children === 'string').map(node => node.props.children)
assert.ok(moreText.includes('+3 more'), 'overflow is summarised')
assert.ok(moreText.includes('Unknown'))

console.log('client-subagent-widget-ui: PASS — empty state, one-line cards with model and counts, statuses, agy routing, disabled details and overflow')
