<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type ComputedRef,
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  DEFAULT_DISTRICT,
  DISTRICTS,
  NEXT_SOON_MINUTES,
  durationParts,
  durationUnits,
  formatNumber,
  formatTime,
  formatWeekday,
  type District,
} from '@wsb/core'
import BasmalahText from '~/components/atoms/BasmalahText.vue'
import BottomSheet from '~/components/molecules/BottomSheet.vue'
import AppFooter from '~/components/organisms/AppFooter.vue'
import HomeBackdrop from '~/components/organisms/HomeBackdrop.vue'
import SummarySlide from '~/components/slides/SummarySlide.vue'
import TodaySlide from '~/components/slides/TodaySlide.vue'
import WeekSlide from '~/components/slides/WeekSlide.vue'
import PageIndicator from '~/components/molecules/PageIndicator.vue'
import Banner from '~/components/molecules/Banner.vue'
import UpdatePrompt from '~/components/molecules/UpdatePrompt.vue'
import { useDistrictPrompt } from '~/composables/useDistrictPrompt'
import { useGuide, useGuideRunning } from '~/composables/useGuide'
import { provideHomeDeck, type HomeEntry, type HomeStripStop } from '~/composables/useHomeDeck'
import { useNotifications } from '~/composables/useNotifications'
import { usePrayerNotifications } from '~/composables/usePrayerNotifications'
import { usePrayerTimes } from '~/composables/usePrayerTimes'
import { usePwaInstall } from '~/composables/usePwaInstall'
import { usePwaUpdate } from '~/composables/usePwaUpdate'
import { usePullToRefresh } from '~/composables/usePullToRefresh'
import BackgroundControls from '~/components/molecules/BackgroundControls.vue'
import { useSettings } from '~/composables/useSettings'
import { useSharePrayerTimes } from '~/composables/useSharePrayerTimes'
import { useSlidePager } from '~/composables/useSlidePager'
import { useWakeLock } from '~/composables/useWakeLock'
import { useTheme } from '~/composables/useTheme'
import {
  HOME_SLIDES,
  homeSlideFromPath,
  homeSlidePath,
  insideSummaryPage,
  slidePlace,
  slideShare,
  stepHomeSlide,
  summaryKeyScroll,
  summaryPageAt,
  type HomeSlide,
} from '~/utils/homeSlides'
import { parseDistrict, prayerTimesLink, queryValue } from '~/utils/query'
import { PALETTES, type PaletteId, type ThemeMode } from '~/utils/theme'
import { BACKGROUNDS, DEFAULT_WALL_BOUNDS } from '~/utils/background'

// specs/web/spec.md — the home deck: one layout owns the day's data, the chrome
// that stays still (backdrop, top bar, footer) and the track its three slides
// move on. `/`, `/today` and `/week` are addresses of the same page, so a turn
// remounts nothing while analytics still counts the slides apart.
const route = useRoute()
const router = useRouter()
const { t, locale, locales, localeProperties, setLocale } = useI18n()

const { theme, setMode, setPalette, setCustom } = useTheme()
const {
  timeFormat,
  setTimeFormat,
  handMode,
  setHandMode,
  background,
  setBackground,
} = useSettings()

const backgroundOptions = computed(() =>
  BACKGROUNDS.map((value) => ({ value, label: t(`background.${value}`) })),
)

/** The band's sun/moon boundaries, from today's actual prayer times; a
 *  missing entry (today's times still loading) falls back to the default. */
const wallBounds = computed(() => {
  const minutesOf = (prayer: string) =>
    entries.value.find((item) => item.prayer === prayer)?.minutes
  return {
    syuruk: minutesOf('syuruk') ?? DEFAULT_WALL_BOUNDS.syuruk,
    asar: minutesOf('asar') ?? DEFAULT_WALL_BOUNDS.asar,
    maghrib: minutesOf('maghrib') ?? DEFAULT_WALL_BOUNDS.maghrib,
    subuh: minutesOf('subuh') ?? DEFAULT_WALL_BOUNDS.subuh,
  }
})
const timeFormatOptions = computed(() => [
  { value: '24h' as const, label: t('settings.timeFormat.h24') },
  { value: '12h' as const, label: t('settings.timeFormat.h12') },
])

// specs/web/spec.md — hand mode moves the menu controls to the chosen side.
const handModeOptions = computed(() => [
  { value: 'right' as const, label: t('settings.handMode.right') },
  { value: 'left' as const, label: t('settings.handMode.left') },
])
const menuSide = computed(() =>
  handMode.value === 'left' ? 'start' : 'end',
)

const themeModes = computed(() => [
  { value: 'dark' as ThemeMode, label: t('theme.dark') },
  { value: 'light' as ThemeMode, label: t('theme.light') },
])

const paletteOptions = computed(() => [
  ...PALETTES.map((palette) => ({
    id: palette.id as PaletteId,
    color: palette.color,
    label: t(`theme.palette.${palette.id}`),
  })),
])

const { needRefresh, reload, dismiss } = usePwaUpdate()

// specs/web/spec.md — install: a browser visitor sees one prompt, and the
// menu keeps an install entry after they dismiss it.
const install = usePwaInstall()

// specs/notifications/spec.md — the menu's notification entry carries a dot
// while anything is unread. The check is best-effort and never blocks the day.
const notifications = useNotifications()
const unread = computed(() => notifications.feed.value.unread)

