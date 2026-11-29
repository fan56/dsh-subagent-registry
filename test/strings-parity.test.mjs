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

console.log('strings parity checks passed')
