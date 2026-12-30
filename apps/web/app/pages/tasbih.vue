<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { clampTotal, formatNumber, limitReached, resetChoices, zikirPosition } from '@wsb/core'
import { useTasbihProgress } from '~/composables/useTasbihProgress'
import { useZikir } from '~/composables/useZikir'
import { useGuide } from '~/composables/useGuide'
import ResetChoice from '~/components/molecules/ResetChoice.vue'
import ZikirName from '~/components/atoms/ZikirName.vue'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import TasbihCounter from '~/components/organisms/TasbihCounter.vue'
import {
  DECREMENT_VIBRATION,
  INCREMENT_VIBRATION,
  MILESTONE_VIBRATION,
  RESET_VIBRATION,
  ticksBySwitch,
  vibrate,
} from '~/utils/haptics'
import {
  clearDeviceNotifications,
  deviceNotificationsEnabled,
  deviceNotificationsSupported,
  requestDeviceNotifications,
  showDeviceNotification,
} from '~/utils/notify'
import { displayDigits } from '~/utils/segments'
import {
  clampStep,
  decrementCount,
  incrementCount,
  isMilestone,
} from '~/utils/tasbih'

// specs/tasbih/spec.md — `/tasbih`: tap anywhere to count, except the controls. A
// free count, or a zikir whose limits follow one another. It survives a reload.
const { t, locale } = useI18n()

const { progress, saveFailed, update } = useTasbihProgress()
const { items } = useZikir()
/** None for the free count, also when the one chosen was deleted elsewhere. */
const zikir = computed(() => items.value.find(({ id }) => id === progress.value.chosen))
const total = computed(() =>
  zikir.value ? clampTotal(zikir.value.limits, progress.value.totals[zikir.value.id] ?? 0) : 0,
)
const position = computed(() =>
  zikir.value ? zikirPosition(zikir.value.limits, total.value) : null,
)
function setTotal(value: number) {
  if (!zikir.value) return
  update({ totals: { ...progress.value.totals, [zikir.value.id]: value } })
}
/** A single limit may go by the name of its zikir. */
const limitName = (index: number) => zikir.value?.limits[index]?.name || zikir.value?.name || ''
const n = (value: number) => formatNumber(value, locale.value)

const count = computed(() => position.value?.count ?? progress.value.count)
const step = computed(() => progress.value.step)
const digits = computed(() => displayDigits(count.value))
const formatted = computed(() => formatNumber(count.value, locale.value))

function onStepInput(event: Event) {
  update({ step: clampStep(Number((event.target as HTMLInputElement).value)) })
}

/** Lays a switch under the page for its tick; see `ticksBySwitch`. */
const switched = ref(false)

/** Each count presses the device's key, wherever the tap landed. */
const beat = ref(0)
const milestone = ref(false)

function choose(event: Event) {
  milestone.value = false
  update({ chosen: (event.target as HTMLSelectElement).value })
}

function increment() {
  // A finished zikir waits, so counting on without looking adds nothing.
  if (position.value?.complete) return
  beat.value += 1
  if (zikir.value) {
    setTotal(total.value + 1)
    const reached = limitReached(zikir.value.limits, total.value)
    milestone.value = reached !== null
    if (reached !== null) void notifyLimit(reached)
  } else {
    update({ count: incrementCount(count.value) })
    milestone.value = isMilestone(count.value, step.value)
    if (milestone.value) void notifyMilestone()
  }
  vibrate(milestone.value ? MILESTONE_VIBRATION : INCREMENT_VIBRATION)
}

function decrement() {
  milestone.value = false
  if (zikir.value) setTotal(Math.max(0, total.value - 1))
  else update({ count: decrementCount(count.value) })
  vibrate(DECREMENT_VIBRATION)
}

/** Each clears by itself; the reader has felt it and seen it by then. */
const TAG = 'wsb-tasbih-'
const CLEAR_AFTER = [5_000, 35_000]
let clearing: ReturnType<typeof setTimeout>[] = []
const clearNotifications = () => clearDeviceNotifications(TAG)

async function notify(title: string, body: string) {
  await clearNotifications()
  await showDeviceNotification(title, body, `${TAG}${Date.now()}`)
  clearing.forEach(clearTimeout)
  // They go on after the page is left; one that was missed is cleared on the way back.
  clearing = CLEAR_AFTER.map((wait) => setTimeout(clearNotifications, wait))
}

function notifyLimit(index: number) {
  const { limits = [], name = '' } = zikir.value ?? {}
  const next = limits[index + 1]
  return notify(
    `${limitName(index)} ${n(limits[index]?.target ?? 0)}`,
    next
      ? t('tasbih.next', { name: `${next.name} ${n(next.target)}` })
      : t('tasbih.finished', { name }),
  )
}

const notifyMilestone = () =>
  notify(
    t('tasbih.notifyTitle', { count: formatted.value }),
    t('tasbih.notifyBody', { count: formatted.value }),
  )

