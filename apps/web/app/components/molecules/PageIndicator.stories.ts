import { onMounted, ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import PageIndicator from './PageIndicator.vue'

// specs/web/spec.md — molecule: dots mark the current home slide.
const pages = [
  { id: 'summary', label: 'Ringkasan' },
  { id: 'today', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
]

const meta: Meta<typeof PageIndicator> = {
  title: 'Molecules/PageIndicator',
  component: PageIndicator,
  args: {
    pages,
    modelValue: 'today',
    label: 'Halaman utama',
    'onUpdate:modelValue': fn(),
  },
}
export default meta

type Story = StoryObj<typeof PageIndicator>

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('button')).toHaveLength(3)
    await expect(canvas.getByRole('button', { name: 'Harian' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Mingguan' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('week')
  },
}

export const FirstSlide: Story = {
  args: { modelValue: 'summary' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Ringkasan' }),
    ).toHaveAttribute('aria-current', 'page')
  },
}

// Halfway through a drag the pill is shared between two dots.
export const MidDrag: Story = {
  render: (args) => ({
    components: { PageIndicator },
    setup() {
      const dots = ref<InstanceType<typeof PageIndicator> | null>(null)
      onMounted(() => dots.value?.paint([0, 0.5, 0.5]))
      return { args, dots }
    },
    template: '<PageIndicator ref="dots" v-bind="args" />',
  }),
  play: async ({ canvasElement }) => {
    const dots = within(canvasElement).getAllByRole('button')
    const width = (dot: Element) => parseFloat(getComputedStyle(dot, '::before').width)
    await expect(width(dots[1]!)).toBeCloseTo(width(dots[2]!), 1)
    await expect(width(dots[1]!)).toBeGreaterThan(width(dots[0]!))
  },
}

export const TouchTargetAndFocus: Story = {
  play: async ({ canvasElement }) => {
    const dots = within(canvasElement).getAllByRole('button')
    for (const dot of dots) {
      const { width, height } = dot.getBoundingClientRect()
      await expect(width).toBeGreaterThanOrEqual(44)
      await expect(height).toBeGreaterThanOrEqual(44)
    }
    await userEvent.tab()
    await expect(dots[0]).toHaveFocus()
    const ring = getComputedStyle(dots[0]!)
    await expect(ring.outlineStyle).toBe('solid')
    await expect(ring.outlineColor).not.toBe('rgba(0, 0, 0, 0)')
  },
}
