#!/usr/bin/env node
// specs/testing/spec.md — the UI slop gate. Walks the web app, prints one
// `path:line: rule — message` per finding and exits 1 if there are any.
// `--fix` rewrites only the mechanical findings (radius snapping); judgement
// calls always stay report-only.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyFixes, declaredTokens, detect } from './slop-rules.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const appDir = join(root, 'apps/web/app')
const localeDir = join(root, 'apps/web/i18n/locales')

function fail(message) {
  console.error(`slop: ${message}`)
  process.exit(1)
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) walk(full, out)
    } else out.push(full)
  }
  return out
}

const args = process.argv.slice(2)
const fix = args.includes('--fix')
const unknown = args.filter((a) => a !== '--fix')
if (unknown.length) fail(`unknown argument ${unknown[0]} (only --fix)`)

const appFiles = walk(appDir)
const declared = new Set()
for (const file of appFiles) {
  if (/\.(vue|css|ts)$/.test(file)) {
    for (const t of declaredTokens(readFileSync(file, 'utf8'))) declared.add(t)
  }
}

const targets = [
  ...appFiles.filter((f) => f.endsWith('.vue')),
  ...readdirSync(localeDir).filter((f) => f.endsWith('.json')).map((f) => join(localeDir, f)),
]

let total = 0
let fixed = 0
for (const file of targets) {
  const path = relative(root, file).split('\\').join('/')
  const text = readFileSync(file, 'utf8')
  const storyPath = file.replace(/\.vue$/, '.stories.ts')
  const stories = file.endsWith('.vue')
    ? existsSync(storyPath) ? readFileSync(storyPath, 'utf8') : null
    : undefined
  const findings = detect(path, text, { declared, stories })
  if (fix) {
    const next = applyFixes(text, findings)
    if (next !== text) {
      writeFileSync(file, next)
      fixed += findings.filter((f) => f.fix).length
    }
  }
  for (const f of findings.filter((f) => !fix || !f.fix)) {
    console.log(`${f.path}:${f.line}: ${f.rule} — ${f.message}`)
    total++
  }
}

if (fix) console.log(`slop: rewrote ${fixed} finding${fixed === 1 ? '' : 's'}`)
if (total) {
  console.error(`slop: ${total} finding${total === 1 ? '' : 's'}`)
  process.exit(1)
}
console.log('slop: clean')
