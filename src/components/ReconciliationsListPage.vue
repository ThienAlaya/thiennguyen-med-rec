<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  AcButton,
  AcCalendar,
  AcColumn,
  AcDataTable,
  AcDropdown,
  AcInputSwitch,
  AcInputText,
  AcSplitButton,
} from '@alayacare/alaya-design-system'
import type { MenuItem } from 'primevue/menuitem'
import ClientMedWorkspace from '@/components/ClientMedWorkspace.vue'
import ReconciliationEditModal from '@/components/ReconciliationEditModal.vue'
import { getAllMedications } from '@/data/medications'
import {
  getReconciliationListRows,
  getReconciliationOverlayFromList,
  type ReconciliationEditSeed,
} from '@/data/reconciliations'
import type { MedicationRow } from '@/types/medication'
import type { ReconciliationListRow, ReconciliationListStatus } from '@/types/reconciliationList'

const router = useRouter()

const tableScrollHeight = 'calc(100vh - 380px)'

const searchQuery = ref('')
const filtersExpanded = ref(false)
const filterOverlayPanelStyle = { zIndex: 5000 }

type RecAppliedFilters = {
  status: ReconciliationListStatus | null
  createdFrom: Date | null
  receivedFrom: Date | null
  recipient: string | null
  /** When true, only rows with a resolved timestamp. */
  resolvedOnly: boolean
}

function emptyRecFilters(): RecAppliedFilters {
  return {
    status: null,
    createdFrom: null,
    receivedFrom: null,
    recipient: null,
    resolvedOnly: false,
  }
}

const appliedFilters = ref<RecAppliedFilters>(emptyRecFilters())
const draftFilters = ref<RecAppliedFilters>(emptyRecFilters())

const allRows = ref<ReconciliationListRow[]>([...getReconciliationListRows()])
const allMedications = ref<MedicationRow[]>([...getAllMedications()])

const editModalOpen = ref(false)
const editModalReconciliationId = ref(0)
const editModalListStatus = ref<ReconciliationListStatus>('sent')
const editModalMedications = ref<MedicationRow[]>([])
const editModalEditSeed = ref<ReconciliationEditSeed | null>(null)
const editModalKey = ref(0)
const editModalIsNewReconciliation = ref(false)
const editModalOpenInReadOnly = ref(false)

watch(editModalOpen, (open) => {
  if (!open) editModalOpenInReadOnly.value = false
})

const statusFilterOptions = computed(() => {
  const opts: { label: string; value: ReconciliationListStatus }[] = [
    { label: 'Sent', value: 'sent' },
    { label: 'Received', value: 'received' },
    { label: 'Active', value: 'active' },
    { label: 'Follow-Up Required', value: 'follow-up-required' },
    { label: 'Resolved', value: 'resolved' },
  ]
  return opts
})

const recipientFilterOptions = computed(() => {
  const names = new Set<string>()
  for (const r of allRows.value) {
    const n = r.recipientByName.trim()
    if (n) names.add(n)
  }
  return [...names].sort().map((name) => ({ label: name, value: name }))
})

const activeFilterCount = computed(() => {
  let n = 0
  const a = appliedFilters.value
  if (a.status != null) n += 1
  if (a.createdFrom != null) n += 1
  if (a.receivedFrom != null) n += 1
  if (a.recipient != null) n += 1
  if (a.resolvedOnly) n += 1
  return n
})

function cloneRecFilters(f: RecAppliedFilters): RecAppliedFilters {
  return {
    status: f.status,
    createdFrom: f.createdFrom ? new Date(f.createdFrom) : null,
    receivedFrom: f.receivedFrom ? new Date(f.receivedFrom) : null,
    recipient: f.recipient,
    resolvedOnly: f.resolvedOnly,
  }
}

function toggleFilterPanel() {
  filtersExpanded.value = !filtersExpanded.value
  if (filtersExpanded.value) {
    draftFilters.value = cloneRecFilters(appliedFilters.value)
  }
}

function applyFilterPanel() {
  appliedFilters.value = cloneRecFilters(draftFilters.value)
  filtersExpanded.value = false
}

