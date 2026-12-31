import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ActivityEditor from './ActivityEditor.vue'

// specs/mosques/spec.md — organism: a mosque's activities, for its editor.
const meta: Meta<typeof ActivityEditor> = {
  title: 'Organisms/ActivityEditor',
  component: ActivityEditor,
  args: {
    today: '2026-12-30',
    busy: false,
    items: [
      {
        activity: {
          id: 'a',
          mosqueId: 'm',
          title: 'Kelas tafsir',
          details: '',
          date: '2026-12-30',
          weekly: true,
          until: null,
          start: 1170,
          afterPrayer: null,
          end: null,
          cancelled: ['2027-01-06'],
          photo: '/tui-screenshot.png',
          avatar: '/favicon.svg',
        },
        when: 'Setiap minggu mulai Rabu, 30 Disember 2026 · 19:30',
        days: [
          { date: '2026-12-30', label: '30 Dis', off: false },
          { date: '2027-01-06', label: '6 Jan', off: true },
        ],
      },
    ],
    onSave: fn(),
    onRemove: fn(),
    onCallOff: fn(),
  },
}
export default meta
type Story = StoryObj<typeof ActivityEditor>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: '6 Jan' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: '30 Dis' }))
    await expect(args.onCallOff).toHaveBeenCalledWith('a', '2026-12-30', true)
    await userEvent.click(canvas.getByRole('button', { name: 'Ubah' }))
    await expect(canvas.getByLabelText('Tajuk')).toHaveValue('Kelas tafsir')
    await expect(canvas.getByRole('heading', { name: 'Ubah aktiviti' })).toHaveFocus()
    await expect(canvas.queryByRole('button', { name: 'Padam' })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Batal' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Padam' }))
    await expect(args.onRemove).toHaveBeenCalledWith('a')
  },
}
export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Tiada aktiviti akan datang.')).toBeVisible()
  },
}
export const Busy: Story = { args: { busy: true } }
