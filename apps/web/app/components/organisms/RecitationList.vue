<template>
  <section>
    <h2>{{ title }}</h2>
    <p v-if="items.length === 0" class="empty">{{ empty }}</p>
    <ul v-else>
      <li v-for="item in items" :key="item.to">
        <NuxtLink :to="item.to">
          <span class="name" dir="auto">{{ item.name }}</span>
          <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/recitations/spec.md — organism: recitations to open, a reader's own or the app's.
defineProps<{ title: string; items: readonly { to: string; name: string }[]; empty?: string }>()
</script>

<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-lg);
}
.empty {
  margin: var(--space-3) 0 0;
  color: var(--muted);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li + li {
  border-block-start: 1px solid var(--border);
}
a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-block-size: 3.25rem;
  padding: var(--space-3) var(--space-2);
  border-radius: var(--radius-sm);
  color: var(--fg);
  font-weight: 600;
  text-decoration: none;
}
a:hover {
  background: var(--surface-alt);
}
.name {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.chevron {
  flex: none;
  color: var(--muted);
}
[dir='rtl'] .chevron {
  scale: -1 1;
}
</style>
