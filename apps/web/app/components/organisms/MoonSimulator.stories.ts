import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fireEvent, userEvent, waitFor, within } from '@storybook/test'
import MoonSimulator from './MoonSimulator.vue'

// specs/moon-sighting/spec.md — organism: the western sky on a timeline.
const meta: Meta<typeof MoonSimulator> = {
  title: 'Organisms/MoonSimulator',
  component: MoonSimulator,
  args: { site: 'tanjungBatu', evening: '2027-01-08', timeFormat: '24h' },
}
export default meta
type Story = StoryObj<typeof MoonSimulator>

const fact = (root: HTMLElement, index: number) =>
  root.querySelectorAll('.facts .value')[index]!.textContent

export const DragTheTime: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // It opens at sunset of the sighting evening.
    await expect(canvas.getByRole('button', { name: /^Matahari terbenam/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByRole('radio', { name: /^8/ })).toBeChecked()
    await expect(fact(canvasElement, 0)).toMatch(/^4[.,]/)
    const slider = canvas.getByRole('slider', { name: 'Masa' }) as HTMLInputElement
    const moonY = () => canvasElement.querySelector('[data-moon]')?.getBoundingClientRect().top
    const before = moonY()!
    await fireEvent.input(slider, { target: { value: Number(slider.value) + 10 } })
    await waitFor(() => expect(moonY()).toBeGreaterThan(before))
    // To the end: both are down, and it says so instead of giving a height.
    await fireEvent.input(slider, { target: { value: slider.max } })
    await waitFor(() => expect(fact(canvasElement, 0)).toBe('Di bawah ufuk'))
  },
}

export const AnotherEvening: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: /^9/ }))
    await expect(fact(canvasElement, 0)).toMatch(/^1\d/)
    // The evening before, the moon had set first.
    await userEvent.click(canvas.getByRole('radio', { name: /^7/ }))
    await expect(fact(canvasElement, 0)).toBe('Di bawah ufuk')
    await userEvent.click(canvas.getByRole('button', { name: /^Bulan terbenam/ }))
    await expect(canvas.getByRole('button', { name: /^Bulan terbenam/ })).toHaveAttribute('aria-pressed', 'true')
  },
}

export const PlayAndPause: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slider = canvas.getByRole('slider') as HTMLInputElement
    const before = Number(slider.value)
    await userEvent.click(canvas.getByRole('button', { name: 'Mainkan petang ini' }))
    await waitFor(() => expect(Number(slider.value)).toBeGreaterThan(before), { timeout: 3000 })
    await userEvent.click(canvas.getByRole('button', { name: 'Jeda' }))
    await expect(canvas.getByRole('button', { name: 'Mainkan petang ini' })).toBeVisible()
  },
}

export const RightToLeft: Story = {
  decorators: [() => ({ template: '<div dir="rtl"><story /></div>' })],
}
