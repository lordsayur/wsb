import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, waitFor } from '@storybook/test'
import HomeBackdrop from './HomeBackdrop.vue'

// specs/web/spec.md — organism: what stands behind the home deck. `clientOnly`
// opts into the real slot, so the Three.js scene mounts; without WebGL the CSS
// band is the fallback.
const meta: Meta<typeof HomeBackdrop> = {
  title: 'Organisms/HomeBackdrop',
  component: HomeBackdrop,
  decorators: [
    // A small phone, not the whole window: the scene is drawn in software here,
    // and a full window of it starves the stories running beside it.
    () => ({ template: '<div style="position: relative; inline-size: 240px; block-size: 420px"><story /></div>' }),
  ],
  args: { background: 'tenunan' },
}
export default meta

type Story = StoryObj<typeof HomeBackdrop>

const scene = async (root: HTMLElement) => {
  await waitFor(() => expect(root.querySelector('.lit canvas')).toBeTruthy(), { timeout: 10_000 })
  return root.querySelector('.pattern-scene')!
}

// Before the scene (or where it never comes) the flat drawing stands in.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.is-tenunan .band')).toBeTruthy()
    await expect(canvasElement.querySelector('.home-backdrop')).toHaveAttribute('aria-hidden', 'true')
  },
}

export const Aurora: Story = {
  args: { background: 'aurora' },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.lit')).toBeNull()
  },
}

// The reader picks the pattern, the theme its colours and the clock its light:
// the hour is pinned so every run looks the same.
const lit = (
  background: 'lattice' | 'tenunan' | 'kipas' | 'zellij',
  theme: 'light' | 'dark',
  hour: number,
  paused = false,
): Story => ({
  args: { background, theme, hour, paused },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    const band = await scene(canvasElement)
    await expect(band).toHaveAttribute('data-light', hour < 18 ? 'sun' : 'moon')
    await waitFor(() => expect(band).toHaveAttribute('data-look', `${background}-${theme}`), { timeout: 10_000 })
  },
})
// The tested ones are held still, as behind another slide: they stay lit, and a
// software renderer is not kept busy while the stories beside them run.
export const LatticeDark = lit('lattice', 'dark', 9, true)
export const TenunanLight = lit('tenunan', 'light', 21, true)

// To look at only: each scene costs a software renderer seconds that the
// stories beside it need, and the two above already cross theme with time.
export const LatticeLight: Story = { ...lit('lattice', 'light', 9), tags: ['!test'] }
export const TenunanDark: Story = { ...lit('tenunan', 'dark', 21), tags: ['!test'] }
export const KipasLight: Story = { ...lit('kipas', 'light', 9), tags: ['!test'] }
export const KipasDark: Story = { ...lit('kipas', 'dark', 21), tags: ['!test'] }
export const ZellijLight: Story = { ...lit('zellij', 'light', 9), tags: ['!test'] }
export const ZellijDark: Story = { ...lit('zellij', 'dark', 21), tags: ['!test'] }

// The mosaic is a whole wall with a scene of its own.
const mosaic = (theme: 'light' | 'dark', hour: number, paused = false): Story => ({
  args: { background: 'mosaic', theme, hour, paused },
  parameters: { clientOnly: true },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('.mosaic-scene')).toHaveAttribute('data-look', theme), {
      timeout: 15_000,
    })
    await expect(canvasElement.querySelector('.is-mosaic .panel')).toBeTruthy()
  },
})
export const MosaicDark = mosaic('dark', 9, true)
export const MosaicLight: Story = { ...mosaic('light', 9), tags: ['!test'] }
