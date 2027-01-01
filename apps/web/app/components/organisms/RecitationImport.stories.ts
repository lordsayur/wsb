import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import RecitationImport from './RecitationImport.vue'

// specs/recitations/spec.md (Sharing) — organism: paste what someone sent.
const meta: Meta<typeof RecitationImport> = {
  title: 'Organisms/RecitationImport',
  component: RecitationImport,
  args: { onOpen: fn() },
}
export default meta
type Story = StoryObj<typeof RecitationImport>
const MESSAGE = 'Wirid #1\nhttps://wsb.example/recitations/shared#q1YqU-_7\n\nSalin seluruh mesej ini.'

export const PasteTheMessage: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Buka' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('textbox'))
    await userEvent.paste(MESSAGE)
    await userEvent.click(canvas.getByRole('button', { name: 'Buka' }))
    await expect(args.onOpen).toHaveBeenCalledWith('q1YqU-_7')
  },
}
export const AnythingElse: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByRole('textbox'), 'Salam')
    await userEvent.click(canvas.getByRole('button', { name: 'Buka' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tiada bacaan')
    await expect(args.onOpen).not.toHaveBeenCalled()
  },
}
export const AFile: Story = {
  play: async ({ canvasElement, args }) => {
    const input = canvasElement.querySelector<HTMLInputElement>('input[type=file]')!
    await userEvent.upload(input, new File([MESSAGE], 'wirid.txt', { type: 'text/plain' }))
    await waitFor(() => expect(args.onOpen).toHaveBeenCalledWith('q1YqU-_7'))
  },
}
