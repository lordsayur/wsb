// specs/personal-data/spec.md — when a connected device syncs: at the start, soon
// after an edit or at once on leaving, on coming back to the app and when the
// connection returns.
import { PERSONAL_EVENT, type PersonalChange } from '~/utils/personalStore'
import { cloudActivity, readCloud } from '~/utils/cloudState'

const AFTER_EDIT_MS = 3000
const AFTER_START_MS = 2000
/** Coming back again sooner than this is not worth another look. */
const AGAIN_MS = 5000

export default defineNuxtPlugin((nuxtApp) => {
  /** Set while a sync is waiting its turn. */
  let timer: ReturnType<typeof setTimeout> | undefined
  let cameBack = 0

  function now() {
    clearTimeout(timer)
    timer = undefined
    if (!readCloud()) return
    void import('~/utils/cloudSync')
      .then(({ syncNow }) => syncNow())
      // Offline it may not load; the next occasion tries again.
      .catch(() => (cloudActivity.value = 'idle'))
  }
  function soon(ms: number) {
    clearTimeout(timer)
    timer = setTimeout(now, ms)
  }

  nuxtApp.hook('app:mounted', () => soon(AFTER_START_MS))
  window.addEventListener('online', now)
  window.addEventListener(PERSONAL_EVENT, (event) => {
    if ((event as CustomEvent<PersonalChange>).detail.by !== 'reader' || !readCloud()) return
    cloudActivity.value = 'waiting'
    soon(AFTER_EDIT_MS)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // A phone may stop the app at any moment now; what is cut off goes on return.
      if (timer) now()
    } else if (Date.now() - cameBack > AGAIN_MS || readCloud()?.problem) {
      cameBack = Date.now()
      now()
    }
  })
})
