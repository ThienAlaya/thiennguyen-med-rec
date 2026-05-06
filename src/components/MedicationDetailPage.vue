<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AcButton } from '@alayacare/alaya-design-system'
import ClientMedWorkspace from '@/components/ClientMedWorkspace.vue'
import { getMedicationById } from '@/data/medications'
import type { MedicationRow, MedicationStatus } from '@/types/medication'

const route = useRoute()
const router = useRouter()

const medId = computed(() => String(route.params.id ?? ''))

const med = computed(() => getMedicationById(medId.value))

const detailTab = ref<'information' | 'history'>('information')

watch(
  medId,
  () => {
    if (!getMedicationById(medId.value)) {
      void router.replace({ name: 'home-v1' })
    }
  },
  { immediate: true },
)

watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'history') {
      detailTab.value = 'history'
    } else {
      detailTab.value = 'information'
    }
  },
  { immediate: true },
)

function goBack() {
  void router.push({ name: 'home-v1' })
}

function formatRouteDisplay(route: string): string {
  if (route === 'Oral') return 'PO - Oral'
  if (route === 'Sublingual') return 'SL - Sublingual'
  if (route === 'Subcutaneous') return 'SQ - Subcutaneous'
  return route
}

function dosageFormPlural(form: string): string {
  const f = form.trim()
  if (/tablet/i.test(f)) return 'Tablet(s)'
  if (/capsule/i.test(f)) return 'Capsule(s)'
  if (/spray/i.test(f)) return 'Spray'
  return f
}

function quantityDisplay(row: MedicationRow): string {
  const plural = dosageFormPlural(row.dosageForm)
  const q = row.dosageQuantity
  if (/tab/i.test(q)) return q.replace(/tabs?/i, plural)
  if (/cap/i.test(q)) return q.replace(/caps?/i, plural)
  if (/spray/i.test(q)) return q
  return `${q} ${plural}`
}

function genericName(row: MedicationRow): string {
  return row.name.replace(/\s+\d+(\.\d+)?\s*mg$/i, '').trim() || row.name
}

function brandName(row: MedicationRow): string {
  return `AC ${genericName(row)}`
}

const headerTitle = computed(() => {
  const row = med.value
  if (!row) return ''
  const gen = genericName(row)
  const brand = brandName(row)
  const formP = dosageFormPlural(row.dosageForm)
  const freq =
    row.frequency.toLowerCase().includes('prn') && !row.frequency.toLowerCase().includes('pain')
      ? `${row.frequency} Pain`
      : row.frequency
  return `${gen} (${brand}), ${row.ingredientStrength} ${formP}, ${quantityDisplay(row)}, ${formatRouteDisplay(row.route)}, ${freq}`
})

function medStatusClass(status: MedicationStatus): string {
  switch (status) {
    case 'Active':
      return 'active'
    case 'Discontinued':
      return 'discontinued'
  }
}

function assistedLabel(adminType: string): string {
  if (adminType === 'PRN') return 'Assisted'
  if (adminType === 'Scheduled') return 'Assisted'
  return adminType
}

const auditStamp = '2024-04-29 10:15 am — Admin AlayaCare'
</script>

