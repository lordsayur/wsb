<template>
  <section>
    <h2 :id="id">{{ t('admin.mosques.ownedBy') }}</h2>
    <div role="radiogroup" :aria-labelledby="id" :aria-describedby="`${id}-hint`" class="actions">
      <label v-for="option in OPTIONS" :key="option.label" class="check">
        <input
          v-model="chosen"
          type="radio"
          :name="id"
          :value="option.value"
          :disabled="busy && chosen === privatelyOwned"
          @change="$emit('save', option.value)"
        />
        <span>{{ t(option.label) }}</span>
      </label>
    </div>
    <p :id="`${id}-hint`" class="hint">{{ t('admin.mosques.ownerHint') }}</p>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: whose a mosque is. A tap saves it.
import { ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ privatelyOwned: boolean; busy?: boolean }>()
defineEmits<{ save: [privatelyOwned: boolean] }>()

const { t } = useI18n()
const id = useId()
const OPTIONS = [
  { value: false, label: 'admin.mosques.ownerGovernment' },
  { value: true, label: 'admin.mosques.ownerPrivate' },
]
const chosen = ref(props.privatelyOwned)
// Once a save is over, what is stored: after a failed one, that is what it was.
watch([() => props.privatelyOwned, () => props.busy], () => {
  if (!props.busy) chosen.value = props.privatelyOwned
})
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
</style>
