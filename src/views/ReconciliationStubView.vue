<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()
const uid = computed(() => String(route.params.uid ?? ''))
</script>

<template>
  <main class="reconciliation-stub-view">
    <RouterLink class="reconciliation-stub-view__back" to="/">← Medication profile</RouterLink>
    <h1 class="reconciliation-stub-view__title">Reconciliation #{{ uid }}</h1>
    <p class="reconciliation-stub-view__hint">
      Prototype placeholder — a full reconciliation workspace would load here.
    </p>
  </main>
</template>

<style scoped>
.reconciliation-stub-view {
  padding: 1.5rem 1.25rem;
  max-width: 40rem;
}

.reconciliation-stub-view__back {
  display: inline-block;
  margin-bottom: 1rem;
  font-size: 0.875rem;
  color: #1976d2;
  text-decoration: underline;
}

.reconciliation-stub-view__title {
  margin: 0 0 0.5rem;
  font-size: 1.25rem;
  font-weight: 600;
  color: #111;
}

.reconciliation-stub-view__hint {
  margin: 0;
  font-size: 0.875rem;
  color: #5c5c5c;
  line-height: 1.5;
}
</style>
