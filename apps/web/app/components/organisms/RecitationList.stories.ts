import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import RecitationList from './RecitationList.vue'

// specs/recitations/spec.md — organism: recitations to open.
const meta: Meta<typeof RecitationList> = {
  title: 'Organisms/RecitationList',
  component: RecitationList,
  args: {
    title: 'Bacaan anda',
    empty: 'Belum ada bacaan.',
    items: [
      { to: '/recitations/read?id=a', name: 'Wirid pagi' },
      { to: '/recitations/read?id=b', name: 'دعاء سفر' },
      { to: '/recitations/read?id=c', name: 'Bacaan selepas solat Maghrib bersama keluarga di rumah nenek setiap malam Jumaat' },
    ],
  },
}
export default meta
type Story = StoryObj<typeof RecitationList>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('listitem')).toHaveLength(3)
  },
}
export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Belum ada bacaan.')).toBeVisible()
  },
}
