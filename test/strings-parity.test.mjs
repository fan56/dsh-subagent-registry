// Design v2 §8: the four UI string tables must expose the same keys, even
// where ru/es currently reuse English placeholder wording.
// Run: node --experimental-strip-types test/strings-parity.test.mjs
import assert from 'node:assert/strict'
import { agyStringsFor, LANGUAGES, panelVisibilityStringsFor, stringsFor } from '../src/client/strings.ts'
import { subagentWidgetStringsFor } from '../src/client/subagent-widget-strings.ts'

assert.deepEqual([...LANGUAGES], ['zh', 'en', 'ru', 'es'], 'the four shipped languages')

const keySets = (pick) => LANGUAGES.map((lang) => ({ lang, keys: Object.keys(pick(lang)).sort() }))
for (const [name, pick] of [
  ['presets strings', lang => stringsFor(lang)],
  ['agy panel strings', lang => agyStringsFor(lang)],
  ['panel visibility strings', lang => panelVisibilityStringsFor(lang)],
  ['subagent widget strings', lang => subagentWidgetStringsFor(lang)],
]) {
  const tables = keySets(pick)
  const expected = tables[0].keys
  assert(expected.length > 0, `${name}: baseline table has keys`)
  for (const { lang, keys } of tables) {
    assert.deepEqual(keys, expected, `${name}: ${lang} top-level keys match zh`)
  }
  console.log(`PASS ${name}: ${LANGUAGES.join('/')} share ${expected.length} top-level keys`)
}

// issue#43: the ru table's three late-added switch-note keys were English
// placeholders that slipped past key-only parity. The earlier switch keys
// (L403-L429) and `thinkingChipLabel` are intentionally English per the
// source comments and 702f225, so pin ONLY these three translated keys.
const CYRILLIC = /[\u0400-\u04FF]/
const ruSwitchNotes = stringsFor('ru')
const enSwitchNotes = stringsFor('en')
for (const key of ['switchEffectiveHint', 'switchOverrideTitle', 'switchOverrideHint']) {
  const ruValue = ruSwitchNotes[key]
  const enValue = enSwitchNotes[key]
  const rendered = typeof ruValue === 'function' ? ruValue('Follow') : ruValue
  assert.equal(typeof rendered, 'string', `${key}: ru value is a string or string-returning function`)
  assert(CYRILLIC.test(rendered), `${key}: ru value must contain Cyrillic (issue#43)`)
  assert.notEqual(rendered, typeof enValue === 'function' ? enValue('Follow') : enValue, `${key}: ru value must differ from en`)
}
const ruOverrideHint = ruSwitchNotes.switchOverrideHint('Follow')
assert(ruOverrideHint.includes('Follow'), 'switchOverrideHint: ru reverse-case keeps the follow-label interpolation')

console.log('strings parity checks passed')
