import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import Banner from './Banner.vue'

// specs/web/spec.md — molecule: fixed bottom banner; action/dismiss and raised.
const meta: Meta<typeof Banner> = {
  title: 'Molecules/Banner',
  component: Banner,
  args: {
    onAction: fn(),
    onDismiss: fn(),
    message: 'Versi baharu tersedia. Muat semula untuk mengemas kini.',
    actionLabel: 'Muat semula',
    dismissLabel: 'Kemudian',
  },
}
export default meta

type Story = StoryObj<typeof Banner>

export const Default: Story = {
  args: { show: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/Versi baharu/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Muat semula' }))
    await expect(args.onAction).toHaveBeenCalledTimes(1)
  },
}

export const Dismiss: Story = {
  args: { show: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Kemudian' }),
    )
    await expect(args.onDismiss).toHaveBeenCalledTimes(1)
  },
}

export const Raised: Story = {
  args: { show: true, raised: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('aside')).toHaveClass('is-raised')
  },
}

export const LongMessage: Story = {
  args: {
    show: true,
    message:
      'Pasang Waktu Sembahyang pada skrin utama anda supaya waktu solat sentiasa tersedia walaupun tanpa sambungan internet atau ketika pelayar ditutup.',
  },
  play: async ({ canvasElement }) => {
    const banner = canvasElement.querySelector('aside') as HTMLElement
    await expect(banner.scrollWidth).toBeLessThanOrEqual(banner.clientWidth)
    await expect(
      within(canvasElement).getByRole('button', { name: 'Kemudian' }),
    ).toBeVisible()
  },
}

export const Hidden: Story = {
  args: { show: false },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('aside')).toBeNull()
  },
}

/** The district prompt, the longest text a banner has. */
export const LongText: Story = {
  args: {
    show: true,
    message:
      'Anda nampaknya berada di Brunei dan Muara. Tunjukkan waktu sembahyang untuk Brunei dan Muara?',
    actionLabel: 'Tukar',
    dismissLabel: 'Bukan sekarang',
  },
  play: async ({ canvasElement }) => {
    const banner = canvasElement.querySelector('aside')!
    await expect(banner.scrollWidth).toBeLessThanOrEqual(banner.clientWidth)
    await expect(within(canvasElement).getByRole('button', { name: 'Tukar' })).toBeVisible()
  },
}
