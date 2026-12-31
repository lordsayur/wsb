<template>
  <fieldset :aria-describedby="`${id}-hours`">
    <legend>{{ t('mosques.add.hours') }}</legend>
    <div class="pair">
      <label class="field">
        <span>{{ t('admin.mosques.opens') }}</span>
        <input v-model="opens" type="time" />
      </label>
      <label class="field">
        <span>{{ t('admin.mosques.closes') }}</span>
        <input v-model="closes" type="time" />
      </label>
    </div>
    <p :id="`${id}-hours`" class="hint">{{ t('mosques.add.hoursHint') }}</p>
  </fieldset>
  <fieldset>
    <legend>{{ t('admin.mosques.ownedBy') }}</legend>
    <div class="actions">
      <label class="check">
        <input v-model="privatelyOwned" type="radio" :name="id" :value="false" />
        <span>{{ t('admin.mosques.ownerGovernment') }}</span>
      </label>
      <label class="check">
        <input v-model="privatelyOwned" type="radio" :name="id" :value="true" />
        <span>{{ t('admin.mosques.ownerPrivate') }}</span>
      </label>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: the opening hours and the owner of a mosque that is not
// listed yet. The form around it checks and sends them.
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

const opens = defineModel<string>('opens', { required: true })
const closes = defineModel<string>('closes', { required: true })
const privatelyOwned = defineModel<boolean>('privatelyOwned', { required: true })

const { t } = useI18n()
const id = useId()
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
fieldset {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-block-end: var(--space-2);
  padding: 0;
  font-weight: 600;
}
</style>
