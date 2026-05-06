<script setup lang="ts">
import { AcAvatar, AcButton, AcTag } from '@alayacare/alaya-design-system'
import clientAvatarUrl from '@/assets/client-med-avatar.svg?url'

const careDeliveryNav = [
  'Tasks',
  'Progress Notes',
  'Visit Reports',
  'Signatures',
  'Vitals',
  'Medications',
  'Infusions',
  'Wounds',
] as const

const clientTabs = [
  'Overview',
  'Client Info',
  'Scheduling',
  'Care Management',
  'Care Delivery',
  'Accounting',
] as const

withDefaults(
  defineProps<{
    /** Highlights the Care Delivery sub-nav item (e.g. "Medications"). */
    activeCareItem?: (typeof careDeliveryNav)[number]
    /**
     * When true, the workspace fills the parent height and the main column can shrink
     * (min-height: 0) so nested flex + scroll regions (e.g. data tables) work correctly.
     */
    fillMain?: boolean
  }>(),
  { fillMain: false },
)
</script>

<template>
  <div class="med-page" :class="{ 'med-page--fill': fillMain }">
    <header class="client-header">
      <div class="client-header__main">
        <AcAvatar class="client-avatar" shape="circle" :image="clientAvatarUrl" />
        <div class="client-header__text">
          <div class="client-header__title-row">
            <h1 class="client-name">Grace (Star) Park</h1>
            <AcTag value="Active" severity="success" rounded class="client-status-tag" />
          </div>
          <p class="client-meta">
            Female • 74 yrs, 09-05-1950 • Prefers: English • America/Toronto • AlayaCare Health • AC000000024 •
            #102938891
          </p>
        </div>
        <div class="client-header__actions">
          <AcButton icon="ph ph-dots-three" class="p-button-text p-button-rounded" aria-label="More actions" />
          <AcButton label="Client Chart" icon="ph ph-file-text" class="p-button-outlined client-chart-btn" />
        </div>
      </div>
      <nav class="client-tabs" aria-label="Client sections">
        <button
          v-for="tab in clientTabs"
          :key="tab"
          type="button"
          class="client-tab"
          :class="{ 'client-tab--active': tab === 'Care Delivery' }"
        >
          {{ tab }}
        </button>
      </nav>
    </header>

    <div class="med-body">
      <aside class="subnav" aria-label="Care delivery">
        <ul class="subnav__list">
          <li v-for="item in careDeliveryNav" :key="item">
            <button
              type="button"
              class="subnav__link"
              :class="{ 'subnav__link--active': item === (activeCareItem ?? 'Medications') }"
            >
              {{ item }}
            </button>
          </li>
        </ul>
      </aside>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.med-page {
  --med-navy: #002147;
  --med-subnav-active-bg: #e3f2fd;
  --med-border: #e0e0e0;
  min-height: 100%;
  background: #fff;
  color: #1a1a1a;
}

.med-page--fill {
  height: 100%;
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.med-page--fill .med-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.client-header {
  border-bottom: 1px solid var(--med-border);
  background: #fff;
}

.client-header__main {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1rem 1.25rem 0.75rem 1.25rem;
}

.client-avatar {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
}

.client-avatar :deep(img) {
  object-fit: cover;
}

.client-header__text {
  flex: 1;
  min-width: 0;
}

.client-header__title-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.client-name {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  line-height: 1.2;
  color: #111;
}

.client-status-tag {
  font-weight: 600;
}

.client-meta {
  margin: 0.35rem 0 0;
  font-size: 0.8125rem;
  color: #5c5c5c;
  line-height: 1.45;
}

.client-header__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.client-chart-btn {
  border-radius: 6px;
}

.client-tabs {
  display: flex;
  gap: 0;
  padding: 0 1rem;
  border-top: 1px solid #f0f0f0;
}

.client-tab {
  appearance: none;
  border: none;
  background: transparent;
  padding: 0.75rem 1rem 0.65rem;
  font-size: 0.9375rem;
  color: #444;
  cursor: pointer;
  border-bottom: 3px solid transparent;
  margin-bottom: -1px;
  font-family: inherit;
}

.client-tab:hover {
  color: var(--med-navy);
}

.client-tab--active {
  color: #1976d2;
  font-weight: 600;
  border-bottom-color: #1976d2;
}

.med-body {
  display: flex;
  min-height: calc(100vh - 220px);
}

.subnav {
  width: 200px;
  flex-shrink: 0;
  border-right: 1px solid var(--med-border);
  background: #fafafa;
  padding: 0.5rem 0;
}

.subnav__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.subnav__link {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.65rem 1rem 0.65rem 1.25rem;
  border: none;
  background: transparent;
  font-size: 0.875rem;
  color: #333;
  cursor: pointer;
  font-family: inherit;
  border-left: 3px solid transparent;
}

.subnav__link:hover {
  background: #f0f0f0;
}

.subnav__link--active {
  background: var(--med-subnav-active-bg);
  color: #1565c0;
  font-weight: 600;
  border-left-color: #42a5f5;
}
</style>
