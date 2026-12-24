<template>
  <span hidden />
</template>

<script setup lang="ts">
// specs/web/spec.md — the home deck's one page. `/`, `/today` and `/week` are
// its addresses and the home layout draws the slides, so moving between them
// keeps everything mounted. `/` is the app's base URL, so Add to Home Screen
// saves it. Older links keep working: `/?view=month` and a bare `/?month=…` open
// the monthly table, `/?view=day` opens Today, and the district rides along.
function firstText(value: unknown): string | undefined {
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === 'string' ? text : undefined
}

definePageMeta({
  layout: 'home',
  key: 'home-deck',
  // One route, not aliases: the router ignores a move between aliases.
  path: '/:slide(today|week)?',
  middleware: [
    (to) => {
      if (to.path !== '/') return
      const district = firstText(to.query.district)
      const query: Record<string, string> = {}
      if (district) query.district = district

      const month = firstText(to.query.month)
      const view = firstText(to.query.view)
      // A bare `month` used to imply the month table, so honour it too.
      if (view === 'month' || (month && view !== 'day')) {
        if (month) query.month = month
        return navigateTo({ path: '/prayer-times', query }, { replace: true })
      }
      if (view === 'day') {
        return navigateTo({ path: '/today', query }, { replace: true })
      }
    },
  ],
})
</script>
