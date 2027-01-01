import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from '@storybook/test'
import GuideList from './GuideList.vue'
import { useHiddenApps } from '~/composables/useHiddenApps'
import { GUIDES } from '~/utils/guides'

// specs/web/spec.md — organism: the Help page's list of guides.
const meta: Meta<typeof GuideList> = {
  title: 'Organisms/GuideList',
  component: GuideList,
}
export default meta
type Story = StoryObj<typeof GuideList>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('link')).toHaveLength(Object.keys(GUIDES).length)
    await expect(canvas.getByRole('link', { name: /^Qadha puasa/ })).toHaveAttribute(
      'href',
      '/missed-fasts?guide=fasts',
    )
  },
}
/** The tasbih has two guides, and both go with it. */
export const MiniAppHidden: Story = {
  beforeEach: () => {
    useHiddenApps().value = ['tasbih']
    return () => {
      useHiddenApps().value = []
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('link')).toHaveLength(Object.keys(GUIDES).length - 2)
    await expect(canvas.queryByRole('link', { name: /Tasbih/ })).toBeNull()
  },
}