<template>
  <ClientMedWorkspace v-if="med">
    <section class="med-panel med-detail">
      <div class="med-detail__top">
        <AcButton
          icon="ph ph-arrow-left"
          class="p-button-text p-button-rounded med-detail__back"
          aria-label="Back to medication list"
          @click="goBack"
        />
        <div class="med-detail__heading">
          <div class="med-detail__title-row">
            <h2 class="med-detail__title">{{ headerTitle }}</h2>
            <span class="med-status" :class="`med-status--${medStatusClass(med.status)}`">
              {{ med.status }}
            </span>
          </div>
          <p class="med-detail__audit">
            <span>Created: {{ auditStamp }}</span>
            <span class="med-detail__audit-sep">·</span>
            <span>Updated: {{ auditStamp }}</span>
          </p>
        </div>
        <AcButton label="View monograph" class="p-button-outlined med-detail__monograph" />
      </div>

      <div class="med-detail__tabs" role="tablist" aria-label="Medication sections">
        <button
          type="button"
          role="tab"
          class="med-detail__tab"
          :class="{ 'med-detail__tab--active': detailTab === 'information' }"
          :aria-selected="detailTab === 'information'"
          @click="detailTab = 'information'"
        >
          Information
        </button>
        <button
          type="button"
          role="tab"
          class="med-detail__tab"
          :class="{ 'med-detail__tab--active': detailTab === 'history' }"
          :aria-selected="detailTab === 'history'"
          @click="detailTab = 'history'"
        >
          Administration History
        </button>
      </div>

      <div v-show="detailTab === 'information'" class="med-detail__panels">
        <article class="detail-card">
          <h3 class="detail-card__title">Medication and dosage</h3>
          <dl class="detail-dl">
            <div class="detail-dl__row">
              <dt>Generic/chemical name</dt>
              <dd>{{ genericName(med) }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Brand name</dt>
              <dd>{{ brandName(med) }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Ingredient strength</dt>
              <dd>{{ med.ingredientStrength }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Dosage form</dt>
              <dd>{{ dosageFormPlural(med.dosageForm) }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Route</dt>
              <dd>{{ formatRouteDisplay(med.route) }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Frequency</dt>
              <dd>{{ med.frequency }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>PRN reason</dt>
              <dd>{{ med.frequency.toLowerCase().includes('prn') ? 'Pain' : '—' }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Administration type</dt>
              <dd>{{ assistedLabel(med.administrationType) }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>High alert</dt>
              <dd>No</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Narcotic</dt>
              <dd>No</dd>
            </div>
          </dl>
        </article>

        <article class="detail-card">
          <h3 class="detail-card__title">Timing</h3>
          <dl class="detail-dl">
            <div class="detail-dl__row">
              <dt>Start date</dt>
              <dd>{{ med.startAt || '—' }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>End date</dt>
              <dd>{{ med.endAt || '—' }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Administration times</dt>
              <dd>—</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Days of the week</dt>
              <dd>—</dd>
            </div>
          </dl>
        </article>

        <article class="detail-card">
          <h3 class="detail-card__title">Orders</h3>
          <dl class="detail-dl">
            <div class="detail-dl__row">
              <dt>Ordering physician</dt>
              <dd>—</dd>
            </div>
          </dl>
        </article>

        <article class="detail-card detail-card--with-action">
          <div class="detail-card__head">
            <h3 class="detail-card__title">Discrepancy and reconciliation</h3>
            <AcButton icon="ph ph-pencil-simple" class="p-button-text p-button-sm" aria-label="Edit" />
          </div>
          <dl class="detail-dl">
            <div class="detail-dl__row">
              <dt>Last updated</dt>
              <dd>{{ auditStamp }}</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Reconciliation status</dt>
              <dd>—</dd>
            </div>
            <div class="detail-dl__row">
              <dt>Notes</dt>
              <dd>{{ med.comments || '—' }}</dd>
            </div>
          </dl>
        </article>
      </div>

      <div v-show="detailTab === 'history'" class="med-detail__empty-history">
        <p>No administration records for this medication (prototype).</p>
      </div>
    </section>
  </ClientMedWorkspace>
</template>

<style scoped>
.med-panel {
  --med-border: #e0e0e0;
  flex: 1;
  min-width: 0;
  padding: 1.25rem 1.25rem 2rem;
  background: #fff;
}

.med-detail__top {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.med-detail__back {
  flex-shrink: 0;
  margin-top: 0.15rem;
  color: #5a6570;
}

.med-detail__heading {
  flex: 1;
  min-width: 0;
}

.med-detail__title-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.med-detail__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.35;
  color: #111;
  flex: 1;
  min-width: 12rem;
}

.med-detail__audit {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: #5c5c5c;
}

.med-detail__audit-sep {
  margin: 0 0.35rem;
}

.med-detail__monograph {
  flex-shrink: 0;
  white-space: nowrap;
}

.med-detail__tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--med-border);
  margin-bottom: 1.25rem;
}

.med-detail__tab {
  appearance: none;
  border: none;
  background: transparent;
  padding: 0.65rem 1rem;
  font-size: 0.9375rem;
  color: #444;
  cursor: pointer;
  font-family: inherit;
  border-bottom: 3px solid transparent;
  margin-bottom: -1px;
}

.med-detail__tab:hover {
  color: #1565c0;
}

.med-detail__tab--active {
  color: #1976d2;
  font-weight: 600;
  border-bottom-color: #1976d2;
}

.med-detail__panels {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.detail-card {
  border: 1px solid var(--med-border);
  border-radius: 6px;
  padding: 1rem 1.25rem;
  background: #fafafa;
}

.detail-card--with-action .detail-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.detail-card__title {
  margin: 0 0 0.75rem;
  font-size: 0.9375rem;
  font-weight: 600;
  color: #1a1a1a;
}

.detail-card--with-action .detail-card__title {
  margin: 0;
}

.detail-dl {
  margin: 0;
}

.detail-dl__row {
  display: grid;
  grid-template-columns: minmax(10rem, 14rem) 1fr;
  gap: 0.5rem 1rem;
  padding: 0.4rem 0;
  border-bottom: 1px solid #ececec;
  font-size: 0.8125rem;
}

.detail-dl__row:last-child {
  border-bottom: none;
}

.detail-dl__row dt {
  margin: 0;
  color: #5c5c5c;
  font-weight: 500;
}

.detail-dl__row dd {
  margin: 0;
  color: #1a1a1a;
}

.med-detail__empty-history {
  padding: 2rem 1rem;
  text-align: center;
  color: #5c5c5c;
  font-size: 0.875rem;
  border: 1px dashed var(--med-border);
  border-radius: 6px;
}

.med-status {
  display: inline-block;
  padding: 0.3rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  font-family: inherit;
}

.med-status--active {
  background: #d8f5e8;
  color: #0d5c4d;
}

.med-status--discontinued {
  background: #e8eaee;
  color: #4b5563;
}

@media (max-width: 720px) {
  .detail-dl__row {
    grid-template-columns: 1fr;
  }

  .med-detail__top {
    flex-wrap: wrap;
  }

  .med-detail__monograph {
    width: 100%;
  }
}
</style>
