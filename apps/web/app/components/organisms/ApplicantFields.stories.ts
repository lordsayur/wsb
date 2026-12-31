import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import ApplicantFields from './ApplicantFields.vue'

// specs/mosques/spec.md — organism: who asks to manage a mosque. What it checks is tried in
// EditorRequestForm and MosqueSuggestForm.
const meta: Meta<typeof ApplicantFields> = {
  title: 'Organisms/ApplicantFields',
  component: ApplicantFields,
  args: { busy: false },
}
export default meta
type Story = StoryObj<typeof ApplicantFields>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/surat lantikan/)).toBeVisible()
    await expect(canvas.getByText(/bukti pemilikan/)).toBeVisible()
  },
}
export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText('Tambah dokumen')).toBeDisabled()
  },
}