const {
  state,
  district,
  rows,
  strip: stripRows,
  date,
  dates,
  dayHijri,
  entries,
  baseEntries,
  progress,
  passed,
  stale,
  refreshing: dayRefreshing,
  load,
  reloadData,
  selectDistrict,
} = usePrayerTimes(
  () => locale.value,
  () => timeFormat.value,
  parseDistrict(route.query.district),
)

/** specs/web/spec.md — the address mirrors the selected district. */
function syncUrl() {
  if (!import.meta.client) return
  // Defaults stay out of the address; a non-default district rides along.
  const next = district.value === DEFAULT_DISTRICT ? null : district.value
  if (next !== queryValue(route.query.district)) {
    const query = { ...route.query }
    if (next) query.district = next
    else delete query.district
    void router.replace({ query })
  }
}

watch(district, syncUrl)

// specs/web/spec.md — district prompt: one banner at a time, so it waits its turn.
const place = ref<District | null>(null)
const { offer, dismiss: declineOffer } = useDistrictPrompt(place, district)
const guideRunning = useGuideRunning()
const offerShown = computed(
  () => !!offer.value && !guideRunning.value && !needRefresh.value && !install.showBanner.value,
)
/** Kept while the banner fades out. */
const offerName = ref('')
watch(offer, (next) => {
  if (next) offerName.value = next
})

watch(
  () => route.query.district,
  (value) => {
    const nextDistrict = parseDistrict(value)
    if (nextDistrict && nextDistrict !== district.value) {
      void selectDistrict(nextDistrict)
    }
  },
)

// --- The deck: which slide is current, and what a drag paints ---

const slide = ref<HomeSlide>(homeSlideFromPath(route.path))
/** The slide this visit opened on; only its content rises in. */
const firstSlide = slide.value
/** Slides built so far. The others wait for an idle moment, or a drag. */
const built = reactive(new Set<HomeSlide>([firstSlide]))
/** The lit band is heavy, so it is only built once Home is on screen or near. */
const backdropWanted = ref(firstSlide === 'summary')
const deckMoving = ref(false)

const mainEl = ref<HTMLElement | null>(null)
const trackEl = ref<HTMLElement | null>(null)
const backdropEl = ref<HTMLElement | null>(null)
const topEl = ref<HTMLElement | null>(null)
const footEl = ref<HTMLElement | null>(null)
const dotsEl = ref<InstanceType<typeof PageIndicator> | null>(null)

/** 1 when the next slide is on the right, -1 in a right-to-left locale. */
const direction = computed(() => (localeProperties.value.dir === 'rtl' ? -1 : 1))

function fadeTo(el: HTMLElement | null, share: number) {
  if (!el) return
  // Empty at rest: an opacity would trap the footer's sheets in its own layer.
  el.style.opacity = share === 1 ? '' : String(share)
  el.style.visibility = share > 0 ? 'visible' : 'hidden'
}

/** Draws the deck with the track `shift` slide widths to the right of rest. */
function paintDeck(shift: number) {
  const along = shift * direction.value
  const shares = HOME_SLIDES.map((id) => slideShare(slidePlace(id, slide.value), along))
  const home = shares[0]!
  if (trackEl.value) {
    trackEl.value.style.transform = shift ? `translate3d(${shift * 100}%, 0, 0)` : ''
  }
  topEl.value?.style.setProperty('--home-share', String(home))
  fadeTo(backdropEl.value, home)
  fadeTo(fabEl.value, home)
  fadeTo(turnEl.value, home)
  fadeTo(pageNavEl.value, home)
  fadeTo(footEl.value, 1 - home)
  dotsEl.value?.paint(shares)
}

function buildAll() {
  for (const id of HOME_SLIDES) built.add(id)
}

/** Our own address changes; the slide is already right when they land. */
let mirroring = 0

const pager = useSlidePager({
  width: () => mainEl.value?.clientWidth ?? window.innerWidth,
  paint: paintDeck,
  moving(moving) {
    deckMoving.value = moving
    if (!moving) return
    buildAll()
    backdropWanted.value = true
  },
  async turned(side) {
    slide.value = stepHomeSlide(slide.value, side * direction.value)
    await nextTick()
    mirroring += 1
    void router
      .replace({ path: homeSlidePath(slide.value), query: route.query })
      .finally(() => (mirroring -= 1))
  },
})

function goToSlide(id: string) {
  void pager.turn(() => (slidePlace(id, slide.value) * direction.value) as -1 | 0 | 1)
}

// Back, Forward or a link: show that slide at once.
const stopRouteHook = router.afterEach((to) => {
  if (mirroring) return
  const id = HOME_SLIDES.find((item) => homeSlidePath(item) === to.path)
  if (!id || id === slide.value) return
  slide.value = id
  built.add(id)
  if (id === 'summary') backdropWanted.value = true
  void nextTick(() => paintDeck(0))
})
onBeforeUnmount(stopRouteHook)

watch(direction, () => void nextTick(() => paintDeck(0)))

onMounted(() => {
  paintDeck(0)
  // Once the day is on screen, ready the neighbours for the first swipe.
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(buildAll, { timeout: 4_000 })
  } else {
    setTimeout(buildAll, 1_500)
  }
})

// --- The summary's pages: the dashboard, fasting on its days, mosques, this month's dates ---

