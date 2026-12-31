import { onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { DEFAULT_TIME_FORMAT, type PrayerEntry, type TimeFormat } from '@wsb/core'
import { copyText } from '~/utils/clipboard'
import { buildShareText, type ShareChoice, type ShareStatus } from '~/utils/share'
import type { BackgroundStyle } from '~/utils/background'
import type { ThemeMode } from '~/utils/theme'

// specs/web/spec.md — share copies a Brunei & Muara summary plus the live URL,
// or hands over the same day as an image.
export function useSharePrayerTimes(
  entries: () => readonly PrayerEntry[],
  date: () => string,
  hijri: () => string,
  locale: () => string,
  timeFormat: () => TimeFormat = () => DEFAULT_TIME_FORMAT,
  /** How the image looks, and the day's own Hijri date for its timetable. */
  image: () => { background: BackgroundStyle; theme: ThemeMode; hijri: string },
) {
  const { t } = useI18n()
  const status = ref<ShareStatus>('')
  let timer: ReturnType<typeof setTimeout> | undefined
  let prepared: Promise<File> | undefined

  const summary = () => ({
    entries: entries(),
    date: date(),
    hijri: hijri(),
    locale: locale(),
    timeFormat: timeFormat(),
    url: window.location.origin,
    t,
  })

  function announce(next: ShareStatus) {
    status.value = next
    clearTimeout(timer)
    timer = setTimeout(() => (status.value = ''), 2_500)
  }

  async function draw(): Promise<File> {
    const { background, theme, hijri: dayHijri } = image()
    const day = { ...summary(), hijri: dayHijri }
    // specs/web/spec.md — loaded on demand, never with the prayer times.
    const { buildShareCard, renderShareImage, shareImageName } = await import('~/utils/shareImage')
    const blob = await renderShareImage(buildShareCard(day), background, theme)
    return new File([blob], shareImageName(day.date), { type: 'image/png' })
  }

  /** Draws the image as the menu opens: a phone only opens its share sheet soon
   *  after a tap, so the file should be waiting when the tap comes. */
  function prepare() {
    prepared = draw()
    // A failure is reported by the share that awaits it.
    prepared.catch(() => {})
  }

  function download(file: File) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    announce('saved')
  }

  async function shareImage() {
    try {
      if (!prepared) prepare()
      const file = await prepared!
      if (!navigator.canShare?.({ files: [file] })) return download(file)
      try {
        await navigator.share({ files: [file] })
      } catch (error) {
        // Closing the share sheet is a choice, not a failure.
        if ((error as Error).name !== 'AbortError') download(file)
      }
    } catch {
      announce('failed')
    }
  }

  async function share(choice: ShareChoice) {
    if (choice === 'image') return shareImage()
    await copyText(buildShareText({ ...summary(), format: choice }))
    announce('copied')
  }

  onUnmounted(() => clearTimeout(timer))

  return { status, share, prepare }
}
