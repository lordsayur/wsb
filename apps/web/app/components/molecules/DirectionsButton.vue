<template>
  <button type="button" class="open" :class="{ quiet }" aria-haspopup="dialog" @click="show">
    <Icon name="lucide:map-pin" aria-hidden="true" />
    {{ t('mosques.directions') }}
  </button>
  <!-- In the body: Home's page lends its own colours to what it holds. -->
  <Teleport v-if="open" to="body">
    <dialog
      ref="dialog"
      class="chooser"
      :aria-label="t('mosques.directionsWith')"
      @close="open = false"
      @click.self="dialog?.close()"
    >
      <Transition name="sheet" appear>
        <BottomSheet
          role="group"
          :label="t('mosques.directionsWith')"
          :close-label="t('action.close')"
          @close="dialog?.close()"
        >
          <h2>{{ t('mosques.directionsWith') }}</h2>
          <ul>
            <li v-for="link in links" :key="link.label">
              <a :href="link.href" target="_blank" rel="noopener noreferrer" @click="dialog?.close()">
                {{ link.label }}
                <Icon name="lucide:external-link" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </BottomSheet>
      </Transition>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: Directions, and the choice of map app.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BottomSheet from './BottomSheet.vue'
import { directionsLinks, type Destination } from '~/utils/mosques'

const props = defineProps<{ to: Destination; quiet?: boolean }>()

const { t } = useI18n()
const open = ref(false)
const dialog = ref<HTMLDialogElement | null>(null)

const links = computed(() =>
  directionsLinks(
    props.to,
    open.value && /Android/i.test(navigator.userAgent) ? t('mosques.otherApp') : undefined,
  ),
)

async function show() {
  open.value = true
  await nextTick()
  dialog.value?.showModal()
}
</script>

<style scoped>
.open {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--primary);
  color: var(--primary-fg);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}
.open.quiet {
  gap: var(--space-2);
  margin-block: calc(-1 * var(--space-3));
  padding: 0;
  background: none;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-text);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.chooser {
  padding: 0;
  border: 0;
  background: none;
}
.chooser::backdrop {
  background: rgb(0 0 0 / 35%);
}
h2 {
  margin: 0;
  font-size: var(--text-lg);
}
ul {
  margin: var(--space-3) 0 0;
  padding: 0;
  list-style: none;
}
li + li {
  border-block-start: 1px solid var(--border);
}
li a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-block-size: 3.25rem;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
}
li a:hover {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
li svg {
  color: var(--muted);
}
</style>
