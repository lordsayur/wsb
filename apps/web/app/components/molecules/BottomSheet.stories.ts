import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import BottomSheet from './BottomSheet.vue'

// specs/web/spec.md — molecule: the summary menu's sheet.
const meta: Meta<typeof BottomSheet> = {
  title: 'Molecules/BottomSheet',
  component: BottomSheet,
  args: { label: 'Menu', closeLabel: 'Tutup', onClose: fn() },
  render: (args) => ({
    components: { BottomSheet },
    setup: () => ({ args }),
    template: `
      <BottomSheet v-bind="args">
        <p>Latar</p>
        <template #base><button type="button">Daerah</button></template>
      </BottomSheet>`,
  }),
}
export default meta

type Story = StoryObj<typeof BottomSheet>

/** One finger from the top of `target`, straight down by `distance`. */
function swipeDown(target: Element, distance: number) {
  const fire = (type: string, clientY: number) => {
    const touch = new Touch({ identifier: 1, target, clientX: 100, clientY })
    target.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        cancelable: true,
        touches: type === 'touchend' ? [] : [touch],
        changedTouches: [touch],
      }),
    )
  }
  fire('touchstart', 100)
  fire('touchmove', 100 + distance)
  fire('touchend', 100 + distance)
}

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('dialog', { name: 'Menu' })).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: 'Tutup' }))
    await expect(args.onClose).toHaveBeenCalledTimes(1)
  },
}

export const SwipeDownCloses: Story = {
  play: async ({ canvasElement, args }) => {
    swipeDown(within(canvasElement).getByText('Latar'), 120)
    await expect(args.onClose).toHaveBeenCalledTimes(1)
  },
}

/** A short, slow drag springs back. */
export const ShortDragStays: Story = {
  play: async ({ canvasElement, args }) => {
    const target = within(canvasElement).getByText('Latar')
    const touch = (clientY: number) =>
      new Touch({ identifier: 1, target, clientX: 100, clientY })
    const fire = (type: string, clientY: number) =>
      target.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches: type === 'touchend' ? [] : [touch(clientY)],
          changedTouches: [touch(clientY)],
        }),
      )
    fire('touchstart', 100)
    fire('touchmove', 140)
    await new Promise((resolve) => setTimeout(resolve, 150))
    fire('touchend', 140)
    await expect(args.onClose).not.toHaveBeenCalled()
  },
}