const turnEl = ref<HTMLButtonElement | null>(null)
const pageNavEl = ref<HTMLElement | null>(null)
/** The page on show, counted from 0, the dashboard. */
const summaryPage = ref(0)
/** The slide has a fasting page today. */
const hasFasting = ref(false)

const summaryEl = () =>
  mainEl.value?.querySelector<HTMLElement>('.slide-summary') ?? null

/** The page is turning, or a long one is being scrolled. */
const pageMoving = ref(false)
let pageRest: ReturnType<typeof setTimeout> | undefined

/**
 * Nothing here may restyle the screen frame by frame: Chromium then drops the
 * flick under way and snaps back. So the dots switch once, halfway, and the lit
 * band and the ticking seconds hold still until the page rests.
 */
function onSlideScroll(event: Event) {
  const el = event.currentTarget as HTMLElement
  if (el !== summaryEl()) return
  summaryPage.value = summaryPageAt(summaryScroll(el))
  pageMoving.value = true
  restSoon()
}

function restSoon() {
  clearTimeout(pageRest)
  pageRest = setTimeout(() => {
    // Never move the page under a finger.
    if (touching) return
    closeLoop()
    pageMoving.value = false
  }, 200)
}

let touching = false
/** Still from the first touch: a quick flick is over before its first scroll. */
function onSlideTouch(event: TouchEvent) {
  if (event.currentTarget !== summaryEl()) return
  touching = event.touches.length > 0
  if (touching) pageMoving.value = true
  else restSoon()
}

const summaryScroll = (el: HTMLElement) => ({
  top: el.scrollTop,
  height: el.clientHeight,
  starts: [...el.querySelectorAll<HTMLElement>(':scope > .page')].map(
    (page) => page.offsetTop,
  ),
})

/** On page one's double: change to page one itself, which looks the same. */
function closeLoop() {
  const el = summaryEl()
  if (!el) return
  const { top, starts } = summaryScroll(el)
  if (top > 0 && top >= starts.at(-1)! - 1) el.scrollTo({ top: 0, behavior: 'instant' })
}
onBeforeUnmount(() => clearTimeout(pageRest))

const summaryPages = computed(() => [
  { id: 'summary', label: t('home.summaryTitle') },
  ...(hasFasting.value ? [{ id: 'fasting', label: t('fasting.title') }] : []),
  { id: 'mosques', label: t('mosques.title') },
  { id: 'dates', label: t('dates.title') },
])
/** Where the foot's button goes: the next page, and from the last back to one. */
const nextPage = computed(
  () => summaryPages.value[summaryPage.value + 1] ?? summaryPages.value[0]!,
)

/** On the fasting page; a turn under way counts until it comes to rest. */
const fastingOpen = computed(
  () =>
    slide.value === 'summary' &&
    (pageMoving.value || summaryPages.value[summaryPage.value]?.id === 'fasting'),
)

// The pages move under the reader: one on a page that stays keeps it, one on the
// fasting page that goes starts again at the dashboard.
watch(summaryPages, (pages, before) => {
  const id = before[summaryPage.value]?.id
  const page = Math.max(0, pages.findIndex((entry) => entry.id === id))
  if (pages.length === before.length) return
  void nextTick(() => {
    const el = summaryEl()
    if (!el) return
    el.scrollTo({ top: summaryScroll(el).starts[page] ?? 0, behavior: 'instant' })
    summaryPage.value = page
  })
})

