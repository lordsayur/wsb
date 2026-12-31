import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import SuggestionNote from './SuggestionNote.vue'

// specs/mosques/spec.md — atom: a reader's words, with only `https` made a link.
const meta: Meta<typeof SuggestionNote> = {
  title: 'Atoms/SuggestionNote',
  component: SuggestionNote,
  args: { note: 'Sebelah sekolah. https://maps.app.goo.gl/abc terima kasih' },
}
export default meta
type Story = StoryObj<typeof SuggestionNote>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('link')).toHaveAttribute(
      'href',
      'https://maps.app.goo.gl/abc',
    )
  },
}
export const NothingToOpen: Story = {
  args: { note: 'javascript:alert(1) http://example.com <a href="https:x">x</a>' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('link')).toBeNull()
  },
}
