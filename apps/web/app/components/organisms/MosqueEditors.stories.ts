import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import MosqueEditors from './MosqueEditors.vue'

// specs/mosques/spec.md — organism: who looks after a mosque.
const meta: Meta<typeof MosqueEditors> = {
  title: 'Organisms/MosqueEditors',
  component: MosqueEditors,
  args: { editors: [{ email: 'imam@example.com', imam: true }, { email: 'ali@example.com', imam: false }], admin: true, name: 'Masjid Beribi', link: 'https://example.org/admin/mosques?mosque=1', busy: false, onAdd: fn(), onRemove: fn(), onImam: fn() },
}
export default meta
type Story = StoryObj<typeof MosqueEditors>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('E-mel akaun Google'), 'bilal@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah penyunting' }))
    await expect(args.onAdd).toHaveBeenCalledWith('bilal@example.com')
    const mail = canvas.getByRole('link', { name: 'E-mel pautan: imam@example.com' })
    await expect(mail).toHaveAttribute('href', expect.stringMatching(/^mailto:imam@example\.com\?subject=.*Masjid%20Beribi.*mosque%3D1/))
    await userEvent.click(canvas.getByRole('button', { name: 'Buang imam@example.com' }))
    await expect(args.onRemove).toHaveBeenCalledWith('imam@example.com')
    await expect(canvas.getAllByText('Penyunting utama')).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Jadikan penyunting utama: ali@example.com' }))
    await expect(args.onImam).toHaveBeenCalledWith('ali@example.com', true)
    await userEvent.click(canvas.getByRole('button', { name: 'Jadikan penyunting: imam@example.com' }))
    await expect(args.onImam).toHaveBeenLastCalledWith('imam@example.com', false)
  },
}
export const AsMainEditor: Story = {
  args: { admin: false },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: /Jadikan/ })).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Buang imam@example.com' })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Buang ali@example.com' }))
    await expect(args.onRemove).toHaveBeenCalledWith('ali@example.com')
    await expect(canvas.getByLabelText('E-mel akaun Google')).toBeVisible()
  },
}
export const MainEditorFull: Story = {
  args: {
    admin: false,
    editors: Array.from({ length: 11 }, (_, i) => ({ email: `penyunting${i}@example.com`, imam: i === 0 })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(/paling banyak 10/)).toBeVisible()
    await expect(canvas.queryByLabelText('E-mel akaun Google')).toBeNull()
  },
}
export const Empty: Story = { args: { editors: [] } }
export const Busy: Story = { args: { busy: true } }