/** Scrolls to an offset; `back` from page one starts at its double, below. */
function scrollSummary(top: number, back = false) {
  const el = summaryEl()
  if (!el) return
  if (back && top > el.scrollTop) {
    el.scrollTo({ top: summaryScroll(el).starts.at(-1)!, behavior: 'instant' })
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollTo({ top, behavior: still ? 'instant' : 'smooth' })
}

function goToPage(id: string) {
  const el = summaryEl()
  if (!el) return
  const index = summaryPages.value.findIndex((page) => page.id === id)
  scrollSummary(summaryScroll(el).starts[index] ?? 0)
}

/** A turn by wheel spends the rest of its spin, up to this pause. */
const WHEEL_PAUSE_MS = 150
let turnedByWheel = -Infinity

/** Snapping alone would pull a mouse's short notches back to where they began. */
function onSlideWheel(event: WheelEvent) {
  const el = event.currentTarget as HTMLElement
  if (el !== summaryEl() || event.ctrlKey) return
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  const down = event.deltaY > 0
  if (event.timeStamp - turnedByWheel > WHEEL_PAUSE_MS) {
    closeLoop()
    const scroll = summaryScroll(el)
    if (insideSummaryPage(scroll, down)) return
    const key = down ? 'PageDown' : 'PageUp'
    scrollSummary(summaryKeyScroll(key, scroll)!, !down)
  }
  turnedByWheel = event.timeStamp
  event.preventDefault()
}

const {
  status: shareStatus,
  share,
  prepare: prepareShare,
} = useSharePrayerTimes(
  () => baseEntries.value,
  () => date.value,
  () => dates.value.hijri,
  () => locale.value,
  () => timeFormat.value,
  () => ({ background: background.value, theme: theme.value.mode, hijri: dayHijri.value }),
)

const { pull, refreshing, threshold } = usePullToRefresh(reloadApp)

const {
  supported: notificationsSupported,
  enabled: notificationsEnabled,
  label: notificationLabel,
  toggle: toggleNotifications,
} = usePrayerNotifications(
  () => entries.value,
  () => locale.value,
  t,
  () => timeFormat.value,
)

const districtOptions = computed(() =>
  DISTRICTS.map((value) => ({ value, label: t(`district.${value}`) })),
)

const languageOptions = computed(() =>
  locales.value.map((l) =>
    typeof l === 'string'
      ? { code: l, name: l }
      : { code: l.code, name: l.name ?? l.code },
  ),
)

const strip = computed<HomeStripStop[]>(() =>
  stripRows.value.map((stop) => ({
    prayer: stop.prayer,
    label: t(`prayer.${stop.prayer}`),
    time: stop.time,
    state: stop.state,
  })),
)

const elapsedShare = computed(() => progress.value.elapsedShare)

const weekday = computed(() => formatWeekday(date.value, locale.value))

const dayStatus = computed(() => {
  if (state.value === 'loading') return t('state.loading')
  if (state.value === 'unavailable') return t('state.unavailable')
  if (dayRefreshing.value) return t('state.refreshing')
  return stale.value ? t('state.offline') : ''
})

const dayBusy = computed(
  () => state.value === 'loading' || dayRefreshing.value,
)

const nextSoon = computed(
  () =>
    state.value === 'ready' &&
    progress.value.secondsToNext <= NEXT_SOON_MINUTES * 60,
)

const nextCountdown = computed(() => {
  if (state.value !== 'ready') return ''
  const total = progress.value.secondsToNext
  const { hours, minutes, seconds } = durationParts(total)
  const n = (value: number) => formatNumber(value, locale.value)
  const units = durationUnits(total)
  const duration =
    units === 'seconds'
      ? t('duration.seconds', { seconds: n(seconds) })
      : units === 'minutesSeconds'
        ? t('duration.minutesSeconds', {
            minutes: n(minutes),
            seconds: n(seconds),
          })
        : units === 'hoursMinutes'
          ? t('duration.hoursMinutes', {
              hours: n(hours),
              minutes: n(minutes),
            })
          : t('duration.minutes', { minutes: n(minutes) })
  return t('next.countdown', { duration })
})

const passedNote = computed(() => {
  const passedValue = passed.value
  if (state.value !== 'ready' || !passedValue) return ''
  if (passedValue.seconds <= 0) return t('prayer.passedNow')
  const total = passedValue.seconds
  const { minutes, seconds } = durationParts(total)
  const n = (value: number) => formatNumber(value, locale.value)
  const duration =
    total < 60
      ? t('duration.seconds', { seconds: n(seconds) })
      : t('duration.minutesSeconds', {
          minutes: n(minutes),
          seconds: n(seconds),
        })
  return t('prayer.passed', { duration })
})

/** The running entry; null before the day's first one. */
const currentEntry = computed<HomeEntry | null>(() => {
  const prayer = progress.value.current
  if (!prayer) return null
  const entry = entries.value.find((item) => item.prayer === prayer)
  return {
    prayer,
    label: t('home.currentLabel'),
    name: t(`prayer.${prayer}`),
    time: entry ? formatTime(entry.minutes, locale.value, timeFormat.value) : '',
    note: passed.value?.prayer === prayer ? passedNote.value : '',
  }
})

const nextEntry = computed<HomeEntry>(() => ({
  prayer: progress.value.next,
  label: t('home.nextLabel'),
  name: t(`prayer.${progress.value.next}`),
  time: rows.value.find((row) => row.prayer === progress.value.next)?.time ?? '',
  note: nextCountdown.value,
}))

// specs/web/spec.md — the running entry leads on Home and Today, with the next
// one under it. With nothing running yet, the next one leads alone.
const lead = computed(() => currentEntry.value ?? nextEntry.value)
const upNext = computed(() => (currentEntry.value ? nextEntry.value : null))

/** The slides, in swipe order, named for the page indicator. */
const slidePages = computed(() => [
  { id: 'summary' as const, label: t('home.summaryTitle') },
  { id: 'today' as const, label: t('home.todayTitle') },
  { id: 'week' as const, label: t('home.weekTitle') },
])

function chooseLocale(code: string) {
  setLocale(code as typeof locale.value)
}

function reloadApp() {
  window.location.reload()
}

function reloadCurrent() {
  void reloadData()
}

function openDownloads() {
  void navigateTo('/download')
}

function openTasbih() {
  void navigateTo('/tasbih')
}

function openAyat() {
  void navigateTo('/quran-verse-challenge')
}

function openYourData() {
  void navigateTo('/your-data')
}

function openPrivacy() {
  void navigateTo('/privacy')
}

function openPrayerTimes() {
  void navigateTo(prayerTimesLink(district.value))
}

function openImportantDates() {
  void navigateTo('/important-dates')
}

function openMissedFasts() {
  void navigateTo('/missed-fasts')
}

function openNotifications() {
  void navigateTo('/notifications')
}

function openHelp() {
  void navigateTo('/help')
}

function openAbout() {
  void navigateTo('/about')
}

/** The route the reader came from travels with them, so the issue says where. */
function openFeedback() {
  void navigateTo({ path: '/feedback', query: { from: route.path } })
}

// specs/web/spec.md — the dashboard always fills the screen: its card is the
// whole viewport and the deck chrome lives inside it, so the dots sit under the
// basmalah exactly as they do on the other slides. A floating menu button opens
// a bottom sheet with the district selector and the settings menu. A swipe
// down, Escape or a tap outside closes it; focus moves in on open and back to
// the button on close.
const fsMenu = ref(false)
const fabEl = ref<HTMLButtonElement | null>(null)

const { supported: wakeLockSupported, enabled: keepAwake, toggle: toggleKeepAwake, hydrate: hydrateWakeLock } =
  useWakeLock()

function closeDock() {
  fsMenu.value = false
  fabEl.value?.focus({ preventScroll: true })
}

watch(slide, () => {
  fsMenu.value = false
  // Out of sight by now; Home opens on the prayer times next time.
  if (slide.value !== 'summary') summaryEl()?.scrollTo({ top: 0, behavior: 'auto' })
})

const { start: startGuide } = useGuide('home', {
  ready: () =>
    slide.value === 'summary' && summaryPage.value === 0 && state.value !== 'loading',
  // The update notice comes first.
  auto: () => !needRefresh.value,
})
function showGuide() {
  closeDock()
  // It begins at the dashboard, whichever page is on show.
  summaryEl()?.scrollTo({ top: 0, behavior: 'instant' })
  summaryPage.value = 0
  void startGuide()
}

/** The same value, standing still while a page turns. */
const held = <T,>(source: ComputedRef<T>) =>
  computed<T>((last) =>
    pageMoving.value && last !== undefined ? last : source.value,
  )

provideHomeDeck({
  district,
  date,
  dates,
  weekday,
  lead: held(lead),
  upNext: held(upNext),
  nextSoon: held(nextSoon),
  strip: held(strip),
  elapsedShare: held(elapsedShare),
  dayStatus,
  dayBusy,
})

// specs/web/spec.md — the footer's props and handlers live in one place: the
// daily and weekly slides render it inline, the dashboard renders the same
// footer inside its dock.
const footerProps = computed(() => ({
  districtLabel: t('district.label'),
  district: district.value,
  districtOptions: districtOptions.value,
  menuLabel: t('action.menu'),
  settingsLabel: t('settings.title'),
  backLabel: t('settings.back'),
  languageLabel: t('settings.language'),
  locale: locale.value,
  languages: languageOptions.value,
  themeModeLabel: t('theme.mode'),
  themeMode: theme.value.mode,
  themeModes: themeModes.value,
  themePaletteLabel: t('theme.palette.label'),
  palette: theme.value.palette,
  paletteOptions: paletteOptions.value,
  customColor: theme.value.custom,
  customColorLabel: t('theme.palette.custom'),
  timeFormatLabel: t('settings.timeFormat.label'),
  timeFormat: timeFormat.value,
  timeFormatOptions: timeFormatOptions.value,
  handModeLabel: t('settings.handMode.label'),
  handMode: handMode.value,
  handModeOptions: handModeOptions.value,
  downloadsLabel: t('action.downloads'),
  prayerTimesLabel: t('action.prayerTimes'),
  importantDatesLabel: t('action.importantDates'),
  missedFastsLabel: t('action.missedFasts'),
  mosquesLabel: t('mosques.title'),
  notificationsLabel: t('action.notifications'),
  helpLabel: t('action.help'),
  aboutLabel: t('action.about'),
  feedbackLabel: t('action.feedback'),
  unreadLabel: t('notifications.unreadDot'),
  hasUnread: unread.value > 0,
  tasbihLabel: t('action.tasbih'),
  ayatLabel: t('action.ayat'),
  reloadDataLabel: t('action.reloadData'),
  reloadAppLabel: t('action.reloadApp'),
  yourDataLabel: t('data.title'),
  privacyLabel: t('action.privacy'),
  shareLabel: t('action.share'),
  shareImageLabel: t('share.image'),
  shareFormattedLabel: t('share.formatted'),
  shareRawLabel: t('share.raw'),
  shareStatus: shareStatus.value ? t(`share.${shareStatus.value}`) : '',
  installLabel: t('action.install'),
  showInstall: install.showMenuEntry.value,
  notificationLabel: notificationLabel.value,
  notificationsEnabled: notificationsEnabled.value,
  notificationsSupported,
}))

// specs/web/spec.md — `v-on="object"` runs each key through toHandlers, which
// only capitalises the first letter, so a hyphenated key becomes
// `onPrayer-times` and never matches the emitted `prayerTimes`. Keys here must
// be the emit names verbatim, camelCase included.
const footerHandlers = {
  'update:district': selectDistrict,
  share,
  shareOpen: prepareShare,
  'update:locale': chooseLocale,
  'update:themeMode': setMode,
  'update:palette': setPalette,
  'update:customColor': setCustom,
  'update:timeFormat': setTimeFormat,
  'update:handMode': setHandMode,
  downloads: openDownloads,
  prayerTimes: openPrayerTimes,
  importantDates: openImportantDates,
  missedFasts: openMissedFasts,
  mosques: () => void navigateTo('/mosques'),
  notifications: openNotifications,
  help: openHelp,
  about: openAbout,
  feedback: openFeedback,
  tasbih: openTasbih,
  ayat: openAyat,
  reloadData: reloadCurrent,
  reloadApp: reloadApp,
  yourData: openYourData,
  privacy: openPrivacy,
  install: install.requestInstall,
  toggleNotifications: toggleNotifications,
}

/** Where an arrow key already means something else. */
const ARROW_OWNERS =
  'input, select, textarea, dialog, [role="menu"], [role="listbox"], [role="radiogroup"], [role="region"], [role="dialog"]'

function onKeydown(event: KeyboardEvent) {
  // A menu open inside the dock takes its own Escape first.
  if (event.defaultPrevented) return
  if (event.key === 'Escape' && fsMenu.value) {
    closeDock()
    return
  }
  if (fsMenu.value) return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.target instanceof Element && event.target.closest(ARROW_OWNERS)) return
  // specs/web/spec.md — up and down turn Home's pages; the left and right arrow
  // keys turn the deck towards their own side.
  const el = slide.value === 'summary' ? summaryEl() : null
  if (el) closeLoop()
  const top = el && summaryKeyScroll(event.key, summaryScroll(el))
  if (top !== null) {
    event.preventDefault()
    scrollSummary(top, event.key.endsWith('Up'))
    return
  }
  const side = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!side) return
  event.preventDefault()
  void pager.turn(() => side)
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  hydrateWakeLock()
  await load()
  syncUrl()
  // Best-effort; a failed read simply leaves the dot off.
  notifications.load().catch(() => {})
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="home">
    <div
      v-if="pull > 0 || refreshing"
      class="pull-indicator"
      :class="{ ready: pull >= threshold, refreshing }"
      :style="{
        opacity: Math.min(1, pull / threshold),
        transform: `translateY(${Math.min(pull, threshold)}px)`,
      }"
      role="status"
      aria-live="polite"
    >
      <span>{{ refreshing ? t('pull.refreshing') : t('pull.reload') }}</span>
    </div>

    <div
      class="layout"
      :class="[`at-${slide}`, { 'on-dates': summaryPage > 0 }]"
      :style="{ transform: pull ? `translateY(${pull}px)` : undefined }"
    >
      <a class="skip-link" href="#main">{{ t('a11y.skipToContent') }}</a>

      <!-- specs/web/spec.md — the still layer: the backdrop, the top bar and the
           footer never move with a slide, they fade with it. -->
      <div ref="backdropEl" class="backdrop-layer">
        <HomeBackdrop
          v-if="backdropWanted"
          :background="background"
          :bounds="wallBounds"
          :theme="theme.mode"
          :paused="deckMoving || pageMoving || slide !== 'summary'"
        />
      </div>

      <header
        ref="topEl"
        class="top on-backdrop"
        :class="`is-${background}`"
      >
        <BasmalahText class="basmalah" />
        <PageIndicator
          ref="dotsEl"
          data-guide="home-slides"
          :label="t('home.pages')"
          :pages="slidePages"
          :model-value="slide"
          @update:model-value="goToSlide"
        />
      </header>

      <main id="main" ref="mainEl" class="deck" tabindex="-1">
        <!-- specs/web/spec.md — times come from the device cache and the
             network, never SSR, so the slides paint after hydration. -->
        <ClientOnly>
          <div ref="trackEl" class="track">
            <section
              v-for="page in slidePages"
              :key="page.id"
              class="slide"
              :class="[`slide-${page.id}`, { 'is-arriving': page.id === firstSlide }]"
              :style="{ '--place': slidePlace(page.id, slide) * direction }"
              :aria-label="page.label"
              :inert="page.id !== slide"
              data-scroll
              @scroll.passive="onSlideScroll"
              @wheel="onSlideWheel"
              @touchstart.passive="onSlideTouch"
              @touchend.passive="onSlideTouch"
              @touchcancel.passive="onSlideTouch"
            >
              <template v-if="built.has(page.id)">
                <SummarySlide
                  v-if="page.id === 'summary'"
                  :fasting-open="fastingOpen"
                  @fasting="hasFasting = $event"
                  @place="place = $event"
                />
                <TodaySlide v-else-if="page.id === 'today'" />
                <WeekSlide v-else />
              </template>
            </section>
          </div>
        </ClientOnly>
      </main>
      <slot />

      <div ref="footEl" class="foot" :inert="slide === 'summary'">
        <AppFooter v-bind="footerProps" v-on="footerHandlers" />
      </div>

      <div
        ref="pageNavEl"
        class="page-nav on-backdrop"
        :class="`is-${background}`"
        :inert="slide !== 'summary'"
      >
        <PageIndicator
          vertical
          :label="t('home.summaryPages')"
          :pages="summaryPages"
          :model-value="summaryPages[summaryPage]?.id ?? 'summary'"
          @update:model-value="goToPage"
        />
      </div>

      <button
        ref="turnEl"
        :inert="slide !== 'summary'"
        type="button"
        class="page-turn"
        data-guide="home-pages"
        :class="{ up: nextPage.id === 'summary' }"
        @click="goToPage(nextPage.id)"
      >
        <Icon name="lucide:chevron-down" class="turn-icon" aria-hidden="true" />
        {{ nextPage.label }}
      </button>

      <button
        ref="fabEl"
        :inert="slide !== 'summary'"
        type="button"
        class="fs-fab"
        data-guide="home-menu"
        :aria-label="t('action.menu')"
        aria-haspopup="dialog"
        :aria-expanded="fsMenu"
        :aria-controls="fsMenu ? 'fs-dock' : undefined"
        @click="fsMenu = true"
      >
        <Icon name="lucide:settings" aria-hidden="true" />
      </button>

      <Transition name="fade">
        <div
          v-if="slide === 'summary' && fsMenu"
          class="fs-scrim"
          data-no-swipe
          aria-hidden="true"
          @click="closeDock"
        />
      </Transition>
      <Transition name="sheet">
        <BottomSheet
          v-if="slide === 'summary' && fsMenu"
          id="fs-dock"
          class="fs-dock"
          :label="t('action.menu')"
          :close-label="t('action.close')"
          @close="closeDock"
        >
          <BackgroundControls
            :label="t('background.label')"
            :background="background"
            :theme="theme.mode"
            :options="backgroundOptions"
            @update:background="setBackground"
          />
          <div class="fs-actions">
            <button
              type="button"
              class="fs-action"
              :class="{ on: theme.mode === 'dark' }"
              :aria-pressed="theme.mode === 'dark'"
              @click="setMode(theme.mode === 'dark' ? 'light' : 'dark')"
            >
              <Icon name="lucide:moon" aria-hidden="true" />
              <span>{{ t('home.darkMode') }}</span>
            </button>
            <button
              v-if="wakeLockSupported"
              type="button"
              class="fs-action"
              :class="{ on: keepAwake }"
              :aria-pressed="keepAwake"
              @click="toggleKeepAwake"
            >
              <Icon
                :name="keepAwake ? 'lucide:sun' : 'lucide:sun-dim'"
                aria-hidden="true"
              />
              <span>{{ t('home.keepAwake') }}</span>
            </button>
            <button type="button" class="fs-action" @click="showGuide">
              <Icon name="lucide:circle-question-mark" aria-hidden="true" />
              <span>{{ t('guide.show') }}</span>
            </button>
          </div>
          <!-- District and menu sit lowest, where the thumb rests. -->
          <template #base>
            <AppFooter v-bind="footerProps" v-on="footerHandlers" />
          </template>
        </BottomSheet>
      </Transition>

      <UpdatePrompt
        :show="needRefresh"
        :message="t('update.message')"
        :action-label="t('update.reload')"
        :dismiss-label="t('update.later')"
        @update="reload"
        @dismiss="dismiss"
      />
      <Banner
        raised
        :show="offerShown"
        :message="offerName && t('districtPrompt.message', { district: t(`district.${offerName}`) })"
        :action-label="t('districtPrompt.change')"
        :dismiss-label="t('install.notNow')"
        @action="offer && selectDistrict(offer)"
        @dismiss="declineOffer"
      />
    </div>
  </div>
