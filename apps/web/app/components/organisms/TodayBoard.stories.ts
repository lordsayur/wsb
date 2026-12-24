import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import TodayBoard from './TodayBoard.vue'

// specs/web/spec.md — organism: the Today slide.
const meta: Meta<typeof TodayBoard> = {
  title: 'Organisms/TodayBoard',
  component: TodayBoard,
  args: {
    weekday: 'Khamis',
    dates: { masihi: '24 Disember 2026', hijri: '15 Rejab 1448' },
    lead: { prayer: 'zuhur', label: 'Sedang berlangsung', name: 'Zuhur', time: '12:21', note: '' },
    upNext: { prayer: 'asar', label: 'Seterusnya', name: 'Asar', time: '15:42', note: '2 jam 10 minit lagi' },
    elapsedShare: 0.4,
    rows: [
      { prayer: 'zuhur', label: 'Zuhur', time: '12:21', state: 'current' },
      { prayer: 'asar', label: 'Asar', time: '15:42', state: 'next' },
      { prayer: 'maghrib', label: 'Maghrib', time: '18:15', state: 'later' },
    ],
    listLabel: 'Waktu sembahyang hari ini',
    nextLabel: 'Seterusnya',
    source: { label: 'Sumber data', name: 'KHEU', url: 'https://www.mora.gov.bn' },
  },
}
export default meta

type Story = StoryObj<typeof TodayBoard>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The running entry leads the card, so the timeline leaves it out.
    await expect(canvas.getAllByText('Zuhur')).toHaveLength(1)
    const rows = canvas.getAllByRole('listitem')
    await expect(rows).toHaveLength(2)
    await expect(rows[0]).toHaveTextContent('Seterusnya')
  },
}

export const BeforeFirstEntry: Story = {
  args: {
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '04:51', note: '3 jam lagi' },
    upNext: null,
    elapsedShare: 0,
    rows: [
      { prayer: 'imsak', label: 'Imsak', time: '04:51', state: 'next' },
      { prayer: 'subuh', label: 'Subuh', time: '05:01', state: 'later' },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('Imsak')).toHaveLength(1)
  },
}

export const Soon: Story = {
  args: { soon: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.prayer-card')).toHaveClass('soon')
  },
}

export const Offline: Story = {
  args: { status: 'Anda sedang luar talian. Memaparkan data terakhir.' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toBeVisible()
  },
}

export const Loading: Story = {
  args: {
    status: 'Memuatkan…',
    busy: true,
    lead: { prayer: 'imsak', label: 'Seterusnya', name: 'Imsak', time: '', note: '' },
    upNext: null,
    rows: [{ prayer: 'zuhur', label: 'Zuhur', time: '', state: 'later' }],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('--:--')).toHaveLength(2)
  },
}
