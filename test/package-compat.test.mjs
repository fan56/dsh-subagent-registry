// Offline peer-contract check: read THIS repo's package.json directly, with no
// archive path and no hardcoded range strings. The assertions are semantic —
// node-semver decides which versions the published host closure admits.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import semver from 'semver'

const cwd = fileURLToPath(new URL('../', import.meta.url))
const pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))
const peers = pkg.peerDependencies ?? {}
const peerMeta = pkg.peerDependenciesMeta ?? {}
const dependencies = pkg.dependencies ?? {}
const devDependencies = pkg.devDependencies ?? {}

const dshPeers = Object.keys(peers).filter(name => name.startsWith('@deepseek-ai/dsh-'))
assert.equal(dshPeers.length, 15, 'all 15 published DSH peers must be declared')

// The declared support matrix is 0.3.0-rc.1 through 0.3.0-rc.4. The range must
// admit every rc in that line and reject the previous line, the alpha line and
// the next minor — under BOTH default node-semver semantics and
// includePrerelease (no prerelease escape hatch may widen the declared support
// matrix).
const admitted = ['0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4']
const rejected = ['0.2.2-rc.5', '0.3.0-alpha.1', '0.4.0']
const semantics = [
  ['default', {}],
  ['includePrerelease', { includePrerelease: true }],
]
for (const name of dshPeers) {
  assert(semver.validRange(peers[name]), `${name} must declare a valid semver range`)
  for (const [label, options] of semantics) {
    for (const version of admitted) {
      assert(semver.satisfies(version, peers[name], options), `${name} must admit ${version} with ${label} semantics`)
    }
    for (const version of rejected) {
      assert(!semver.satisfies(version, peers[name], options), `${name} must reject ${version} with ${label} semantics`)
    }
  }
}

// schemastery peer stays on the 3.20 line and must admit both 3.20.0 and
// 3.20.1 so the rc.1–rc.4 host closures satisfy it; 3.19 is out of support.
const schemastery = '@deepseek-ai/schemastery'
for (const [label, options] of semantics) {
  assert(semver.satisfies('3.20.0', peers[schemastery], options), `schemastery peer must admit 3.20.0 with ${label} semantics`)
  assert(semver.satisfies('3.20.1', peers[schemastery], options), `schemastery peer must admit 3.20.1 with ${label} semantics`)
  assert(!semver.satisfies('3.19.0', peers[schemastery], options), `schemastery peer must reject 3.19.0 with ${label} semantics`)
}

// Every pinned devDependency that has a peer must agree with that peer, with
// default semantics (no includePrerelease escape hatch).
for (const [name, range] of Object.entries(peers)) {
  const pinned = devDependencies[name]
  if (pinned === undefined) continue
  assert(semver.satisfies(pinned, range), `devDependency ${name}@${pinned} must satisfy peer ${range}`)
  assert(semver.satisfies(pinned, range, { includePrerelease: true }), `devDependency ${name}@${pinned} must satisfy peer ${range} with includePrerelease`)
  if (name.startsWith('@deepseek-ai/dsh-')) {
    assert.equal(pinned, '0.3.0-rc.4', `${name} devDependency must be pinned to 0.3.0-rc.4`)
  }
}
assert.equal(devDependencies[schemastery], '3.20.1', 'schemastery devDependency must stay on 3.20.1')

// Host-owned packages stay peer-only; the host closure supplies exactly one
// copy. All peers are optional so npm/pnpm never materialize a second one.
assert.equal(dependencies[schemastery], undefined, 'schemastery must not be a direct dependency')
for (const name of Object.keys(peers)) {
  assert.equal(peerMeta[name]?.optional, true, `${name} must be an optional peer`)
}

console.log(`package-compat: PASS — ${pkg.version}, 15 DSH peers admit ${admitted.join(' / ')} (reject 0.2.2-rc.5 / 0.3.0-alpha.1 / 0.4.0), schemastery admits 3.20.0 and 3.20.1, devDeps agree, all peers optional`)
