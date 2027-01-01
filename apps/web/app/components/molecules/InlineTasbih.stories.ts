import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { ref } from 'vue'
import { stepRepeat } from '@wsb/core'
import InlineTasbih from './InlineTasbih.vue'

// specs/yasin-tahlil/spec.md — molecule: counts one repetition in place.
const meta: Meta<typeof InlineTasbih> = {
  title: 'Molecules/InlineTasbih',
  component: InlineTasbih,
  args: { count: 12, target: 33, onStep: fn(), onReset: fn() },
}
export default meta
type Story = StoryObj<typeof InlineTasbih>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /12 daripada 33/ }))
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    await expect(args.onStep).toHaveBeenLastCalledWith(1)
  },
}

/** Holding opens the menu, and the click that ends the hold counts nothing. */
export const Held: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const key = canvas.getByRole('button', { name: /12 daripada 33/ })
    await userEvent.pointer({ keys: '[MouseLeft>]', target: key })
    const minus = await canvas.findByRole('menuitem', { name: 'Tolak satu' })
    await userEvent.pointer({ keys: '[/MouseLeft]', target: key })
    await expect(args.onStep).not.toHaveBeenCalled()
    await expect(minus).toHaveFocus()
    await userEvent.click(minus)
    await expect(args.onStep).toHaveBeenLastCalledWith(-1)
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Set semula' }))
    await expect(args.onReset).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(canvas.queryByRole('menu')).toBeNull())
    await expect(key).toHaveFocus()
    // The next tap counts again.
    await userEvent.click(key)
    await expect(args.onStep).toHaveBeenLastCalledWith(1)
  },
}

/** Scrolling away from a press, and the keyboard. */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    canvas.getByRole('button').focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(await canvas.findByRole('menu')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(canvas.queryByRole('menu')).toBeNull())
    await userEvent.keyboard('{Enter}')
    await expect(args.onStep).toHaveBeenLastCalledWith(1)
  },
}

export const Untouched: Story = {
  args: { count: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.pointer({ keys: '[MouseRight]', target: canvas.getByRole('button') })
    await expect(await canvas.findByRole('menuitem', { name: 'Tolak satu' })).toBeDisabled()
  },
}

export const Complete: Story = {
  args: { count: 33 },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('Selesai')
    await userEvent.click(canvas.getByRole('button', { name: /33 daripada 33/ }))
    await expect(args.onStep).not.toHaveBeenCalled()
  },
}

/** Counts to its end and keeps its size on the way. */
export const Counting: Story = {
  render: () => ({
    components: { InlineTasbih },
    setup() {
      const count = ref(0)
      return { count, step: (by: number) => (count.value = stepRepeat(10, count.value, by)) }
    },
    template: '<InlineTasbih :count="count" :target="10" @step="step" @reset="count = 0" />',
  }),
  play: async ({ canvasElement }) => {
    const box = canvasElement.querySelector('.inline-tasbih')!
    const size = () => [box.getBoundingClientRect().width, box.getBoundingClientRect().height]
    const before = size()
    const key = within(canvasElement).getByRole('button')
    for (let tap = 0; tap < 12; tap += 1) {
      await userEvent.click(key)
      await expect(size()).toEqual(before)
    }
    await expect(key).toHaveAccessibleName(/10 daripada 10/)
  },
}
