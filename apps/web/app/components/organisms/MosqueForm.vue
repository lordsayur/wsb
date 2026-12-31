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
    <div class="here">
      <button type="button" class="button" :disabled="locating" @click="useHere">
        <Icon name="lucide:map-pin" aria-hidden="true" />
        {{ t(locating ? 'mosques.locating' : 'admin.mosques.useHere') }}
      </button>
      <p v-if="hereNote" class="hint" role="status">{{ hereNote }}</p>
    </div>
    <a v-if="mapUrl" class="map" :href="mapUrl" target="_blank" rel="noopener noreferrer">
      {{ t('admin.mosques.checkMap') }}
    </a>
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

<script setup lang="ts">
// specs/mosques/spec.md — organism: what the main admins keep of a mosque.
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MOSQUE_DISTRICTS, MOSQUE_KINDS, formatNumber } from '@wsb/core'
import { ADDRESS_MAX, NAME_MAX, isInBrunei, validateMosque, type MosqueRow } from '@wsb/data/mosques'
import { useAdminForm } from '~/composables/useUnsavedGuard'

const props = defineProps<{
  /** Null for a new one with nothing filled in. */
  mosque: MosqueRow | null
  /** It is not in the list yet. */
  adding?: boolean
  busy?: boolean
}>()
const emit = defineEmits<{ save: [mosque: MosqueRow] }>()

const { t, locale } = useI18n()
const toForm = (mosque: MosqueRow | null) => ({
  name: mosque?.name ?? '',
  kind: mosque?.kind ?? 'mosque',
  district: mosque?.district ?? 'bruneiMuara',
  address: mosque?.address ?? '',
  position: mosque?.lat == null || mosque.lng == null ? '' : `${mosque.lat}, ${mosque.lng}`,
  active: !mosque?.hidden,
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
const mapUrl = computed(() => {
  const { lat, lng } = position.value
  return lat && lng ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : ''
})

function save() {
  const { name, kind, district, address, active } = form
  const checked = validateMosque({ name, kind, district, address, hidden: !active, ...position.value })
  error.value = checked.ok ? '' : t(`admin.mosques.invalid.${checked.error.replace('Invalid ', '')}`)
  if (!checked.ok) return
  Object.assign(form, toForm(checked.value))
  saving.value = true
  emit('save', checked.value)
}

// --- Standing at the mosque ---
const locating = ref(false)
const hereNote = ref('')
function useHere() {
  hereNote.value = ''
  if (!('geolocation' in navigator)) {
    hereNote.value = t('mosques.failed')
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    ({ coords: { latitude, longitude, accuracy } }) => {
      locating.value = false
      if (!isInBrunei(latitude, longitude)) {
        hereNote.value = t('admin.mosques.outside')
        return
      }
      // Five decimals are about a metre.
      form.position = [latitude, longitude].map((value) => Number(value.toFixed(5))).join(', ')
      hereNote.value = t('admin.mosques.accuracy', { metres: formatNumber(Math.ceil(accuracy), locale.value) })
    },
    (problem) => {
      locating.value = false
      hereNote.value = t(problem.code === problem.PERMISSION_DENIED ? 'mosques.denied' : 'mosques.failed')
    },
    { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
  )
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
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
