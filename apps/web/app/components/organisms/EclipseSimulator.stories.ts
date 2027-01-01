import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fireEvent, userEvent, waitFor, within } from '@storybook/test'
import { eclipsesOf, type EclipseBody } from '@wsb/core/eclipse'
import EclipseSimulator from './EclipseSimulator.vue'

// specs/eclipses/spec.md — organism: one eclipse on a timeline. Flat here; the 3D scene has
// stories of its own.
const on = (body: EclipseBody, date: string) =>
  eclipsesOf(body).find(({ greatest }) => greatest.toISOString().startsWith(date))!
const meta: Meta<typeof EclipseSimulator> = {
  title: 'Organisms/EclipseSimulator',
  component: EclipseSimulator,
  args: { eclipse: on('moon', '2028-12-31'), timeFormat: '24h', flat: true },
}
export default meta
type Story = StoryObj<typeof EclipseSimulator>

const covered = (root: HTMLElement) => root.querySelector('.facts .value')!.textContent
const says = (root: HTMLElement) => root.querySelector('.says')!.textContent

export const MoveThroughIt: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /^Kemuncak/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(covered(canvasElement)).toBe('100%')
    // The clock and the stage it stands on say the same.
    await expect(canvasElement.querySelector('.jumps [aria-pressed=true] .when')!.textContent).toBe(
      canvasElement.querySelector('.clock')!.textContent,
    )
    const slider = canvas.getByRole('slider', { name: 'Masa' }) as HTMLInputElement
    await fireEvent.input(slider, { target: { value: 0 } })
    await waitFor(() => expect(says(canvasElement)).toMatch(/belum sampai/))
    await expect(covered(canvasElement)).toBe('0%')
    await userEvent.click(canvas.getByRole('button', { name: /^Gelap sepenuhnya/ }))
    await expect(says(canvasElement)).toMatch(/kelihatan merah/)
    await fireEvent.input(slider, { target: { value: slider.max } })
    await waitFor(() => expect(says(canvasElement)).toMatch(/sudah meninggalkan/))
  },
}

export const OfTheSun: Story = {
  args: { eclipse: on('sun', '2028-07-22') },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Kemuncak di Brunei/ }))
    await expect(covered(canvasElement)).toBe('47%')
  },
}

export const NotSeenFromBrunei: Story = {
  args: { eclipse: on('sun', '2027-02-06') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: /di Brunei/ })).toBeNull()
    await expect(canvas.getAllByText('Di bawah ufuk').length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole('button', { name: /^Tompok gelap tiba/ }))
    await expect(says(canvasElement)).toMatch(/cincin/)
  },
}

export const WhyNotEveryMonth: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Kenapa bukan setiap bulan?' }))
    await expect(says(canvasElement)).toMatch(/Tiada gerhana/)
    await fireEvent.input(canvas.getByRole('slider', { name: 'Bulan' }), { target: { value: 6 } })
    await waitFor(() => expect(says(canvasElement)).toMatch(/ Gerhana\.$/))
    await userEvent.click(canvas.getByRole('radio', { name: 'Gerhana ini' }))
    await expect(canvas.getByRole('slider', { name: 'Masa' })).toBeVisible()
  },
}

export const PlayAndPause: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slider = canvas.getByRole('slider') as HTMLInputElement
    const before = Number(slider.value)
    await userEvent.click(canvas.getByRole('button', { name: 'Mainkan gerhana' }))
    await waitFor(() => expect(Number(slider.value)).toBeGreaterThan(before), { timeout: 3000 })
    await userEvent.click(canvas.getByRole('button', { name: 'Jeda' }))
    await expect(canvas.getByRole('button', { name: 'Mainkan gerhana' })).toBeVisible()
  },
}

export const RightToLeft: Story = {
  decorators: [() => ({ template: '<div dir="rtl"><story /></div>' })],
}
