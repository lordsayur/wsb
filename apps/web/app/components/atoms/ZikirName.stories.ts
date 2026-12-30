import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import ZikirName from './ZikirName.vue'

// specs/tasbih/spec.md — atom: a name in its own direction and face.
const meta: Meta<typeof ZikirName> = { title: 'Atoms/ZikirName', component: ZikirName }
export default meta
type Story = StoryObj<typeof ZikirName>

export const Arabic: Story = {
  args: { name: 'سُبْحَانَ اللهِ' },
  play: async ({ canvasElement, args }) => {
    await expect(getComputedStyle(within(canvasElement).getByText(args.name!)).fontFamily).toContain('Naskh')
  },
}
export const Latin: Story = { args: { name: 'Selawat' } }
