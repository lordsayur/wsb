<template>
  <form class="form" @submit.prevent="save">
    <label class="field">
      <span>{{ t('admin.mosques.name') }}</span>
      <input v-model="form.name" type="text" :maxlength="NAME_MAX" required />
    </label>
    <div class="pair">
      <label class="field">
        <span>{{ t('mosques.type') }}</span>
        <select v-model="form.kind">
          <option v-for="kind in MOSQUE_KINDS" :key="kind" :value="kind">
            {{ t(`mosques.kind.${kind}`) }}
          </option>
        </select>
      </label>
      <label class="field">
        <span>{{ t('district.label') }}</span>
        <select v-model="form.district">
          <option v-for="district in MOSQUE_DISTRICTS" :key="district" :value="district">
            {{ t(`mosques.district.${district}`) }}
          </option>
        </select>
      </label>
    </div>
    <label class="field">
      <span>{{ t('admin.mosques.address') }}</span>
      <input v-model="form.address" type="text" :maxlength="ADDRESS_MAX" />
    </label>
    <label class="field">
      <span>{{ t('admin.mosques.position') }}</span>
      <input v-model="form.position" type="text" dir="ltr" placeholder="4.88942, 114.93920" />
      <span class="hint">{{ t('admin.mosques.positionHint') }}</span>
    </label>
    <PositionPicker v-model="pin" :district="form.district" :others="others" />
    <div class="here">
      <button type="button" class="button" :disabled="standing.locating.value" @click="standing.look">
        <Icon name="lucide:map-pin" aria-hidden="true" />
        {{ t(standing.locating.value ? 'mosques.locating' : 'admin.mosques.useHere') }}
      </button>
      <p v-if="hereNote" class="hint" role="status">{{ hereNote }}</p>
    </div>
    <a v-if="mapUrl" class="map" :href="mapUrl" target="_blank" rel="noopener noreferrer">
      {{ t('admin.mosques.checkMap') }}
    </a>
    <template v-if="adding">
      <HoursOwnerFields
        v-model:opens="form.opens"
        v-model:closes="form.closes"
        v-model:privately-owned="form.privatelyOwned"
      />
      <div v-if="withPhoto" class="suggested">
        <img v-if="photo" :src="photo" :alt="t('admin.mosques.photo')" />
        <label class="check">
          <input v-model="form.photo" type="checkbox" />
          <span>{{ t('admin.mosques.usePhoto') }}</span>
        </label>
      </div>
    </template>
    <label class="check">
      <input v-model="form.active" type="checkbox" aria-describedby="active-hint" />
      <span>{{ t('admin.mosques.active') }}</span>
    </label>
    <p id="active-hint" class="hint">{{ t('admin.mosques.activeHint') }}</p>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions stay">
      <button type="submit" class="button main" :disabled="busy">
        {{ t(saving ? 'admin.mosques.saving' : mosque && !adding ? 'admin.save' : 'admin.mosques.addMosque') }}
      </button>
    </div>
  </form>
</template>

<script lang="ts">
/** What a new mosque is given along with its details. */
export interface MosqueExtras {
  hours: HoursRow
  privatelyOwned: boolean
  /** Whether to take the photo that was suggested. */
  photo: boolean
}
type Draft = MosqueRow & Partial<HoursRow & { privately_owned: boolean }>
</script>

<script setup lang="ts">
// specs/mosques/spec.md — organism: what the main admins keep of a mosque.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MOSQUE_DISTRICTS, MOSQUE_KINDS } from '@wsb/core'
import { ADDRESS_MAX, NAME_MAX, isInBrunei, validateHours, validateMosque, type HoursRow, type MosqueRow } from '@wsb/data/mosques'
import { useStandingAt } from '~/composables/useStandingAt'
import { useAdminForm } from '~/composables/useUnsavedGuard'
import type { MapPoint } from '~/utils/mapStyle'
import { toPin } from '~/utils/pin'
import HoursOwnerFields from '../molecules/HoursOwnerFields.vue'
import PositionPicker from './PositionPicker.vue'

const props = defineProps<{
  /** Null for a new one with nothing filled in. */
  mosque: Draft | null
  /** It is not in the list yet. */
  adding?: boolean
  /** A photo was suggested with it, and a link to it once there is one. */
  withPhoto?: boolean
  photo?: string
  /** The other mosques, for the map to pin it on. */
  others?: MapPoint[]
  busy?: boolean
}>()
const emit = defineEmits<{ save: [mosque: MosqueRow, extras?: MosqueExtras] }>()

const { t } = useI18n()
const toForm = (mosque: Draft | null) => ({
  name: mosque?.name ?? '',
  kind: mosque?.kind ?? 'mosque',
  district: mosque?.district ?? 'bruneiMuara',
  address: mosque?.address ?? '',
  position: mosque?.lat == null || mosque.lng == null ? '' : `${mosque.lat}, ${mosque.lng}`,
  active: !mosque?.hidden,
  // The table keeps seconds; a time field does not want them.
  opens: mosque?.opens?.slice(0, 5) ?? '',
  closes: mosque?.closes?.slice(0, 5) ?? '',
  privatelyOwned: mosque?.privately_owned ?? false,
  photo: true,
})
const form = reactive(toForm(props.mosque))
const stored = computed(() => JSON.stringify(toForm(props.mosque)))
// Only when the mosque itself changed: saving its photo must not undo what is typed here.
watch(stored, () => Object.assign(form, toForm(props.mosque)))
const { saving } = useAdminForm(
  () => JSON.stringify(form) !== stored.value,
  () => props.busy,
)
const error = ref('')

/** "4.88942, 114.93920", the way a maps app copies it. */
const position = computed(() => {
  if (!form.position.trim()) return { lat: null, lng: null }
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(form.position)
  return { lat: match ? Number(match[1]) : Number.NaN, lng: match ? Number(match[2]) : Number.NaN }
})
const pin = computed({
  get: () => {
    const { lat, lng } = position.value
    return lat !== null && lng !== null && isInBrunei(lat, lng) ? { lat, lng } : null
  },
  set: (at) => (form.position = at ? `${at.lat}, ${at.lng}` : ''),
})
const mapUrl = computed(() => {
  const { lat, lng } = position.value
  return lat && lng ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : ''
})

function save() {
  const { name, kind, district, address, active, privatelyOwned, photo } = form
  const checked = validateMosque({ name, kind, district, address, hidden: !active, ...position.value })
  const hours = validateHours(form)
  const wrong = !checked.ok ? checked.error : props.adding && !hours.ok ? hours.error : ''
  error.value = wrong && t(`admin.mosques.invalid.${wrong.replace('Invalid ', '')}`)
  if (!checked.ok || wrong) return
  Object.assign(form, toForm({ ...checked.value, ...(hours.ok && hours.value), privately_owned: privatelyOwned }), { photo })
  saving.value = true
  if (props.adding && hours.ok) emit('save', checked.value, { hours: hours.value, privatelyOwned, photo })
  else emit('save', checked.value)
}

const standing = useStandingAt((at) => (pin.value = toPin(at)))
const hereNote = computed(
  () =>
    standing.problem.value ||
    (standing.accuracy.value && t('admin.mosques.accuracy', { metres: standing.accuracy.value })),
)
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.suggested img {
  display: block;
  inline-size: 100%;
  max-inline-size: 26rem;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-lg);
  object-fit: cover;
}
.here {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}
.here .button {
  gap: var(--space-2);
  padding-block: var(--space-2);
  text-align: start;
}
.map {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  min-block-size: 2.75rem;
  color: var(--accent-text);
  font-size: var(--text-sm);
}
</style>
