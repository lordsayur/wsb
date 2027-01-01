<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatDate, formatWeekday } from '@wsb/core'
import {
  ECLIPSE_BODIES,
  comingEclipse,
  eclipsesOf,
  isEclipseBody,
  type Eclipse,
  type EclipseBody,
} from '@wsb/core/eclipse'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import DistrictSelector from '~/components/molecules/DistrictSelector.vue'
import SourceNote from '~/components/molecules/SourceNote.vue'
import EclipseSimulator from '~/components/organisms/EclipseSimulator.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useGuide } from '~/composables/useGuide'
import { useSettings } from '~/composables/useSettings'
import {
  bruneiText,
  eclipseDate,
  kindText,
  optionText,
  type EclipseFormat,
} from '~/utils/eclipse'
import { parseDate, queryValue } from '~/utils/query'

// specs/eclipses/spec.md — `/eclipses`: one eclipse of the moon or the sun, in 3D and as
// Brunei sees it.
const NASA_URL = 'https://svs.gsfc.nasa.gov/4720'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { timeFormat } = useSettings()

const format = computed<EclipseFormat>(() => ({
  t: (key, params) => t(key, params ?? {}),
  locale: locale.value,
  timeFormat: timeFormat.value,
}))

// Working them all out takes a moment on a phone: the page paints first.
const coming = shallowRef<Eclipse | null>(null)
const ready = ref(false)
let gone = false
onMounted(() => {
  setTimeout(() => {
    if (gone) return
    coming.value = comingEclipse(new Date())
    ready.value = true
  }, 50)
})
onBeforeUnmount(() => (gone = true))

const body = computed<EclipseBody>(() => {
  const value = queryValue(route.query.body)
  return isEclipseBody(value) ? value : (coming.value?.body ?? 'moon')
})
const every = computed(() => (ready.value ? eclipsesOf(body.value) : []))
const asked = computed(() => {
  const date = parseDate(route.query.date)
  return every.value.find((item) => eclipseDate(item) === date)
})
/** Only those Brunei sees plainly, unless the reader or the address asks for another. */
const all = computed(() => route.query.all === '1' || Boolean(asked.value && !asked.value.brunei?.clear))
const list = computed(() => (all.value ? every.value : every.value.filter((item) => item.brunei?.clear)))
const next = computed(
  () => list.value.find(({ stages }) => stages.at(-1)!.at.getTime() > Date.now()) ?? list.value.at(-1),
)
const eclipse = computed(() => asked.value ?? next.value)

function show(change: { body?: EclipseBody; date?: string | null; all?: boolean }) {
  const { body: _, date: __, all: ___, ...query } = route.query
  const to = { body: body.value, date: queryValue(route.query.date), all: all.value, ...change }
  void router.replace({
    query: {
      ...query,
      ...(to.body === coming.value?.body ? {} : { body: to.body }),
      ...(to.date ? { date: to.date } : {}),
      ...(to.all ? { all: '1' } : {}),
    },
  })
}
const showOne = (item: Eclipse) =>
  show({ date: item === next.value ? null : eclipseDate(item) })
const place = computed(() => list.value.indexOf(eclipse.value!))
const step = (delta: number) => showOne(list.value[place.value + delta]!)
const chosen = computed({
  get: () => (eclipse.value ? eclipseDate(eclipse.value) : ''),
  set: (date) => showOne(every.value.find((item) => eclipseDate(item) === date)!),
})
function setAll(value: boolean) {
  const keep = value || eclipse.value?.brunei?.clear
  show({ all: value, date: keep ? chosen.value : null })
}

const longDate = (item: Eclipse) =>
  `${formatWeekday(eclipseDate(item), locale.value)}, ${formatDate(eclipseDate(item), locale.value)}`

const { start: startGuide } = useGuide('eclipse', { ready: () => Boolean(eclipse.value) })

