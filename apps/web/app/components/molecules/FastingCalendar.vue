<template>
  <div class="calendar" role="group" :aria-label="label">
    <span v-for="name in weekdays" :key="name" class="weekday" aria-hidden="true">
      {{ name }}
    </span>
    <button
      v-for="(cell, index) in cells"
      :key="cell.date"
      type="button"
      class="cell"
      :class="[cell.mark && `is-${cell.mark}`, { 'is-today': cell.date === today }]"
      :style="index === 0 ? { gridColumnStart: blanks + 1 } : undefined"
      :aria-label="cell.label"
      :aria-current="cell.date === today ? 'date' : undefined"
      :disabled="cell.disabled"
      @click="emit('pick', cell.date)"
    >
      <span>{{ cell.text }}</span>
      <small v-if="cell.sub" class="sub">{{ cell.sub }}</small>
      <Icon v-if="cell.mark" :name="MARK_ICONS[cell.mark]" class="mark" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/fasting/spec.md — molecule: a run of days in weeks, each one a button
// with its mark. It serves the repayment plan and the Ramadan log.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatWeekday } from '@wsb/core'
import { MARK_ICONS, WEEK_SAMPLE, leadingBlanks, type FastingCell } from '~/utils/fasting'

const props = defineProps<{ label: string; cells: FastingCell[]; today: string }>()
const emit = defineEmits<{ pick: [date: string] }>()

const { locale } = useI18n()
const weekdays = computed(() =>
  WEEK_SAMPLE.map((date) => formatWeekday(date, locale.value, 'short')),
)
const blanks = computed(() => (props.cells[0] ? leadingBlanks(props.cells[0].date) : 0))
</script>

<style scoped>
.calendar {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: var(--space-2);
}
.weekday {
  overflow: hidden;
  padding-block: var(--space-1);
  font-size: var(--text-xs);
  text-align: center;
  color: var(--muted);
}
.cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-inline-size: 0;
  min-block-size: 3.5rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: var(--surface-alt);
  color: var(--fg);
  font: inherit;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.cell:disabled {
  background: transparent;
  color: var(--muted);
  opacity: 0.6;
  cursor: default;
}
.is-today > span {
  font-weight: 800;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 0.25em;
}
.is-today > .sub {
  margin-block-start: var(--space-1);
}
.sub {
  font-size: var(--text-xs);
  white-space: nowrap;
}
.mark {
  font-size: 0.85rem;
}
.is-planned,
.is-due {
  border-color: var(--accent-text);
}
.is-ramadan:disabled {
  border-color: var(--accent-text);
  color: var(--accent-text);
  opacity: 1;
}
.is-done,
.is-fasted {
  background: var(--primary);
  color: var(--primary-fg);
}
.is-missed,
.is-blocked {
  border-color: var(--danger);
  background: transparent;
}
.is-missed .mark,
.is-blocked .mark {
  color: var(--danger);
}
</style>