function resetFilterPanel() {
  draftFilters.value = emptyRecFilters()
  appliedFilters.value = emptyRecFilters()
  filtersExpanded.value = false
}

function parseRowWhen(s: string): Date | null {
  const t = s?.trim()
  if (!t) return null
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? null : d
}

function dayStartMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function rowPassesAppliedFilters(r: ReconciliationListRow): boolean {
  const a = appliedFilters.value
  if (a.status != null && r.status !== a.status) return false
  if (a.createdFrom != null) {
    const rowD = parseRowWhen(r.createdWhen)
    if (!rowD || dayStartMs(rowD) < dayStartMs(a.createdFrom)) return false
  }
  if (a.receivedFrom != null) {
    const rowD = parseRowWhen(r.receivedWhen)
    if (!rowD || dayStartMs(rowD) < dayStartMs(a.receivedFrom)) return false
  }
  if (a.recipient != null) {
    if (r.recipientByName.trim() !== a.recipient) return false
  }
  if (a.resolvedOnly) {
    if (!r.resolvedWhen.trim()) return false
  }
  return true
}

function statusClass(status: ReconciliationListStatus): string {
  return status.replace(/-/g, '_')
}

function statusLabel(status: ReconciliationListStatus): string {
  switch (status) {
    case 'sent':
      return 'Sent'
    case 'received':
      return 'Received'
    case 'active':
      return 'Active'
    case 'follow-up-required':
      return 'Follow-Up Required'
    case 'resolved':
      return 'Resolved'
    default:
      return status
  }
}

function rowSearchText(r: ReconciliationListRow): string {
  return [
    String(r.id),
    statusLabel(r.status),
    r.createdWhen,
    r.createdByName,
    r.recipientWhen,
    r.recipientByName,
    r.receivedWhen,
    r.receivedByName,
    r.resolvedWhen,
    r.resolvedByName,
  ]
    .join(' ')
    .toLowerCase()
}

const filteredRows = computed(() => {
  let rows = allRows.value
  const q = searchQuery.value.trim().toLowerCase()
  if (q) rows = rows.filter((r) => rowSearchText(r).includes(q))
  rows = rows.filter((r) => rowPassesAppliedFilters(r))
  return rows
})

function isTimestampPersonEmpty(when: string, byName: string): boolean {
  return !when.trim() && !byName.trim()
}

function pushReconciliationEditModal(row: ReconciliationListRow, openInReadOnly: boolean) {
  editModalIsNewReconciliation.value = false
  editModalOpenInReadOnly.value = openInReadOnly
  const ctx = getReconciliationOverlayFromList(row.id, allMedications.value)
  editModalReconciliationId.value = row.id
  editModalListStatus.value = row.status
  editModalMedications.value = [...ctx.medications]
  editModalEditSeed.value = ctx.editSeed
  editModalKey.value += 1
  void nextTick(() => {
    editModalOpen.value = true
  })
}

function openReconciliationViewModal(row: ReconciliationListRow) {
  pushReconciliationEditModal(row, true)
}

function openReconciliationEditModal(row: ReconciliationListRow) {
  pushReconciliationEditModal(row, false)
}

function getRowMenuItems(row: ReconciliationListRow): MenuItem[] {
  return [
    { label: 'Edit', command: () => openReconciliationEditModal(row) },
    { label: 'Print', command: () => onRowMenuPrint(row) },
    { label: 'Link', command: () => onRowMenuLink(row) },
    { label: 'Remove', command: () => onRowMenuRemove(row) },
    { label: 'History', command: () => onRowMenuHistory(row) },
    { label: 'View\nMonograph', command: () => onRowMenuMonograph(row) },
  ]
}

function onRowMenuPrint(_row: ReconciliationListRow) {
  /* prototype */
}

function onRowMenuLink(_row: ReconciliationListRow) {
  /* prototype */
}

function onRowMenuRemove(_row: ReconciliationListRow) {
  /* prototype */
}

function onRowMenuHistory(row: ReconciliationListRow) {
  void router.push({ name: 'reconciliation-detail', params: { uid: String(row.id) } })
}

function onRowMenuMonograph(_row: ReconciliationListRow) {
  /* prototype */
}