const notificationsSupported = ref(false)
const notificationsEnabled = ref(false)
const notificationsBlocked = ref(false)

async function enableNotifications() {
  notificationsEnabled.value = await requestDeviceNotifications()
  notificationsBlocked.value = notificationsSupported.value && !notificationsEnabled.value
}

function onVisible() {
  if (document.visibilityState === 'visible') void clearNotifications()
}

/** The reset key's sheet, for a zikir with more than one place to go back to. */
const choosing = ref(false)
const choices = computed(() =>
  zikir.value
    ? resetChoices(zikir.value.limits, total.value).map((choice) => ({
        ...choice,
        name: limitName(choice.index),
      }))
    : [],
)

function onReset() {
  if (choices.value.length > 1) {
    choosing.value = true
    return
  }
  // Nothing left to lose once complete.
  const running = !position.value?.complete && (zikir.value ? total.value : count.value) > 0
  const question = zikir.value ? 'tasbih.restartConfirm' : 'tasbih.resetConfirm'
  if (running && !window.confirm(t(question))) return
  goBack(0)
}

function goBack(to: number) {
  choosing.value = false
  milestone.value = false
  if (zikir.value) setTotal(to)
  else update({ count: 0 })
  vibrate(RESET_VIBRATION)
}

/** Taps on links and controls keep their own behaviour. */
function onPageClick(event: MouseEvent) {
  // The path is as it was at the tap: the menu button's own icon is gone by now.
  const own = 'a, button, input, select, textarea, .header-menu, dialog'
  if (event.composedPath().some((el) => el instanceof Element && el.matches(own))) return
  increment()
}

/** Space/Enter count from anywhere, matching the tap gesture. */
function onKeydown(event: KeyboardEvent) {
  if (event.repeat || event.defaultPrevented) return
  const target = event.target as HTMLElement | null
  // A tap leaves the focus on the switch, which would flip by itself.
  if (target?.closest('button, a, input:not(.tick), select, textarea, dialog')) return
  if (event.key !== ' ' && event.key !== 'Enter') return
  event.preventDefault()
  increment()
}

onMounted(() => {
  switched.value = ticksBySwitch()
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('visibilitychange', onVisible)
  void clearNotifications()
  notificationsSupported.value = deviceNotificationsSupported()
  notificationsEnabled.value = deviceNotificationsEnabled()
  notificationsBlocked.value =
    notificationsSupported.value && Notification.permission === 'denied'
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('visibilitychange', onVisible)
})

const { start: startGuide } = useGuide('tasbih', { ready: () => true })

useSeoMeta({
  title: () => t('tasbih.title'),
  description: () => t('tasbih.intro'),
})
</script>

<template>
  <div class="page" :class="{ switched }" @click="onPageClick">
    <!-- Behind the page, which lets taps through to it. The main key does the same
         for a keyboard or a screen reader. -->
    <input
      v-if="switched"
      v-bind="{ '^switch': '' }"
      type="checkbox"
      class="tick"
      tabindex="-1"
      aria-hidden="true"
      @click.stop
      @change="increment"
    />
    <main class="content">
      <PageHeader
        class="head"
        :title="t('tasbih.title')"
        :intro="t('tasbih.intro')"
      >
        <template #actions><GuideButton @click="startGuide" /></template>
      </PageHeader>

      <div class="choice" data-guide="tasbih-zikir" @click.stop>
        <select :value="zikir?.id ?? ''" :aria-label="t('tasbih.choose')" @change="choose">
          <option value="">{{ t('tasbih.free') }}</option>
          <option v-for="item in items" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
        <NuxtLink to="/my-zikir" class="manage">
          <Icon name="lucide:pencil" aria-hidden="true" />
          {{ t('zikir.title') }}
        </NuxtLink>
      </div>

      <div class="device-slot" data-guide="tasbih-count">
        <TasbihCounter
          :digits="digits"
          :beat="beat"
          :milestone="milestone"
          :label="t('tasbih.label', { count: formatted })"
          :increment-label="t('tasbih.increment')"
          :decrement-label="t('tasbih.decrement')"
          :reset-label="t('tasbih.reset')"
          @increment="increment"
          @decrement="decrement"
          @reset="onReset"
        />
      </div>

      <div v-if="zikir && position" class="zikir">
        <p class="count" role="status" aria-live="polite">
          <ZikirName :name="limitName(position.index)" />
        </p>
        <p class="where">
          {{ t('tasbih.of', { count: formatted, target: n(position.target) }) }}
          <template v-if="zikir.limits.length > 1">
            · {{ t('tasbih.part', { index: n(position.index + 1), total: n(zikir.limits.length) }) }}
          </template>
        </p>
        <!-- The same in a glance; the text above says it. -->
        <div v-if="zikir.limits.length > 1" class="parts" aria-hidden="true">
          <span
            v-for="(limit, index) in zikir.limits"
            :key="index"
            :style="{ flexGrow: limit.target }"
          >
            <i
              :style="{
                inlineSize: `${index < position.index ? 100 : index > position.index ? 0 : (position.count / limit.target) * 100}%`,
              }"
            />
          </span>
        </div>
      </div>
      <p v-else class="count" role="status" aria-live="polite">
        {{ t('tasbih.count', { count: formatted }) }}
      </p>
      <p v-if="saveFailed" class="hint" role="alert">{{ t('fasting.saveFailed') }}</p>
      <p v-if="position?.complete" class="done">
        <strong role="status">{{ t('tasbih.complete') }}</strong>
        <button type="button" class="again" @click.stop="goBack(0)">{{ t('tasbih.again') }}</button>
      </p>
      <div v-else class="milestone" :data-guide="zikir ? undefined : 'tasbih-step'">
        <label v-if="!zikir" class="step" @click.stop>
          <span>{{ t('tasbih.stepLabel') }}</span>
          <input
            type="number"
            inputmode="numeric"
            min="1"
            max="9999"
            step="1"
            :value="step"
            @change="onStepInput"
          />
        </label>
        <button
          v-if="notificationsSupported && !notificationsEnabled && !notificationsBlocked"
          type="button"
          class="again"
          @click.stop="enableNotifications"
        >
          {{ t('tasbih.enableNotifications') }}
        </button>
        <span v-else-if="notificationsBlocked" class="notify-note">{{ t('notification.blocked') }}</span>
        <span v-else-if="notificationsEnabled" class="notify-note">{{ t('tasbih.notificationsReady') }}</span>
      </div>
    </main>
    <ResetChoice
      :show="choosing"
      :choices="choices"
      @choose="goBack"
      @close="choosing = false"
    />
  </div>
