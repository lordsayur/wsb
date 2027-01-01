import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import GuideButton from './GuideButton.vue'
import { GUIDES, NEWS } from '~/utils/guides'
import { runGuide } from '~/utils/guideTour'

// specs/web/spec.md — atom: the guide's button, and the guide it starts.
const meta: Meta<typeof GuideButton> = {
  title: 'Atoms/GuideButton',
  component: GuideButton,
}
export default meta
type Story = StoryObj<typeof GuideButton>

const onEnd = fn()
const open = fn()

/** A page with two tabs, as `/missed-fasts` has; it has no graph to point at. */
const Demo = {
  components: { GuideButton },
  props: { news: Boolean },
  setup(props: { news?: boolean }) {
    const { t } = useI18n()
    const view = ref('plan')
    let close: (() => void) | undefined
    function start() {
      close = runGuide({
        steps: props.news ? NEWS : GUIDES.fasts,
        fresh: props.news,
        open,
        text: (step) => t(step.to ? `guide.news.${step.id}` : `guide.steps.fasts.${step.id}`),
        labels: {
          next: t('guide.next'), back: t('guide.back'), done: t('guide.done'), skip: t('guide.skip'),
          fresh: t('guide.new'), open: t('guide.open'),
        },
        view: () => view.value,
        show: async (next) => {
          view.value = next
          await Promise.resolve()
          await new Promise((done) => setTimeout(done))
        },
        onEnd,
      })
    }
    onBeforeUnmount(() => close?.())
    return { view, start }
  },
  template: `<div>
    <GuideButton @click="start" />
    <p data-guide="home-menu">Menu</p>
    <p data-guide="fasts-balance">4</p>
    <p v-if="view === 'missed'" data-guide="fasts-missed">Tertinggal</p>
    <p v-else data-guide="fasts-plan">Rancang</p>
  </div>`,
}

const box = () => within(document.querySelector<HTMLElement>('.guide-box')!)
/** driver.js cancels `pointerdown`; user-event then sends no click, unlike a browser. */
const press = (name: string) => box().getByRole('button', { name }).click()
const says = (text: RegExp) => waitFor(() => expect(box().getByText(text)).toBeVisible())

export const RunsItsGuide: Story = {
  render: () => Demo,
  play: async ({ canvasElement }) => {
    onEnd.mockClear()
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Tunjuk panduan' })
    await userEvent.click(button)
    // First step: nowhere to go back to.
    await says(/belum diganti/)
    await expect(box().queryByRole('button', { name: 'Kembali' })).toBeNull()
    await expect(box().getByRole('button', { name: 'Langkau' })).toBeVisible()
    // The next one opens its own tab.
    press('Seterusnya')
    await says(/Mula di sini/)
    await expect(canvas.getByText('Tertinggal')).toBeVisible()
    await userEvent.keyboard('{ArrowRight}')
    await says(/ketik hari/)
    await userEvent.keyboard('{ArrowLeft}')
    await says(/Mula di sini/)
    await userEvent.keyboard('{ArrowRight}')
    await says(/ketik hari/)
    // No graph here, so its step is left out; the last one has only Done.
    press('Seterusnya')
    await says(/Utama akan bertanya/)
    await expect(box().queryByRole('button', { name: 'Langkau' })).toBeNull()
    press('Selesai')
    await waitFor(() => expect(document.querySelector('.guide-box')).toBeNull())
    await expect(onEnd).toHaveBeenCalledTimes(1)
    // Back on the reader's own tab, and on the button.
    await expect(canvas.getByText('Rancang')).toBeVisible()
    await waitFor(() => expect(button).toHaveFocus())
  },
}

export const EscapeSkips: Story = {
  render: () => Demo,
  play: async ({ canvasElement }) => {
    onEnd.mockClear()
    await userEvent.click(within(canvasElement).getByRole('button'))
    await says(/belum diganti/)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('.guide-box')).toBeNull())
    await expect(onEnd).toHaveBeenCalledTimes(1)
  },
}

export const TellsWhatIsNew: Story = {
  render: () => ({ components: { Demo }, template: '<Demo news />' }),
  play: async ({ canvasElement }) => {
    onEnd.mockClear()
    open.mockClear()
    const button = within(canvasElement).getByRole('button')
    await userEvent.click(button)
    await says(/Baca Yasin, tahlil dan 12 doa/)
    await expect(box().getByText('Baharu')).toBeVisible()
    press('Seterusnya')
    await says(/Lihat kedudukan anak bulan/)
    press('Seterusnya')
    await says(/Lihat dalam 3D/)
    press('Selesai')
    await waitFor(() => expect(document.querySelector('.guide-box')).toBeNull())
    await expect(open).not.toHaveBeenCalled()
    await expect(onEnd).toHaveBeenLastCalledWith(false)

    await userEvent.click(button)
    await says(/Baca Yasin, tahlil dan 12 doa/)
    press('Lihat')
    await waitFor(() => expect(document.querySelector('.guide-box')).toBeNull())
    await expect(open).toHaveBeenCalledWith('/yasin-tahlil')
    await expect(onEnd).toHaveBeenLastCalledWith(true)
  },
}
