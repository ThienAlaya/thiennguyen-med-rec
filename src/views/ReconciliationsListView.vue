<script setup lang="ts">
import ReconciliationsListPage from '@/components/ReconciliationsListPage.vue'
</script>

<template>
  <main class="reconciliations-list-view">
    <ReconciliationsListPage />
  </main>
</template>

<style scoped>
.reconciliations-list-view {
  margin: 0;
  padding: 0;
  height: calc(100vh - 60px);
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
