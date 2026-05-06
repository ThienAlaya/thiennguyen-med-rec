<script setup lang="ts">
import MedicationProfilePage from '@/components/MedicationProfilePage.vue'
</script>

<template>
  <main class="medication-profile-view">
    <MedicationProfilePage />
  </main>
</template>

<style scoped>
.medication-profile-view {
  margin: 0;
  padding: 0;
  /* Fixed viewport slice under the app shell so the table + paginator layout can pin
     the paginator and horizontal scroll to the visible area without page-level scroll. */
  height: calc(100vh - 60px);
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