</template>

<style scoped>
.home {
  height: 100vh;
  height: 100dvh;
}
.layout {
  position: relative;
  block-size: 100%;
  /* The still chrome's heights; the slides sit between them. */
  --top-h: calc(var(--safe-top) + 5.75rem);
  --foot-h: calc(var(--safe-bottom) + var(--control-h) + var(--space-6));
  --edge: clamp(var(--space-4), 5.4vw, var(--space-6));
  overflow: hidden;
  touch-action: pan-y pinch-zoom;
  transition: transform var(--dur-fast) var(--ease-out);
}
.backdrop-layer {
  position: absolute;
  inset: 0;
}
/* The other pages' rows run the full width of a phone, over where the cloth's loose
   flowers stand. */
.backdrop-layer :deep(.is-tenunan .upper) {
  transition: opacity var(--dur-base) var(--ease-out);
}
@media (max-width: 1015.98px) {
  .on-dates .backdrop-layer :deep(.is-tenunan .upper) {
    opacity: 0;
  }
}
.top {
  position: absolute;
  inset-block-start: 0;
  inset-inline: 0;
  z-index: var(--z-header);
  block-size: var(--top-h);
  padding-block-start: calc(var(--safe-top) + var(--space-5));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  /* Only its controls take a touch. */
  pointer-events: none;
  --home-share: 0;
}
.at-summary .top {
  --home-share: 1;
}
.top > * {
  pointer-events: auto;
}
.top .basmalah {
  color: color-mix(in srgb, var(--summary-muted) calc(var(--home-share) * 100%), var(--muted));
}
.top .page-indicator {
  --dot-color: color-mix(
    in srgb,
    var(--summary-strong) calc(var(--home-share) * 100%),
    var(--primary)
  );
}
.deck {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.deck:focus {
  outline: none;
}
.track {
  block-size: 100%;
  will-change: transform;
}
.slide {
  position: absolute;
  inset-block: var(--top-h) var(--foot-h);
  /* The neighbours wait one screen to either side. */
  left: calc(var(--place) * 100%);
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  padding-inline: max(
    calc(var(--edge) + var(--safe-left)),
    calc(50% - var(--measure-deck) / 2)
  );
}
/* specs/web/spec.md — Home's words stay on the quiet wall, clear of the
   pattern band at its foot. */
.slide-summary {
  /* The band's share of the screen: 1 - TEXT_SHARE in background.ts. */
  --band: 30vh;
  --band: 30dvh;
  --page-gap: var(--space-6);
  --page-fade: var(--space-3);
  /* Down to the foot, so a swipe that starts over the band turns the page too.
     The words fade out where the quiet wall ends, and under the top bar. */
  inset-block: calc(var(--top-h) - var(--page-fade)) 0;
  scroll-snap-type: y mandatory;
  mask-image: linear-gradient(
    transparent,
    #000 var(--page-fade),
    #000 calc(100% - var(--band) - var(--page-gap)),
    transparent calc(100% - var(--band))
  );
}
@media (max-height: 640px) {
  .slide-summary {
    --page-gap: var(--space-2);
  }
}
.foot {
  position: absolute;
  inset-inline: 0;
  inset-block-end: 0;
  padding: 0 max(calc(var(--edge) + var(--safe-right)), calc(50% - var(--measure-deck) / 2))
    calc(var(--safe-bottom) + var(--space-4));
}
/* Before hydration, as the drag will leave them (see paintDeck). */
.at-summary .foot,
.layout:not(.at-summary) > .fs-fab,
.layout:not(.at-summary) > .page-turn,
.layout:not(.at-summary) > .page-nav,
.layout:not(.at-summary) > .backdrop-layer {
  visibility: hidden;
}
.skip-link {
  position: absolute;
  inset-inline-start: 0.5rem;
  top: 0.5rem;
  z-index: var(--z-banner);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--primary);
  color: var(--primary-fg);
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
  translate: 0 -150%;
  transition: translate 0.15s ease-out;
}
.skip-link:focus-visible {
  translate: 0 0;
}
.pull-indicator {
  position: fixed;
  top: 0.35rem;
  left: 50%;
  z-index: 30;
  translate: -50% 0;
  display: flex;
  align-items: center;
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-pill);
  font-size: 0.7rem;
  white-space: nowrap;
  background: var(--surface);
  color: var(--fg);
  border: 1px solid var(--primary);
  box-shadow: var(--shadow);
  pointer-events: none;
  transition: opacity 0.15s ease-out, transform 0.15s ease-out;
}
.pull-indicator.ready {
  font-weight: 700;
}
.pull-indicator.refreshing {
  opacity: 1 !important;
}
/* specs/web/spec.md — the dashboard's floating menu button: it raises a sheet
   with the deck's own footer (district, settings) and carries keep-screen-on. */
