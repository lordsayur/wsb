import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import ShareButton from './ShareButton.vue'

// specs/web/spec.md — molecule: tap opens the image/formatted/raw choice.
const meta: Meta<typeof ShareButton> = {
  title: 'Molecules/ShareButton',
  component: ShareButton,
  args: {
    label: 'Kongsi waktu sembahyang',
    imageLabel: 'Gambar',
    formattedLabel: 'Teks berformat',
    rawLabel: 'Teks mentah',
    'onShare': fn(),
    'onOpen': fn(),
  },
}
export default meta

type Story = StoryObj<typeof ShareButton>

const trigger = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('button', { name: 'Kongsi waktu sembahyang' })

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(trigger(canvasElement))
    await expect(args.onOpen).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Gambar' }))
    await expect(args.onShare).toHaveBeenCalledWith('image')
  },
}

export const RawText: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(trigger(canvasElement))
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Teks mentah' }))
    await expect(args.onShare).toHaveBeenCalledWith('raw')
  },
}

export const TapOutsideCloses: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(trigger(canvasElement))
    await userEvent.click(document.body)
    await waitFor(() => expect(canvas.queryByRole('menu')).toBeNull())
  },
}

export const Copied: Story = {
  args: { status: 'Disalin ke papan klip' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Disalin ke papan klip'),
    ).toBeVisible()
  },
}

export const Failed: Story = {
  args: { status: 'Gambar tidak dapat dibuat' },
}

export const KeyboardOpensMenu: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = trigger(canvasElement)
    button.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: 'Gambar' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(
      canvas.getByRole('menuitem', { name: 'Teks berformat' }),
    ).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(button).toHaveFocus()
    await waitFor(() => expect(canvas.queryByRole('menu')).toBeNull())
  },
}