function onNewReconciliation() {
  /* prototype */
}
</script>

<template>
  <ClientMedWorkspace fill-main>
    <section class="rec-panel rec-panel--table-host">
      <div class="rec-panel__top">
        <div class="rec-panel__head">
          <div class="rec-panel__head-left">
            <div class="rec-panel__title-row">
              <RouterLink class="rec-panel__back" to="/" aria-label="Back to medication profile">
                <span class="rec-panel__back-icon ph ph-arrow-left" aria-hidden="true" />
              </RouterLink>
              <h2 class="rec-panel__title">Reconciliations list</h2>
            </div>
          </div>
          <div class="rec-panel__toolbar">
            <AcButton
              label="Reconciliation"
              icon="ph ph-plus"
              class="rec-panel__new-btn"
              aria-label="New reconciliation"
              @click="onNewReconciliation"
            />
          </div>
        </div>

        <div class="rec-panel__filters">
          <div class="rec-panel__filters-left rec-panel__search-filter">
            <div class="search-field">
              <AcInputText
                v-model="searchQuery"
                placeholder="Search medications ..."
                icon="ph ph-magnifying-glass"
                icon-alignment="left"
                :hide-label="true"
                class="rec-search-input"
              />
            </div>
            <div class="filter-btn-wrap">
              <button
                type="button"
                class="filter-btn"
                :class="{ 'filter-btn--active': filtersExpanded || activeFilterCount > 0 }"
                aria-label="Filter"
                :aria-expanded="filtersExpanded"
                :aria-pressed="filtersExpanded"
                @click="toggleFilterPanel"
              >
                <span class="filter-btn__icon ph ph-funnel" aria-hidden="true" />
              </button>
              <span v-if="activeFilterCount > 0" class="filter-badge" aria-hidden="true">{{
                activeFilterCount
              }}</span>
            </div>
          </div>
        </div>

        <div v-show="filtersExpanded" class="rec-filter-panel">
          <div class="rec-filter-panel__grid">
            <AcDropdown
              v-model="draftFilters.status"
              label="Status"
              placeholder="Select status..."
              :options="statusFilterOptions"
              option-label="label"
              option-value="value"
              show-clear
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="rec-filter-panel__field"
            />
            <AcCalendar
              v-model="draftFilters.createdFrom"
              label="Created Date"
              placeholder="Select date..."
              date-format="yy/mm/dd"
              show-icon
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="rec-filter-panel__field"
            />
            <AcCalendar
              v-model="draftFilters.receivedFrom"
              label="Received Date"
              placeholder="Select date..."
              date-format="yy/mm/dd"
              show-icon
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="rec-filter-panel__field"
            />
            <AcDropdown
              v-model="draftFilters.recipient"
              label="Recipient"
              placeholder="Select recipient..."
              :options="recipientFilterOptions"
              option-label="label"
              option-value="value"
              show-clear
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="rec-filter-panel__field"
            />
            <div class="rec-filter-panel__toggle">
              <span id="rec-list-resolved-label" class="rec-filter-panel__toggle-label">Resolved</span>
              <AcInputSwitch v-model="draftFilters.resolvedOnly" aria-labelledby="rec-list-resolved-label" />
            </div>
          </div>
          <div class="rec-filter-panel__actions">
            <button type="button" class="rec-filter-panel__reset" @click="resetFilterPanel">Reset Filters</button>
            <AcButton label="Apply" @click="applyFilterPanel" />
          </div>
        </div>
      </div>

      <div class="table-card">
        <AcDataTable
          :value="filteredRows"
          data-key="id"
          sort-field="id"
          :sort-order="-1"
          paginator
          :rows="10"
          :rows-per-page-options="[10, 25, 50]"
          striped-rows
          scrollable
          :scroll-height="tableScrollHeight"
          class="rec-table"
          paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
          current-page-report-template="{first}-{last} of {totalRecords}"
        >
          <AcColumn field="id" header="Reconciliation ID" sortable style="min-width: 9rem">
            <template #body="{ data }">
              <span class="rec-id-text">{{ data.id }}</span>
            </template>
          </AcColumn>
          <AcColumn field="status" header="Status" sortable style="min-width: 11rem">
            <template #body="{ data }">
              <span class="rec-status" :class="`rec-status--${statusClass(data.status)}`">
                {{ statusLabel(data.status) }}
              </span>
            </template>
          </AcColumn>
          <AcColumn field="createdWhen" header="Created" sortable style="min-width: 17rem">
            <template #body="{ data }">
              <span class="rec-cell-composite">
                <span class="rec-cell-datetime">{{ data.createdWhen }}</span>
                <template v-if="data.createdByName">
                  <span class="rec-cell-sep">, </span>
                  <button type="button" class="rec-name-link">{{ data.createdByName }}</button>
                </template>
              </span>
            </template>
          </AcColumn>
          <AcColumn field="recipientWhen" header="Recipient" sortable style="min-width: 17rem">
            <template #body="{ data }">
              <span
                v-if="isTimestampPersonEmpty(data.recipientWhen, data.recipientByName)"
                class="rec-cell-empty"
                >-</span
              >
              <span v-else class="rec-cell-composite">
                <span class="rec-cell-datetime">{{ data.recipientWhen }}</span>
                <template v-if="data.recipientByName">
                  <span class="rec-cell-sep">, </span>
                  <button type="button" class="rec-name-link">{{ data.recipientByName }}</button>
                </template>
              </span>
            </template>
          </AcColumn>
          <AcColumn field="receivedWhen" header="Received" sortable style="min-width: 17rem">
            <template #body="{ data }">
              <span
                v-if="isTimestampPersonEmpty(data.receivedWhen, data.receivedByName)"
                class="rec-cell-empty"
                >-</span
              >
              <span v-else class="rec-cell-composite">
                <span class="rec-cell-datetime">{{ data.receivedWhen }}</span>
                <template v-if="data.receivedByName">
                  <span class="rec-cell-sep">, </span>
                  <button type="button" class="rec-name-link">{{ data.receivedByName }}</button>
                </template>
              </span>
            </template>
          </AcColumn>
          <AcColumn field="resolvedWhen" header="Resolved" sortable style="min-width: 17rem">
            <template #body="{ data }">
              <span
                v-if="isTimestampPersonEmpty(data.resolvedWhen, data.resolvedByName)"
                class="rec-cell-empty"
                >-</span
              >
              <span v-else class="rec-cell-composite">
                <span class="rec-cell-datetime">{{ data.resolvedWhen }}</span>
                <template v-if="data.resolvedByName">
                  <span class="rec-cell-sep">, </span>
                  <button type="button" class="rec-name-link">{{ data.resolvedByName }}</button>
                </template>
              </span>
            </template>
          </AcColumn>
          <AcColumn
            frozen
            align-frozen="right"
            header-style="width: 8.5rem; min-width: 8.5rem"
            body-style="width: 8.5rem; min-width: 8.5rem"
          >
            <template #header>
              <span class="rec-actions-th-wrap">
                <span class="rec-more-actions-th ph ph-dots-three-vertical" aria-hidden="true" />
                <span class="rec-sr-only">More actions</span>
              </span>
            </template>
            <template #body="{ data }">
              <div class="rec-view-cell">
                <AcSplitButton
                  label="View"
                  :model="getRowMenuItems(data)"
                  :pt="{ menu: { root: { class: 'rec-view-actions-menu' } } }"
                  menu-button-icon="ph ph-caret-down"
                  class="rec-view-split"
                  size="small"
                  @click="openReconciliationViewModal(data)"
                />
              </div>
            </template>
          </AcColumn>
        </AcDataTable>
      </div>
    </section>
  </ClientMedWorkspace>

  <ReconciliationEditModal
    :key="editModalKey"
    v-model="editModalOpen"
    :reconciliation-id="editModalReconciliationId"
    :list-status="editModalListStatus"
    :medications="editModalMedications"
    :edit-seed="editModalEditSeed"
    :is-new-reconciliation="editModalIsNewReconciliation"
    :open-in-read-only="editModalOpenInReadOnly"
  />