.fs-fab {
  position: fixed;
  inset-block-end: calc(0.9rem + var(--safe-bottom));
  /* specs/web/spec.md — the floating menu follows the hand mode. */
  left: var(--fab-left);
  right: var(--fab-right);
  z-index: var(--z-fab);
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border-radius: 50%;
  font-size: 1.1rem;
  border: 1px solid var(--border);
  /* Solid and fully opaque: it sits over busy tiles and must stay readable. */
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--elev-1);
  cursor: pointer;
  transition: background var(--dur-fast) var(--ease-out);
}
.fs-fab:hover,
.fs-fab:focus-visible {
  background: color-mix(in srgb, var(--primary) 20%, var(--surface));
}

/* The page dots: in the side margin, halfway down the quiet wall. */
.page-nav {
  position: absolute;
  inset-block-start: calc((var(--top-h) + 70%) / 2);
  inset-inline-end: max(
    var(--safe-right),
    calc(50% - var(--measure-deck) / 2 - var(--edge))
  );
  z-index: var(--z-header);
  translate: 0 -50%;
}
.page-nav .page-indicator {
  --dot-color: var(--summary-strong);
}
/* As narrow as a target may be: a swipe that starts on a dot turns nothing. */
.page-nav :deep(.dot) {
  inline-size: 1.5rem;
  justify-items: end;
  padding-inline-end: calc(var(--edge) / 2 - 0.2rem);
}
/* Inside the gold frame, not on it. */
.page-nav.is-mosaic :deep(.dot) {
  padding-inline-end: 0.95rem;
}

