import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MoonSightingPanel, { type MoonItem } from './MoonSightingPanel.vue'

// specs/web/spec.md — organism: moon sighting answers, every state.
const ramadan: MoonItem = {
  key: '1448-9',
  name: 'Ramadan 1448',
  evening: 'Ahad, 7 Februari 2027',
  published: 'Isnin, 8 Februari 2027',
  seen: null,
  open: true,
  answers: [
    { seen: true, starts: 'Isnin, 8 Februari 2027' },
    { seen: false, starts: 'Selasa, 9 Februari 2027' },
  ],
}

const meta: Meta<typeof MoonSightingPanel> = {
  title: 'Organisms/MoonSightingPanel',
  component: MoonSightingPanel,
  args: { items: [ramadan], busy: false, onAnswer: fn() },
}
export default meta

type Story = StoryObj<typeof MoonSightingPanel>

export const Open: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: 'Padam jawapan' })).toBeNull()
    await userEvent.click(
      canvas.getByRole('button', { name: /Tidak kelihatan.*Selasa, 9 Februari/ }),
    )
    await expect(args.onAnswer).toHaveBeenCalledWith('1448-9', false)
  },
}

export const Answered: Story = {
  args: { items: [{ ...ramadan, seen: false }] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const chosen = canvas.getByRole('button', { name: /Tidak kelihatan/ })
    await expect(chosen).toHaveAttribute('aria-pressed', 'true')
    // The same answer again is not a change.
    await userEvent.click(chosen)
    await expect(args.onAnswer).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Padam jawapan' }))
    await expect(args.onAnswer).toHaveBeenCalledWith('1448-9', null)
  },
}

export const NotYetOpen: Story = {
  args: { items: [{ ...ramadan, open: false }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const button of canvas.getAllByRole('button')) {
      await expect(button).toBeDisabled()
    }
    await expect(canvas.getByText(/mulai Ahad, 7 Februari 2027/)).toBeVisible()
  },
}

export const Busy: Story = {
  args: { busy: true, items: [{ ...ramadan, seen: true }] },
  play: async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole('button')) {
      await expect(button).toBeDisabled()
    }
  },
}

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/Tiada bulan yang menunggu/),
    ).toBeVisible()
  },
}