</template>

<style scoped>
.rec-panel {
  --rec-border: #e0e0e0;
  flex: 1;
  min-width: 0;
  padding: 1.25rem 1.25rem 2rem;
  background: #fff;
}

.rec-panel.rec-panel--table-host {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: 0.75rem;
  background: #f7f8fa;
}

.rec-panel--table-host .rec-panel__top {
  flex-shrink: 0;
}

.rec-panel--table-host .table-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
}

.rec-panel--table-host .rec-table {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.rec-panel--table-host .rec-table :deep(.p-datatable) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.rec-panel--table-host .rec-table :deep(.p-datatable-wrapper) {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto !important;
  scrollbar-gutter: stable;
}

.rec-panel--table-host .rec-table :deep(.p-datatable-thead > tr > th) {
  background: #fafafa;
  font-weight: 600;
  font-size: 0.8125rem;
  color: #6b7280;
  border-bottom: 1px solid #e5e7eb;
}

.rec-panel--table-host .rec-table :deep(.p-datatable-tbody > tr > td) {
  border-bottom: 1px solid #eef0f3;
  vertical-align: middle;
}

.rec-panel--table-host .rec-table :deep(.p-datatable > nav) {
  flex-shrink: 0;
  z-index: 3;
  background: #fafafa;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.06);
}

.rec-panel__top {
  margin: 0 -0.25rem 0.75rem;
  padding: 0 0.25rem 0.875rem;
  border-bottom: 1px solid #e4e7ec;
}

.rec-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.rec-panel__head-left {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.rec-panel__title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.rec-panel__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 8px;
  background: #fff;
  border: 1px solid #e0e0e0;
  color: #424242;
  text-decoration: none;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.rec-panel__back:hover {
  background: #fafafa;
  border-color: #cfcfcf;
  color: #212121;
}

.rec-panel__back-icon {
  font-size: 1.125rem;
  line-height: 1;
}

.rec-panel__title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: #111;
  line-height: 1.25;
}

.rec-panel__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.rec-panel__new-btn {
  font-weight: 600;
}

.rec-panel__new-btn :deep(.p-button) {
  background: #1976d2;
  border-color: #1976d2;
}

.rec-panel__new-btn :deep(.p-button:hover) {
  background: #1565c0;
  border-color: #1565c0;
}

.rec-panel__filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  padding: 0;
  margin-bottom: 0;
  border-bottom: none;
}

