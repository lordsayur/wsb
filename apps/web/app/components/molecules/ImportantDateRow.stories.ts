import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import ImportantDateRow from './ImportantDateRow.vue'

// specs/web/spec.md — molecule: one important date.
const meta: Meta<typeof ImportantDateRow> = {
  title: 'Molecules/ImportantDateRow',
  component: ImportantDateRow,
  render: (args) => ({
    components: { ImportantDateRow },
    setup: () => ({ args }),
    template: '<ul style="padding: 0"><ImportantDateRow v-bind="args" /></ul>',
  }),
  args: {
    item: {
      key: 'nisfuSyaaban-2027-01-24',
      date: '2027-01-24',
      day: '24',
      weekday: 'Ahd',
      name: 'Nisfu Syaaban',
      range: '',
      hijri: '15 Syaaban 1448 H',
      about: '',
      daysOff: '',
      tags: [],
    },
  },
}
export default meta

type Story = StoryObj<typeof ImportantDateRow>

export const Plain: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { name: 'Nisfu Syaaban' })).toBeVisible()
    await expect(canvas.getByText('15 Syaaban 1448 H')).toBeVisible()
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1)
  },
}

export const EveryDetail: Story = {
  args: {
    item: {
      key: 'aidilfitri-2027-03-10',
      date: '2027-03-10',
      day: '10',
      weekday: 'Rab',
      name: 'Hari Raya Aidilfitri',
      range: '10 Mac – 12 Mac',
      hijri: '1 Syawal 1448 H',
      about: 'Satu baris penerangan.',
      daysOff: 'Cuti pada Rab 10 Mac, Kha 11 Mac, Sab 13 Mac',
      tags: [
        { id: 'holiday', label: 'Cuti umum' },
        { id: 'forbidden', label: 'Haram berpuasa' },
        { id: 'tentative', label: 'Tertakluk kepada penglihatan anak bulan' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('10 Mac – 12 Mac')).toBeVisible()
    await expect(canvas.getByText(/Sab 13 Mac/)).toBeVisible()
    await expect(canvas.getByText(/Tertakluk/)).toBeVisible()
  },
}
