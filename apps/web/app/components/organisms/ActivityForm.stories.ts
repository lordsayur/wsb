import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ActivityForm from './ActivityForm.vue'

// specs/mosques/spec.md — organism: add or change one activity.
const meta: Meta<typeof ActivityForm> = {
  title: 'Organisms/ActivityForm',
  component: ActivityForm,
  args: { activity: null, today: '2026-12-30', busy: false, onSave: fn(), onCancel: fn() },
}
export default meta
type Story = StoryObj<typeof ActivityForm>

export const Weekly: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('Tajuk'), 'Kelas tafsir')
    await userEvent.click(canvas.getByLabelText('Setiap minggu'))
    await expect(canvas.getByLabelText('Tarikh akhir (pilihan)')).toBeVisible()
    await userEvent.selectOptions(canvas.getByLabelText('Bermula'), 'maghrib')
    await expect(canvas.queryByLabelText('Waktu mula')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah aktiviti' }))
    await expect(args.onSave).toHaveBeenCalledWith({
      title: 'Kelas tafsir',
      details: '',
      activity_date: '2026-12-30',
      weekly: true,
      until: null,
      start_time: null,
      after_prayer: 'maghrib',
      end_time: null,
    })
  },
}
export const EndBeforeStart: Story = {
  args: {
    activity: {
      id: 'a',
      mosqueId: 'm',
      title: 'Kelas',
      details: '',
      date: '2026-12-30',
      weekly: false,
      until: null,
      start: 1170,
      afterPrayer: null,
      end: 1100,
      cancelled: [],
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Waktu tamat')
    await expect(args.onSave).not.toHaveBeenCalled()
  },
}
export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Tambah aktiviti' })).toBeDisabled()
  },
}