.rec-filter-panel {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  margin: 0 0 0.75rem;
  padding: 1rem 1rem 0.875rem;
  border-radius: 8px;
  background: #eceff2;
  border: 1px solid #d5dce3;
}

.rec-filter-panel__grid {
  display: grid;
  gap: 1rem 1.25rem;
  grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  align-items: flex-end;
}

.rec-filter-panel__field {
  min-width: 0;
}

.rec-filter-panel__field :deep(.acds-fieldwrapper),
.rec-filter-panel__field :deep(.p-calendar),
.rec-filter-panel__field :deep(.p-dropdown) {
  width: 100%;
}

.rec-filter-panel__toggle {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 2.75rem;
  padding-bottom: 0.15rem;
}

.rec-filter-panel__toggle-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
}

.rec-filter-panel__actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.75rem;
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid #d5dce3;
}

.rec-filter-panel__reset {
  padding: 0.35rem 0.5rem;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  color: #1976d2;
  cursor: pointer;
}

.rec-filter-panel__reset:hover {
  color: #1257a1;
  text-decoration: underline;
}

.rec-panel__filters-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}

.search-field {
  flex: 0 0 auto;
  min-width: 0;
  max-width: 100%;
}

.rec-search-input {
  display: block;
  width: 400px;
  max-width: 100%;
}

.rec-search-input :deep(.acds-fieldwrapper),
.rec-search-input :deep([class*='fieldwrapper']) {
  display: block;
  width: 100%;
}

.rec-search-input :deep(.p-input-icon-left),
.rec-search-input :deep(.p-inputwrapper),
.rec-search-input :deep(.p-inputtext),
.rec-search-input :deep(input) {
  width: 100%;
  box-sizing: border-box;
}

