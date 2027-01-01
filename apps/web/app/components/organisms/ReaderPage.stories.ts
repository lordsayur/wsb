import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import ReaderPage from './ReaderPage.vue'

// specs/yasin-tahlil/spec.md — organism: a long text's page, and its reset for every count.
const meta: Meta<typeof ReaderPage> = {
  title: 'Organisms/ReaderPage',
  component: ReaderPage,
  args: {
    title: 'Yasin dan tahlil',
    look: { size: 1, paper: 'home', own: '#e8dcc8', home: '#35463d' },
    counted: false,
    onClear: fn(),
  },
  render: (args) => ({
    components: { ReaderPage },
    setup: () => ({ args }),
    template: '<ReaderPage v-bind="args"><template #actions><button type="button">Panduan</button></template><p>Teks</p></ReaderPage>',
  }),
}
export default meta
type Story = StoryObj<typeof ReaderPage>

export const NothingCounted: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: 'Set semula semua kiraan' })).toBeNull()
    await expect(canvas.getByRole('button', { name: 'Panduan' })).toBeVisible()
  },
}
export const Counted: Story = {
  args: { counted: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const ask = window.confirm
    try {
      window.confirm = () => false
      await userEvent.click(canvas.getByRole('button', { name: 'Set semula semua kiraan' }))
      await expect(args.onClear).not.toHaveBeenCalled()
      window.confirm = () => true
      await userEvent.click(canvas.getByRole('button', { name: 'Set semula semua kiraan' }))
      await expect(args.onClear).toHaveBeenCalledOnce()
    } finally {
      window.confirm = ask
    }
  },
}
