import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import { bundledAyah } from '@wsb/data/recitation'
import RepeatPicker from './RepeatPicker.vue'

// specs/recitations/spec.md — molecule: the words that are repeated, chosen with two taps.
const words = [1, 2, 3, 4].flatMap((ayah) =>
  bundledAyah(112, ayah)!.split(' ').map((text, i, all) => ({ text, ...(i === all.length - 1 ? { ayah } : {}) })),
)
const meta: Meta<typeof RepeatPicker> = {
  title: 'Molecules/RepeatPicker',
  component: RepeatPicker,
  args: { words, repeats: [], 'onUpdate:repeats': fn() },
}
export default meta
type Story = StoryObj<typeof RepeatPicker>
const word = (root: HTMLElement, n: number) => root.querySelector<HTMLElement>(`[data-word="${n}"]`)!

export const TwoTaps: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(word(canvasElement, 6))
    await expect(args['onUpdate:repeats']).not.toHaveBeenCalled()
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('kata terakhir')
    // From the last to the first is as good.
    await userEvent.click(word(canvasElement, 5))
    await expect(args['onUpdate:repeats']).toHaveBeenCalledWith([{ from: 5, to: 6, repeat: 3 }])
  },
}
export const WholeVerse: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Ulang ayat 2' }))
    await expect(args['onUpdate:repeats']).toHaveBeenCalledWith([{ from: 5, to: 6, repeat: 3 }])
  },
}
export const Chosen: Story = {
  args: { repeats: [{ from: 1, to: 4, repeat: 3 }, { from: 7, to: 8, repeat: 11 }] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvasElement.querySelectorAll('.repeated')).toHaveLength(6)
    const times = canvas.getAllByRole('spinbutton')[1]!
    await userEvent.clear(times)
    await userEvent.type(times, '7')
    await userEvent.tab()
    await expect(args['onUpdate:repeats']).toHaveBeenLastCalledWith([args.repeats![0], { from: 7, to: 8, repeat: 7 }])
    await userEvent.click(canvas.getAllByRole('button', { name: 'Berhenti mengulang' })[0]!)
    await expect(args['onUpdate:repeats']).toHaveBeenLastCalledWith([args.repeats![1]])
  },
}
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    word(canvasElement, 1).focus()
    // Right to left, so the next word is on the left.
    await userEvent.keyboard('{ArrowLeft}{Enter}{ArrowLeft}{Enter}')
    await expect(args['onUpdate:repeats']).toHaveBeenCalledWith([{ from: 2, to: 3, repeat: 3 }])
  },
}
