<template>
  <form class="editor" novalidate @submit.prevent="save">
    <label class="field">
      <span>{{ t('zikir.name') }}</span>
      <input
        ref="first"
        v-model="name"
        type="text"
        dir="auto"
        :class="{ arabic: isArabic(name) }"
        autocomplete="off"
        :maxlength="ZIKIR_NAME_MAX"
        :aria-invalid="failed && !name.trim()"
      />
    </label>

    <fieldset>
      <legend>{{ t('zikir.limits') }}</legend>
      <p class="muted">{{ t('zikir.limitsHint') }}</p>
      <ol class="limits">
        <li v-for="(limit, index) in limits" :key="limit.key" class="limit">
          <input
            v-model="limit.name"
            type="text"
            dir="auto"
            class="limit-name"
            :class="{ arabic: isArabic(limit.name) }"
            autocomplete="off"
            :maxlength="ZIKIR_NAME_MAX"
            :placeholder="t(limits.length === 1 ? 'zikir.optional' : 'zikir.name')"
            :aria-label="t('zikir.limitName', { index: n(index + 1) })"
            :aria-invalid="failed && limits.length > 1 && !limit.name.trim()"
          />
          <input
            v-model.number="limit.target"
            type="number"
            class="target"
            inputmode="numeric"
            min="1"
            :max="ZIKIR_TARGET_MAX"
            step="1"
            :aria-label="t('zikir.limitTarget', { index: n(index + 1) })"
            :aria-invalid="failed && !validTarget(limit.target)"
          />
          <span v-if="limits.length > 1" class="tools">
            <button type="button" :disabled="index === 0" :aria-label="t('zikir.up', { index: n(index + 1) })" @click="move(index, -1)">
              <Icon name="lucide:arrow-up" aria-hidden="true" />
            </button>
            <button type="button" :disabled="index === limits.length - 1" :aria-label="t('zikir.down', { index: n(index + 1) })" @click="move(index, 1)">
              <Icon name="lucide:arrow-down" aria-hidden="true" />
            </button>
            <button type="button" :aria-label="t('zikir.removeLimit', { index: n(index + 1) })" @click="limits.splice(index, 1)">
              <Icon name="lucide:x" aria-hidden="true" />
            </button>
          </span>
        </li>
      </ol>
      <button v-if="limits.length < ZIKIR_LIMITS_MAX" type="button" class="more" @click="addLimit">
        <Icon name="lucide:plus" aria-hidden="true" />
        {{ t('zikir.addLimit') }}
      </button>
    </fieldset>

    <p v-if="failed" role="alert" class="failed">
      {{ t('zikir.invalid', { max: n(ZIKIR_TARGET_MAX) }) }}
    </p>
    <p class="actions">
      <button type="submit" class="primary">{{ t('zikir.save') }}</button>
      <button type="button" @click="emit('cancel')">{{ t('data.cancel') }}</button>
    </p>
  </form>
</template>

<script setup lang="ts">
// specs/tasbih/spec.md — organism: one zikir's name and its limits, in order.
import { nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ZIKIR_LIMITS_MAX,
  ZIKIR_NAME_MAX,
  ZIKIR_TARGET_MAX,
  formatNumber,
  parseZikir,
  type Zikir,
} from '@wsb/core'
import { isArabic } from '~/utils/tasbih'

const props = defineProps<{
  /** The zikir to change; none for a new one. */
  zikir?: Zikir
}>()
const emit = defineEmits<{ save: [zikir: Zikir]; cancel: [] }>()

const { t, locale } = useI18n()
const n = (value: number) => formatNumber(value, locale.value)

let keys = 0
/** The target is empty text while its field is. */
const limitOf = (limitName: string, target: number | '') => ({ key: (keys += 1), name: limitName, target })
const name = ref(props.zikir?.name ?? '')
const limits = ref(
  props.zikir?.limits.map((limit) => limitOf(limit.name, limit.target)) ?? [limitOf('', 33)],
)
const failed = ref(false)
const first = ref<HTMLInputElement | null>(null)
// The keyboard would cover the limits of one being changed.
onMounted(() => {
  if (!props.zikir) first.value?.focus()
})

const validTarget = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= ZIKIR_TARGET_MAX

function move(index: number, by: 1 | -1) {
  const [limit] = limits.value.splice(index, 1)
  if (limit) limits.value.splice(index + by, 0, limit)
}

async function addLimit() {
  limits.value.push(limitOf('', 33))
  await nextTick()
  const fields = first.value?.form?.querySelectorAll<HTMLInputElement>('.limit-name')
  fields?.[fields.length - 1]?.focus()
}

function save() {
  const zikir = parseZikir({
    name: name.value,
    limits: limits.value.map((limit) => ({ name: limit.name, target: limit.target })),
  })
  failed.value = zikir === null
  if (zikir) emit('save', zikir)
}
</script>

<style scoped>
.editor,
fieldset {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
fieldset {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  gap: var(--space-4);
}
legend,
.field span {
  padding: 0;
  font-weight: 600;
}
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
p,
.limits {
  margin: 0;
}
.limits {
  padding: 0;
  list-style: none;
}
.limit {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding-block: var(--space-4);
}
.limit + .limit {
  border-block-start: 1px solid var(--border);
}
input {
  min-inline-size: 0;
  min-block-size: 2.75rem;
  padding-inline: var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  /* Under 16px an iPhone zooms in on the field. */
  font: inherit;
  font-size: var(--text-md);
}
input.arabic {
  font-family: 'Noto Naskh Arabic', system-ui, serif;
  font-size: 1.2rem;
}
input[aria-invalid='true'] {
  border-color: var(--danger);
}
.limit-name {
  flex: 1 1 10rem;
}
.target {
  inline-size: 6rem;
  font-variant-numeric: tabular-nums;
}
.tools {
  display: flex;
  margin-inline-start: auto;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  min-inline-size: 2.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
button:disabled {
  opacity: 0.35;
  cursor: default;
}
.tools button {
  border-color: transparent;
  background: none;
}
.more {
  align-self: flex-start;
  padding-inline: var(--space-5);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.actions button {
  padding-inline: var(--space-5);
}
.actions .primary {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
.muted {
  color: var(--muted);
  font-size: var(--text-sm);
}
.failed {
  color: var(--danger);
}
</style>