.filter-btn-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.filter-badge {
  position: absolute;
  top: -0.2rem;
  right: -0.15rem;
  min-width: 1.05rem;
  height: 1.05rem;
  padding: 0 0.28rem;
  border-radius: 9999px;
  background: #374151;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.05rem;
  text-align: center;
  box-sizing: border-box;
  pointer-events: none;
}

.filter-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  box-sizing: border-box;
  height: 2.5rem;
  min-width: 2.5rem;
  width: 2.5rem;
  padding: 0;
  border-radius: 10px;
  border: 1px solid #dce0e6;
  background: #f1f3f6;
  color: #475569;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.filter-btn:hover {
  background: #e8ecf1;
  border-color: #cfd6de;
}

.filter-btn--active {
  background: #eef1f5;
  border-color: #9eb0c0;
}

.filter-btn__icon {
  font-size: 1.125rem;
  line-height: 1;
  flex-shrink: 0;
}

.rec-id-text {
  font-weight: 500;
  color: inherit;
}

.rec-cell-empty {
  color: #9ca3af;
}

.rec-cell-composite {
  display: inline;
  line-height: 1.45;
}

.rec-cell-datetime {
  color: #374151;
}

.rec-cell-sep {
  color: #374151;
}

.rec-name-link {
  display: inline;
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: #1976d2;
  cursor: pointer;
  text-align: left;
  text-decoration: none;
}

.rec-name-link:hover {
  text-decoration: underline;
}

.rec-status {
  display: inline-block;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  border: 1px solid transparent;
}

.rec-status--sent {
  background: #ede9fe;
  color: #4c1d95;
  border-color: #ddd6fe;
}

.rec-status--received {
  background: #d1fae5;
  color: #065f46;
  border-color: #a7f3d0;
}

.rec-status--active {
  background: #e0f2fe;
  color: #0369a1;
  border-color: #bae6fd;
}

.rec-status--follow_up_required {
  background: #ffedd5;
  color: #c2410c;
  border-color: #fdba74;
}

.rec-status--resolved {
  background: #e2e8f0;
  color: #334155;
  border-color: #cbd5e1;
}

.rec-actions-th-wrap {
  position: relative;
  display: block;
  width: 100%;
  text-align: center;
}

.rec-more-actions-th {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-size: 1.125rem;
  line-height: 1;
  color: #6b7280;
}

.rec-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.rec-view-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 2.25rem;
}

/* Match reference: single light pill, "View" + chevron, centered in frozen column. */
.rec-view-cell :deep(.p-splitbutton) {
  display: inline-flex;
  width: auto;
  max-width: 100%;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: none;
}

.rec-view-cell :deep(.p-splitbutton .p-button) {
  background: #f1f3f5 !important;
  border: none !important;
  color: #374151 !important;
  font-weight: 500;
  font-size: 0.8125rem;
  box-shadow: none !important;
  min-height: 2.125rem;
}

.rec-view-cell :deep(.p-splitbutton .p-button:enabled:hover) {
  background: #e8eaed !important;
  color: #1f2937 !important;
}

.rec-view-cell :deep(.p-splitbutton .p-splitbutton-defaultbutton) {
  border-radius: 8px 0 0 8px !important;
  padding: 0.4rem 0.35rem 0.4rem 0.75rem !important;
}

.rec-view-cell :deep(.p-splitbutton .p-splitbutton-menubutton) {
  border-radius: 0 8px 8px 0 !important;
  border-left: 1px solid #dde1e6 !important;
  padding: 0.4rem 0.55rem 0.4rem 0.3rem !important;
}

.rec-view-cell :deep(.p-splitbutton .p-splitbutton-menubutton .p-button-icon) {
  font-size: 0.7rem;
  color: #4b5563 !important;
}

.rec-table :deep(.p-datatable-tbody > tr > td.p-frozen-column) {
  text-align: center;
  vertical-align: middle;
}
</style>

<style>
/* Unscoped: split-button overlay is portaled. */
.rec-view-actions-menu.p-tieredmenu .p-menuitem-text {
  white-space: pre-line;
}

.rec-view-actions-menu {
  min-width: 10rem;
}
</style>
