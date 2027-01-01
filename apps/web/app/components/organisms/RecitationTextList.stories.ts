import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import RecitationTextList from './RecitationTextList.vue'

// specs/yasin-tahlil/spec.md (Editing) — organism: every text with its state.
const meta: Meta<typeof RecitationTextList> = {
  title: 'Organisms/RecitationTextList',
  component: RecitationTextList,
  args: {
    title: 'Doa pilihan',
    items: [
      { id: 'hajat', name: 'Doa Hajat', states: ['booklet'] },
      { id: 'selamat', name: 'Doa Selamat', states: ['edited', 'draft'] },
      { id: 'jamuan', name: 'Doa Lepas Jamuan', states: ['hidden'] },
      { id: 'doa-safar', name: 'Doa Safar', states: ['live'] },
      { id: 'panjang', name: 'Doa Peliharakan Sultan dan Negara Brunei Darussalam', states: ['draft'] },
    ],
    onOpen: fn(),
  },
}
export default meta
type Story = StoryObj<typeof RecitationTextList>

export const States: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    for (const name of [/Buku asal/, /Diubah.*Draf/, /Disembunyikan/, /Diterbitkan/]) {
      await expect(canvas.getByRole('button', { name })).toBeVisible()
    }
    await userEvent.click(canvas.getByRole('button', { name: /Doa Safar/ }))
    await expect(args.onOpen).toHaveBeenCalledWith('doa-safar')
  },
}