</template>

<style scoped>
.page {
  position: relative;
  height: 100vh;
  height: 100dvh;
  display: flex;
  justify-content: center;
  padding: 0 calc(var(--space-5) + var(--safe-right))
    calc(var(--space-4) + var(--safe-bottom))
    calc(var(--space-5) + var(--safe-left));
  /* specs/web/spec.md — the whole counter fits without scrolling: the device
     takes the leftover height and the rest is fixed. */
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.tick {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  touch-action: manipulation;
}
.switched .content {
  position: relative;
  pointer-events: none;
}
.switched .head :deep(:is(a, button, .header-menu)),
.switched .choice,
.switched .step,
.switched .done button,
.switched .milestone button,
.switched :deep(.device-button:not(.increment)) {
  pointer-events: auto;
}
.switched :deep(.device-button.increment) {
  pointer-events: none;
}
.content {
  width: 100%;
  max-width: 32rem;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
}
.head,
.choice,
.zikir,
.done,
.count,
.hint,
.milestone {
  flex: none;
  width: 100%;
}
.head {
  text-align: start;
}
.count {
  text-align: center;
}
.hint {
  text-align: center;
}
/* The device is the only flexible row, so it shrinks on short screens instead
   of pushing the controls out of view. */
.device-slot {
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  display: grid;
  place-items: center;
  /* The slot is the measuring stick: 75cqh is exactly the width a 3:4 device
     can be at the slot's height. */
  container-type: size;
}
.choice {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  cursor: default;
}
.choice select {
  flex: 1;
  min-inline-size: 0;
  min-block-size: 2.75rem;
  padding-inline: var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
}
.manage {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding-inline: var(--space-3);
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
.zikir {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  overflow-wrap: anywhere;
}
.where {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
}
.parts {
  width: min(18rem, 100%);
  display: flex;
  gap: var(--space-1);
}
.parts span {
  flex-basis: 0;
  min-inline-size: 2px;
  block-size: 0.35rem;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--fg) 15%, transparent);
}
.parts i {
  display: block;
  block-size: 100%;
  background: var(--primary);
}
.done {
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}
.device-slot :deep(.tasbih-counter) {
  width: min(21rem, 78vw, 75cqh);
  height: auto;
}
.hint {
  margin: 0;
  font-size: var(--text-sm);
  opacity: 0.7;
}
.milestone {
  justify-content: center;
}
.count {
  margin: 0;
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}
.done,
.milestone {
  min-block-size: var(--control-h);
}
.milestone {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-3) var(--space-4);
}
.notify-note {
  color: var(--muted);
  font-size: var(--text-sm);
}
.step {
  cursor: default;
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  font-size: var(--text-sm);
}
.step input {
  width: 5rem;
  min-block-size: var(--control-h);
  padding: 0 var(--space-3);
  border: 1px solid color-mix(in srgb, var(--fg) 25%, transparent);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--surface-2) 80%, transparent);
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
}
.again {
  min-block-size: var(--control-h);
  padding: 0 var(--space-4);
  border: 1px solid color-mix(in srgb, var(--primary) 55%, transparent);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--primary) 15%, transparent);
  color: inherit;
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}
</style>
