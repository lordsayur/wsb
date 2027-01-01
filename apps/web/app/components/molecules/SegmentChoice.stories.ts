import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import SegmentChoice from './SegmentChoice.vue'

// specs/recitations/spec.md — molecule: one of a few, side by side.
const meta: Meta = {
  title: 'Molecules/SegmentChoice',
  component: SegmentChoice as never,
  args: {
    label: 'Ulang',
    modelValue: 'once',
    options: [
      { value: 'once', label: 'Sekali' },
      { value: 'block', label: 'Seluruh blok' },
      { value: 'words', label: 'Kata tertentu' },
    ],
    'onUpdate:modelValue': fn(),
  },
}
export default meta

export const Default: StoryObj = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('radio', { name: 'Sekali' })).toBeChecked()
    await userEvent.click(canvas.getByRole('radio', { name: 'Seluruh blok' }))
    await expect((args as Record<string, unknown>)['onUpdate:modelValue']).toHaveBeenCalledWith('block')
  },
}