/* Names the next page and turns to it. Solid like the menu button: it sits
   over the pattern. */
.page-turn {
  position: absolute;
  inset-block-end: calc(0.9rem + var(--safe-bottom));
  left: 50%;
  translate: -50% 0;
  z-index: var(--z-header);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding-inline: var(--space-4) var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--elev-1);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--dur-fast) var(--ease-out);
}
/* A touch leaves hover behind, which would read as switched on. */
@media (hover: hover) {
  .page-turn:hover {
    background: color-mix(in srgb, var(--primary) 20%, var(--surface));
  }
}
.turn-icon {
  font-size: 1.1rem;
  transition: rotate var(--dur-base) var(--ease-out);
}
.page-turn.up .turn-icon {
  rotate: 180deg;
}

/* Outside the sheet a tap closes it; the menu button dims with the page. */
.fs-scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-fab);
  background: rgb(0 0 0 / 35%);
}

/* On a wide screen the menu opens from the dock's own foot, over it: above the
   dock there is not enough height left for the settings. */
@media (min-width: 40.01rem) {
  .fs-dock :deep(.menu) {
    position: static;
  }
  .fs-dock :deep(.menu-panel) {
    inset-block-end: 0;
    max-block-size: calc(100dvh - var(--safe-top) - var(--space-4));
    border-radius: var(--radius-xl);
  }
}
.fs-actions {
  margin-block-start: 0.5rem;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: 0.4rem;
}
.fs-action {
  inline-size: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-block-size: var(--control-h);
  padding-inline: 0.5rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: transparent;
  color: var(--fg);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}
/* A touch leaves hover behind, which would read as switched on. */
@media (hover: hover) {
  .fs-action:hover {
    background: color-mix(in srgb, var(--primary) 14%, transparent);
  }
}
.fs-action.on {
  border-color: color-mix(in srgb, var(--primary) 60%, transparent);
  color: var(--accent-text);
}

/* A short, wide screen: the chrome gives way to the times. */
@media (max-height: 480px) {
  .layout {
    --top-h: calc(var(--safe-top) + 3.6rem);
    --edge: var(--space-5);
  }
  .top {
    padding-block-start: var(--safe-top);
    gap: 0;
  }
}
</style>
