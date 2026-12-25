// specs/web/spec.md — draws Home's pattern bands and the maps that light them. One drawing makes every map of a design, so colour, relief and metal
// line up exactly. Original art, drawn from maths; the motifs' sources are in
// the spec; the plaster and the rail's wood are the app's own photographs. The
// mosaic has its own script; bake it first, its thumbnail is made here. Run in the devcontainer: node apps/web/scripts/patterns/bake.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const out = fileURLToPath(new URL('../../public/patterns/', import.meta.url))
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()
page.on('pageerror', (error) => {
  throw error
})
await page.addScriptTag({ path: fileURLToPath(new URL('./draw.js', import.meta.url)) })
const photo = async (path) =>
  `data:image/webp;base64,${await readFile(fileURLToPath(new URL(path, import.meta.url)), 'base64')}`
const photos = {
  plaster: await photo('./photos/plaster.webp'),
  wood: await photo('./photos/wood.webp'),
  'mosaic-light': await photo('../../public/mosaic/field-light.webp'),
  'mosaic-dark': await photo('../../public/mosaic/field-dark.webp'),
}
const maps = await page.evaluate((sources) => globalThis.bake(sources), photos)
await browser.close()
for (const [name, data] of Object.entries(maps)) {
  const bytes = Buffer.from(data.split(',')[1], 'base64')
  await writeFile(`${out}${name}.webp`, bytes)
  console.log(`${name}.webp`, `${Math.round(bytes.length / 1024)} KB`)
}
