import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import FastingCalendar from './FastingCalendar.vue'
import type { FastingCell, FastingMark } from '~/utils/fasting'

// specs/fasting/spec.md — molecule: days in weeks, each with its mark.
const marks: Record<number, FastingMark> = {
  4: 'done', 5: 'due', 6: 'planned', 7: 'blocked', 8: 'fasted', 9: 'missed',
}
const cells: FastingCell[] = Array.from({ length: 31 }, (_, index) => {
  const day = index + 1
  return {
    date: `2027-01-${String(day).padStart(2, '0')}`,
    text: String(day),
    label: `${day} Januari, ${marks[day] ?? 'kosong'}`,
    mark: marks[day] ?? null,
    disabled: day > 28,
  }
})

const meta: Meta<typeof FastingCalendar> = {
  title: 'Molecules/FastingCalendar',
  component: FastingCalendar,
  args: { label: 'Januari 2027', cells, today: '2027-01-05', onPick: fn() },
}
export default meta
type Story = StoryObj<typeof FastingCalendar>

export const EveryMark: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    // 1 January 2027 is a Friday, the fifth column.
    await expect(canvas.getByRole('button', { name: /^1 Januari/ })).toHaveStyle({
      gridColumnStart: '5',
    })
    await expect(canvas.getByRole('button', { name: /^5 Januari/ })).toHaveAttribute(
      'aria-current', 'date',
    )
    await userEvent.click(canvas.getByRole('button', { name: /^6 Januari/ }))
    await expect(args.onPick).toHaveBeenCalledWith('2027-01-06')
    await expect(canvas.getByRole('button', { name: /^30 Januari/ })).toBeDisabled()
  },
}
