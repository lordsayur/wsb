import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { describe, it } from 'node:test'
import { applyFixes, declaredTokens, detect, snapRadius } from './slop-rules.mjs'

// specs/testing/spec.md — the UI slop gate.
const vue = (css) => `<template><p /></template>\n<style scoped>\n${css}\n</style>\n`
const rules = (css, ctx) => detect('apps/web/app/components/atoms/X.vue', vue(css), ctx).map((f) => f.rule)

describe('radius', () => {
  it('snaps raw values to the nearest token and leaves tokens alone', () => {
    assert.equal(snapRadius('10px'), 'var(--radius-md)')
    assert.equal(snapRadius('0.375rem'), 'var(--radius-sm)')
    assert.equal(snapRadius('999px'), 'var(--radius-pill)')
    assert.equal(snapRadius('var(--radius-lg)'), null)
    assert.equal(snapRadius('50%'), null)
    assert.equal(snapRadius('0'), null)
  })

  it('rewrites only the radius value when fixing', () => {
    const text = vue('.a {\n  border-radius: 9px;\n  padding: 9px;\n}')
    const next = applyFixes(text, detect('apps/web/app/components/atoms/X.vue', text))
    assert.match(next, /border-radius: var\(--radius-md\);/)
    assert.match(next, /padding: 9px;/)
  })
})

describe('colour', () => {
  it('flags a hex literal but not a neutral scrim or a token', () => {
    assert.deepEqual(rules('.a { color: #ef4444; }'), ['off-token-colour'])
    assert.deepEqual(rules('.a { background: rgb(0 0 0 / 50%); color: #fff; }'), [])
    assert.deepEqual(rules('.a { color: var(--danger); }'), [])
  })

  it('lets a slop-ok comment exempt its whole rule block', () => {
    assert.deepEqual(rules('.a {\n  /* slop-ok: physical */\n  color: #b9cda8;\n  fill: #7f9470;\n}'), [])
  })

  it('leaves the pattern files alone', () => {
    const path = 'apps/web/app/components/organisms/PatternScene.vue'
    assert.deepEqual(detect(path, vue('.a { color: #b9cda8; }')), [])
  })
})

describe('chrome, tokens and copy', () => {
  it('flags glass blur', () => {
    assert.deepEqual(rules('.a { backdrop-filter: blur(8px); }'), ['decorative-chrome'])
  })

  it('flags a token used but declared nowhere', () => {
    const declared = declaredTokens(':root { --fg: red; }')
    assert.deepEqual(rules('.a { color: var(--fg); background: var(--ghost); }', { declared }), ['undefined-token'])
  })

  it('flags emoji in markup and in locale values', () => {
    assert.deepEqual(detect('a/X.vue', '<template><b>🔥 hot</b></template>').map((f) => f.rule), ['emoji-as-icon'])
    assert.deepEqual(detect('a/ms.json', '{\n  "a": "🔥 panas"\n}').map((f) => f.rule), ['emoji-as-icon'])
  })

  it('flags filler and placeholder copy in locale files', () => {
    const json = '{\n  "a": "Seamlessly powerful",\n  "b": "Submit",\n  "c": "Selamat datang"\n}'
    assert.deepEqual(detect('a/en.json', json).map((f) => f.line), [2, 3])
  })

  it('wants a story that exercises each loading, busy or error prop', () => {
    const sfc = '<script setup lang="ts">\ndefineProps<{ busy?: boolean }>()\n</script>'
    const path = 'apps/web/app/components/atoms/X.vue'
    assert.equal(detect(path, sfc, { stories: null }).length, 1)
    assert.equal(detect(path, sfc, { stories: 'args: { busy: false }' }).length, 1)
    assert.equal(detect(path, sfc, { stories: 'args: { busy: true }' }).length, 0)
  })
})

describe('the repository', () => {
  it('has no slop', () => {
    const out = execFileSync('node', ['scripts/slop.mjs'], {
      cwd: new URL('..', import.meta.url),
      encoding: 'utf8',
    })
    assert.match(out, /slop: clean/)
  })
})
