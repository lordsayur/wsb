// specs/mosques/spec.md — Admin: leaving with unsaved changes asks first. The page
// guards; each form in it says whether it holds any.
import { computed, inject, onBeforeUnmount, onMounted, provide, ref, watch, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'

type Route = ReturnType<typeof useRoute>
const UNSAVED: InjectionKey<Set<symbol>> = Symbol('wsb.unsaved')

/** `leaves` tells whether a new address of the same page takes the forms away. */
export function useUnsavedGuard(
  leaves: (to: Pick<Route, 'query'>, from: Pick<Route, 'query'>) => boolean,
) {
  const { t } = useI18n()
  const unsaved = new Set<symbol>()
  provide(UNSAVED, unsaved)
  const mayLeave = () => unsaved.size === 0 || window.confirm(t('admin.mosques.leave'))

  onBeforeRouteLeave(mayLeave)
  onBeforeRouteUpdate((to, from) => !leaves(to, from) || mayLeave())

  /** The browser words this one itself. */
  function onUnload(event: BeforeUnloadEvent) {
    if (unsaved.size) event.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload))

  /** All of it has just been saved. */
  return { clear: () => unsaved.clear() }
}

/** For a form: reports its unsaved changes, and knows when its own save is under way. */
export function useAdminForm(dirty: () => boolean, busy: () => boolean | undefined) {
  const unsaved = inject(UNSAVED, null)
  const id = Symbol('form')
  watch(dirty, (now) => (now ? unsaved?.add(id) : unsaved?.delete(id)), { immediate: true })
  onBeforeUnmount(() => unsaved?.delete(id))

  const sent = ref(false)
  watch(busy, (now) => {
    if (!now) sent.value = false
  })
  /** The page is busy with this form, not with another one. */
  const saving = computed({ get: () => sent.value && !!busy(), set: (now) => (sent.value = now) })
  return { saving }
}
