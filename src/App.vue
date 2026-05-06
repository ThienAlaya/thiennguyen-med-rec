<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, RouterLink, useRoute } from 'vue-router'
import { AcToast } from '@alayacare/alaya-design-system/dist/system/lib'
import AppTopBar from '@/components/AppTopBar.vue'
import AppSideBar from '@/components/AppSideBar.vue'

const route = useRoute()
const v1Active = computed(() => route.path === '/v1' || route.path === '/')
const v2Active = computed(() => route.path === '/v2')
</script>

<template>
  <AppTopBar />
  <AppSideBar />
  <main class="app-content">
    <RouterView />
  </main>
  <AcToast position="top-right" />
  <Teleport to="body">
    <nav class="proto-version-switch" aria-label="Prototype version">
      <RouterLink
        to="/v1"
        class="proto-version-switch__btn"
        :class="{ 'proto-version-switch__btn--active': v1Active }"
      >
        V1
      </RouterLink>
      <RouterLink
        to="/v2"
        class="proto-version-switch__btn"
        :class="{ 'proto-version-switch__btn--active': v2Active }"
      >
        V2
      </RouterLink>
    </nav>
  </Teleport>
</template>

<style>
html,
body {
  margin: 0;
  padding: 0;
}

#app {
  min-height: 100vh;
}
</style>

<style scoped>
.app-content {
  margin-left: 85px;
  margin-top: 60px;
  min-height: calc(100vh - 60px);
  overflow: auto;
}

@media only screen and (max-width: 1024px) {
  .app-content {
    margin-left: 0;
  }
}

/* Above shell (topbar 1000) and PrimeVue toasts (~12k); sit past fixed sidebar */
.proto-version-switch {
  position: fixed;
  z-index: 20000;
  left: max(16px, calc(85px + 12px));
  bottom: max(16px, env(safe-area-inset-bottom, 0px));
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 8px;
  border: 1px solid #d1d5db;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.15);
}

.proto-version-switch__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 600;
  font-family: 'Roboto Flex', 'Roboto', system-ui, sans-serif;
  color: #374151;
  text-decoration: none;
  background: transparent;
  cursor: pointer;
}

.proto-version-switch__btn:hover {
  background: #f3f4f6;
  color: #111827;
}

.proto-version-switch__btn--active {
  border-color: rgb(13, 44, 110);
  background: #fff;
  color: rgb(13, 44, 110);
}

@media only screen and (max-width: 1024px) {
  .proto-version-switch {
    left: 16px;
  }
}
</style>
