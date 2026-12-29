<template>
  <div class="question" role="group" :aria-label="`${question} ${detail}`">
    <component :is="heading ? 'h2' : 'p'" class="ask" :class="{ display: heading }">
      {{ question }}
    </component>
    <p class="detail">{{ detail }}</p>
    <div class="answers">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        @click="emit('update:modelValue', option.id)"
      >
        <Icon :name="option.icon" aria-hidden="true" />
        {{ option.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/fasting/spec.md — molecule: one question with two answers, for a day of
// Ramadan or a planned repayment.
export interface FastAnswer {
  id: string
  label: string
  icon: string
}

defineProps<{
  question: string
  detail: string
  options: FastAnswer[]
  /** The question leads the screen. */
  heading?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
</script>

<style scoped>
.question {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.ask,
.detail {
  margin: 0;
}
.ask {
  font-weight: 650;
}
.ask.display {
  font-size: min(var(--text-display), 8.4vw);
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
.ask.display:lang(ar),
.ask.display:lang(ms-Arab) {
  letter-spacing: 0;
}
.detail {
  color: var(--muted);
}
.answers {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
  padding-block-start: var(--space-4);
}
.answers button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  border: 1px solid var(--muted);
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
