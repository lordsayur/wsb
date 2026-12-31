import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fireEvent, fn, userEvent, within } from '@storybook/test'
import ActivityForm from './ActivityForm.vue'
import { expectDatesFit, onNarrowPhone } from '~/utils/narrowPhone'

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
    }, undefined)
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
      photo: '',
      avatar: '',
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Simpan' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Waktu tamat')
    await expect(args.onSave).not.toHaveBeenCalled()
  },
}
/** Nothing changed, nothing to lose; otherwise it asks. */
export const Cancel: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const real = window.confirm
    const asked = (window.confirm = fn(() => false))
    try {
      await userEvent.click(canvas.getByRole('button', { name: 'Batal' }))
      await expect(args.onCancel).toHaveBeenCalledOnce()
      await expect(asked).not.toHaveBeenCalled()
      await userEvent.type(canvas.getByLabelText('Tajuk'), 'Kelas')
      await userEvent.click(canvas.getByRole('button', { name: 'Batal' }))
      await expect(asked).toHaveBeenCalledOnce()
      await expect(args.onCancel).toHaveBeenCalledOnce()
    } finally {
      window.confirm = real
    }
  },
}
export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Tambah aktiviti' })).toBeDisabled()
  },
}

const poster = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="90" height="160"><rect width="90" height="160" fill="#486"/></svg>'], 'poster.svg', { type: 'image/svg+xml' })
const kept = {
  id: 'a',
  mosqueId: 'm',
  title: 'Kelas',
  details: '',
  date: '2026-12-30',
  weekly: false,
  until: null,
  start: 1170,
  afterPrayer: null,
  end: null,
  cancelled: [],
  photo: '/tui-screenshot.png',
  avatar: '/favicon.svg',
}
export const NewImage: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('Tajuk'), 'Ceramah')
    await fireEvent.input(canvas.getByLabelText('Waktu mula'), { target: { value: '19:30' } })
    await userEvent.upload(canvas.getByLabelText('Tambah gambar'), poster, { applyAccept: false })
    await expect(canvasElement.querySelector('.preview')).toHaveAttribute('src', expect.stringMatching(/^blob:/))
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah aktiviti' }))
    await expect(args.onSave).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Ceramah' }), poster)
    await userEvent.click(canvas.getByRole('button', { name: 'Buang gambar' }))
    await expect(canvasElement.querySelector('.preview')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah aktiviti' }))
    await expect(args.onSave).toHaveBeenLastCalledWith(expect.anything(), undefined)
  },
}
export const StoredImage: Story = {
  args: { activity: kept },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const save = canvas.getByRole('button', { name: 'Simpan' })
    await expect(canvasElement.querySelector('.preview')).toHaveAttribute('src', '/tui-screenshot.png')
    await userEvent.click(save)
    await expect(args.onSave).toHaveBeenLastCalledWith(expect.anything(), undefined)
    await userEvent.click(canvas.getByRole('button', { name: 'Buang gambar' }))
    await userEvent.click(save)
    await expect(args.onSave).toHaveBeenLastCalledWith(expect.anything(), '')
  },
}
export const NarrowPhone: Story = {
  decorators: [onNarrowPhone],
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByLabelText('Setiap minggu'))
    await expectDatesFit(canvasElement)
  },
}