useSeoMeta({ title: () => t('eclipse.title'), description: () => t('eclipse.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('eclipse.title')" :intro="t('eclipse.intro')">
      <template #actions><GuideButton @click="startGuide" /></template>
    </PageHeader>

    <div v-if="!eclipse" class="loading" role="status">
      <span class="visually-hidden">{{ t('state.loading') }}</span>
      <span class="skeleton short" aria-hidden="true" />
      <span class="skeleton" aria-hidden="true" />
      <span class="skeleton" aria-hidden="true" />
    </div>

    <template v-else>
      <div class="pickers" data-guide="eclipse-pick">
        <DistrictSelector
          class="bodies"
          :label="t('eclipse.body.label')"
          :model-value="body"
          :options="ECLIPSE_BODIES.map((value) => ({ value, label: t(`eclipse.body.${value}`) }))"
          @update:model-value="show({ body: $event as EclipseBody, date: null })"
        />
        <div class="steps">
          <button type="button" :aria-label="t('eclipse.prev')" :disabled="place <= 0" @click="step(-1)">
            <Icon name="lucide:chevron-left" aria-hidden="true" />
          </button>
          <select v-model="chosen" :aria-label="t('eclipse.pick')">
            <option v-for="item in list" :key="eclipseDate(item)" :value="eclipseDate(item)">
              {{ optionText(item, format) }}
            </option>
          </select>
          <button type="button" :aria-label="t('eclipse.next')" :disabled="place >= list.length - 1" @click="step(1)">
            <Icon name="lucide:chevron-right" aria-hidden="true" />
          </button>
        </div>
        <label class="check">
          <input type="checkbox" :checked="all" @change="setAll(($event.target as HTMLInputElement).checked)" />
          <span>{{ t('eclipse.all') }}</span>
        </label>
      </div>

      <section class="answer" aria-labelledby="eclipse-answer">
        <h2 id="eclipse-answer">{{ kindText(eclipse, format) }}</h2>
        <p class="muted">{{ longDate(eclipse) }}</p>
        <p>{{ bruneiText(eclipse, format) }}</p>
        <p v-if="body === 'sun'" class="safety">
          <Icon name="lucide:info" aria-hidden="true" />
          <span>{{ t('eclipse.safety') }}</span>
        </p>
      </section>

      <EclipseSimulator :eclipse="eclipse" :time-format="timeFormat" />

      <section class="notes">
        <h2>{{ t('eclipse.notes.title') }}</h2>
        <p>{{ t('eclipse.notes.umbra') }}</p>
        <p>{{ t('eclipse.notes.limits') }}</p>
      </section>

      <SourceNote :label="t('eclipse.source')" name="NASA" :url="NASA_URL" />
    </template>
  </PageShell>
</template>

<style scoped>
.loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.loading .skeleton {
  block-size: 12rem;
}
.loading .short {
  block-size: var(--control-h);
}
.pickers {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.bodies {
  flex: none;
  block-size: 2.75rem;
}
.steps {
  display: grid;
  grid-template-columns: 2.75rem 1fr 2.75rem;
  gap: var(--space-3);
}
.steps button {
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font-size: var(--text-xl);
  cursor: pointer;
}
.steps button:disabled {
  opacity: 0.4;
  cursor: default;
}
.steps button:dir(rtl) {
  scale: -1 1;
}
select {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-sm);
  color: var(--muted);
}
select {
  min-block-size: 2.75rem;
  inline-size: 100%;
  /* Not every browser centres the text of a taller box. */
  padding: calc((2.75rem - 1lh) / 2 - 1px) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: var(--text-md);
}
.check {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-block-size: 2.75rem;
  cursor: pointer;
}
.check input {
  inline-size: 1.25rem;
  block-size: 1.25rem;
  margin: 0;
  accent-color: var(--primary);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
p {
  margin: 0;
}
.answer,
.notes {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.answer h2 {
  font-size: var(--text-2xl);
  line-height: 1.2;
}
.muted {
  color: var(--muted);
}
.safety {
  display: flex;
  gap: var(--space-3);
  font-weight: 600;
}
.safety svg,
.safety .iconify {
  flex: none;
  margin-block-start: 0.2em;
}
.notes {
  font-size: var(--text-sm);
}
</style>
