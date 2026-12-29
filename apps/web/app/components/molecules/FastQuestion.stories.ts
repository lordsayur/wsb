import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FastQuestion from './FastQuestion.vue'

// specs/fasting/spec.md — molecule: one question, two answers.
const meta: Meta<typeof FastQuestion> = {
  title: 'Molecules/FastQuestion',
  component: FastQuestion,
  args: {
    question: 'Isnin, 4 Januari 2027',
    detail: 'Ganti untuk Ramadan 1447',
    options: [
      { id: 'yes', label: 'Ya', icon: 'lucide:check' },
      { id: 'no', label: 'Tidak', icon: 'lucide:x' },
    ],
    'onUpdate:modelValue': fn(),
  },
}
export default meta
type Story = StoryObj<typeof FastQuestion>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Tidak' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('no')
  },
}

export const LeadsTheScreen: Story = {
  args: { heading: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('heading')).toBeVisible()
  },
}
