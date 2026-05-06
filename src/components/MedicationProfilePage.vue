<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  AcButton,
  AcCalendar,
  AcColumn,
  AcDataTable,
  AcDialog,
  AcDropdown,
  AcInputSwitch,
  AcInputText,
  AcSplitButton,
  AcTextarea,
  useAcToast,
} from '@alayacare/alaya-design-system'
import type { MenuItem } from 'primevue/menuitem'
import type { BulkActionOption, BulkActionValue, MedicationRow, MedicationStatus } from '@/types/medication'
import { statusBlocksReconcile } from '@/types/medication'
import ClientMedWorkspace from '@/components/ClientMedWorkspace.vue'
import ReconciliationEditModal from '@/components/ReconciliationEditModal.vue'
import { getAllMedications } from '@/data/medications'
import {
  buildSyntheticReconciliationEditSeed,
  getReconciliationListRows,
  getReconciliationOverlayFromList,
  RECONCILIATION_LIST_TOTAL,
  type ReconciliationEditSeed,
} from '@/data/reconciliations'
import type { ReconciliationListStatus } from '@/types/reconciliationList'
import { useReconciliationDraftStore } from '@/stores/reconciliationDraft'

const router = useRouter()
const route = useRoute()
const toast = useAcToast()
const reconciliationDraft = useReconciliationDraftStore()

/** Fixed scroll viewport — VirtualScroller stays off (default) so horizontal scroll does not blank the grid. */
const tableScrollHeight = 'calc(100vh - 380px)'

const searchQuery = ref('')
const filtersExpanded = ref(false)

/** Calendar / dropdown panels above table chrome. */
const filterOverlayPanelStyle = { zIndex: 5000 }

type MedAppliedFilters = {
  status: MedicationStatus | null
  createdFrom: Date | null
  receivedFrom: Date | null
  /** When true, only medications tied to a reconciliation (# link). */
  resolvedOnly: boolean
}

function emptyAppliedFilters(): MedAppliedFilters {
  return {
    status: null,
    createdFrom: null,
    receivedFrom: null,
    resolvedOnly: false,
  }
}

const appliedFilters = ref<MedAppliedFilters>(emptyAppliedFilters())
const draftFilters = ref<MedAppliedFilters>(emptyAppliedFilters())
/** Prototype-only; does not affect the table until wired to real data. */
const recipientDraft = ref<string | null>(null)
const selectedMedications = ref<MedicationRow[]>([])
const bulkActionValue = ref<BulkActionValue | null>(null)
const editModalOpen = ref(false)
const editModalReconciliationId = ref(0)
const editModalListStatus = ref<ReconciliationListStatus>('sent')
const editModalMedications = ref<MedicationRow[]>([])
const editModalEditSeed = ref<ReconciliationEditSeed | null>(null)
const editModalKey = ref(0)
const editModalIsNewReconciliation = ref(false)
const editModalOpenInReadOnly = ref(false)

const notesEditDialogOpen = ref(false)
const notesEditDraft = ref('')
const notesEditMedicationId = ref<string | null>(null)
const notesDialogStyle = { width: 'min(32rem, calc(100vw - 2rem))' }
/** Above table overlays / split-button menus. */
const notesDialogBaseZIndex = 12500

/** Inline expand for comments in the medication table (per row id). */
const medCommentExpandedById = ref<Record<string, boolean>>({})

function resetMedCommentExpansion() {
  medCommentExpandedById.value = {}
}

function setMedCommentExpanded(medicationId: string, expanded: boolean) {
  if (expanded) {
    medCommentExpandedById.value = { ...medCommentExpandedById.value, [medicationId]: true }
  } else {
    const next = { ...medCommentExpandedById.value }
    delete next[medicationId]
    medCommentExpandedById.value = next
  }
}

function onMedProfileCommentSeeMoreClick(data: MedicationRow, e: MouseEvent) {
  e.preventDefault()
  e.stopPropagation()
  setMedCommentExpanded(data.id, true)
}

function onMedProfileCommentSeeLessClick(medicationId: string, e: MouseEvent) {
  e.preventDefault()
  e.stopPropagation()
  setMedCommentExpanded(medicationId, false)
}

const hasMedicationSelection = computed(() => selectedMedications.value.length > 0)

const isProfileV2 = computed(() => route.name === 'home-v2')

/** V2 only: bulk “Reconcile” opens this strip instead of the full-screen modal. */
const v2InlineReconcileOpen = ref(false)

const v2DiscrepancyOptions = [
  { label: 'Change in formulation', value: 'change-formulation' },
  { label: 'Dose different', value: 'dose-different' },
  { label: 'Frequency different', value: 'frequency-different' },
  { label: 'Route different', value: 'route-different' },
  { label: 'Formulation incorrect or omitted', value: 'formulation' },
  { label: 'Drug interaction', value: 'drug-interaction' },
  { label: 'Duplicate of medication', value: 'duplicate' },
  { label: 'None', value: 'none' },
] as const

const v2ActionOptions: { label: string; value: MedicationStatus }[] = [
  { label: 'Active', value: 'Active' },
  { label: 'Discontinued', value: 'Discontinued' },
]

const v2DiscrepancyType = ref<string>('change-formulation')
const v2ActionTaken = ref<MedicationStatus>('Active')
const v2DateDiscontinued = ref<Date | null>(null)
const v2ReconcileComment = ref(
  'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia',
)

const reconcileBlockedHint =
  "You can't reconcile discontinued medications — only Active medications can be reconciled."

/** Reconcile / 485 unavailable when any selected row is discontinued. */
const bulkActionOptions = computed((): BulkActionOption[] => {
  const sel = selectedMedications.value
  if (sel.length === 0) return []
  const anyBlocked = sel.some((r) => statusBlocksReconcile(r.status))
  return [
    {
      label: 'Reconcile',
      value: 'reconcile',
      disabled: anyBlocked,
      hint: anyBlocked ? reconcileBlockedHint : undefined,
    },
    { label: 'Change Status', value: 'change-status', disabled: false },
    {
      label: 'Set 485 Status to Ongoing',
      value: '485-ongoing',
      disabled: anyBlocked,
    },
  ]
})

watch(
  () => [selectedMedications.value, bulkActionOptions.value] as const,
  () => {
    if (selectedMedications.value.length === 0) {
      bulkActionValue.value = null
      return
    }
    if (bulkActionValue.value == null) return
    const opt = bulkActionOptions.value.find((o) => o.value === bulkActionValue.value)
    if (!opt || opt.disabled) {
      bulkActionValue.value = null
    }
  },
  { deep: true },
)

function clearMedicationSelection() {
  selectedMedications.value = []
  v2InlineReconcileOpen.value = false
  resetMedCommentExpansion()
}

watch(
  () => route.name,
  () => {
    v2InlineReconcileOpen.value = false
    resetMedCommentExpansion()
  },
)

watch(editModalOpen, (open) => {
  if (!open) editModalOpenInReadOnly.value = false
})

/** New reconciliation draft from medication profile (single selection or bulk). */
function openNewReconciliationEditModal(medications: MedicationRow[]) {
  if (medications.length === 0) return
  editModalIsNewReconciliation.value = true
  editModalOpenInReadOnly.value = false
  const uid = reconciliationDraft.takeNextReconciliationNumber()
  const editSeed = buildSyntheticReconciliationEditSeed(
    uid,
    medications.map((m) => m.id),
  )
  editModalReconciliationId.value = uid
  editModalListStatus.value = 'sent'
  editModalMedications.value = [...medications]
  editModalEditSeed.value = editSeed
  editModalKey.value += 1
  void nextTick(() => {
    editModalOpen.value = true
  })
}

function onReconciliationEditSaved() {
  void router.push({ name: 'reconciliations-list' })
}

/** Same payload as reconciliations list "View": read-only `ReconciliationEditModal`. */
function listStatusForReconciliationUid(uid: number, seed: ReconciliationEditSeed): ReconciliationListStatus {
  const fromList = getReconciliationListRows().find((r) => r.id === uid)
  if (fromList) return fromList.status
  const allowed: ReconciliationListStatus[] = [
    'sent',
    'received',
    'active',
    'follow-up-required',
    'resolved',
  ]
  const w = seed.workflowStatus
  return allowed.includes(w as ReconciliationListStatus) ? (w as ReconciliationListStatus) : 'sent'
}

function openReconciliationOverlay(row: MedicationRow) {
  const uid = row.reconciliationUid
  if (uid == null) return
  const ctx = getReconciliationOverlayFromList(uid, allMedications.value)
  editModalIsNewReconciliation.value = false
  editModalOpenInReadOnly.value = true
  editModalReconciliationId.value = uid
  editModalListStatus.value = listStatusForReconciliationUid(uid, ctx.editSeed)
  editModalMedications.value = [...ctx.medications]
  editModalEditSeed.value = ctx.editSeed
  editModalKey.value += 1
  void nextTick(() => {
    editModalOpen.value = true
  })
}

function openV2InlineReconcileForm() {
  v2DiscrepancyType.value = 'change-formulation'
  v2ActionTaken.value = 'Active'
  v2DateDiscontinued.value = null
  v2ReconcileComment.value =
    'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia'
  v2InlineReconcileOpen.value = true
}

/** Same V2 path as bulk “Reconcile”: validate selection, then open the inline strip. */
function runV2BulkReconcileFromCurrentSelection() {
  const sel = selectedMedications.value
  if (sel.length === 0) {
    toast.add({
      severity: 'warn',
      summary: 'Select medications',
      detail: 'Choose at least one medication before reconciling.',
      life: 4000,
      closable: true,
    })
    return
  }
  if (sel.some((r) => statusBlocksReconcile(r.status))) {
    toast.add({
      severity: 'warn',
      summary: 'Cannot reconcile',
      detail: reconcileBlockedHint,
      life: 5000,
      closable: true,
    })
    return
  }
  openV2InlineReconcileForm()
}

function submitV2InlineReconcile() {
  if (selectedMedications.value.length === 0) {
    toast.add({
      severity: 'warn',
      summary: 'Select medications',
      detail: 'Choose at least one medication in the Medications field.',
      life: 4000,
      closable: true,
    })
    return
  }
  if (v2ActionTaken.value === 'Discontinued' && !v2DateDiscontinued.value) {
    toast.add({
      severity: 'warn',
      summary: 'Date discontinued required',
      detail: 'Choose a discontinued date when Action is Discontinued.',
      life: 4000,
      closable: true,
    })
    return
  }
  toast.add({
    severity: 'success',
    summary: 'Reconciliation saved (prototype)',
    life: 4000,
    closable: true,
  })
  v2InlineReconcileOpen.value = false
  selectedMedications.value = []
}

function onBulkActionChosen(value: BulkActionValue | null) {
  if (value == null) return
  const sel = selectedMedications.value
  const opt = bulkActionOptions.value.find((o) => o.value === value)
  if (!opt || opt.disabled) return
  switch (value) {
    case 'reconcile':
      if (isProfileV2.value) {
        runV2BulkReconcileFromCurrentSelection()
      } else {
        openNewReconciliationEditModal(sel)
      }
      break
    case 'change-status':
      // Prototype: would open change status for `sel`.
      break
    case '485-ongoing':
      // Prototype: would set 485 status to ongoing for `sel`.
      break
  }
  void nextTick(() => {
    bulkActionValue.value = null
  })
}

const allMedications = ref<MedicationRow[]>([...getAllMedications()])

const reconciliationListTotal = RECONCILIATION_LIST_TOTAL

const statusFilterOptions: { label: string; value: MedicationStatus }[] = [
  { label: 'Active', value: 'Active' },
  { label: 'Discontinued', value: 'Discontinued' },
]

const recipientFilterOptions = [
  { label: 'Lee Lynch', value: 'lee' },
  { label: 'John Smith', value: 'john' },
]

const activeFilterCount = computed(() => {
  let n = 0
  const a = appliedFilters.value
  if (a.status != null) n += 1
  if (a.createdFrom != null) n += 1
  if (a.receivedFrom != null) n += 1
  if (a.resolvedOnly) n += 1
  return n
})

function cloneMedFilters(f: MedAppliedFilters): MedAppliedFilters {
  return {
    status: f.status,
    createdFrom: f.createdFrom ? new Date(f.createdFrom) : null,
    receivedFrom: f.receivedFrom ? new Date(f.receivedFrom) : null,
    resolvedOnly: f.resolvedOnly,
  }
}

function toggleFilterPanel() {
  filtersExpanded.value = !filtersExpanded.value
  if (filtersExpanded.value) {
    draftFilters.value = cloneMedFilters(appliedFilters.value)
  }
}

function applyFilterPanel() {
  appliedFilters.value = cloneMedFilters(draftFilters.value)
  filtersExpanded.value = false
}

function resetFilterPanel() {
  draftFilters.value = emptyAppliedFilters()
  appliedFilters.value = emptyAppliedFilters()
  recipientDraft.value = null
  filtersExpanded.value = false
}

function parseMedDateString(s: string): Date | null {
  const t = s?.trim()
  if (!t) return null
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? null : d
}

function dayStartMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function medPassesAppliedFilters(row: MedicationRow): boolean {
  const a = appliedFilters.value
  if (a.status != null && row.status !== a.status) return false
  if (a.createdFrom != null) {
    const rowStart = parseMedDateString(row.startAt)
    if (!rowStart || dayStartMs(rowStart) < dayStartMs(a.createdFrom)) return false
  }
  if (a.receivedFrom != null) {
    const rowEnd = parseMedDateString(row.endAt)
    if (!rowEnd || dayStartMs(rowEnd) < dayStartMs(a.receivedFrom)) return false
  }
  if (a.resolvedOnly && row.reconciliationUid == null) return false
  return true
}

function goToReconciliationsList() {
  void router.push({ name: 'reconciliations-list' })
}

const filteredMedications = computed(() => {
  let rows = allMedications.value
  const q = searchQuery.value.trim().toLowerCase()
  if (q) rows = rows.filter((m) => m.name.toLowerCase().includes(q))
  rows = rows.filter((m) => medPassesAppliedFilters(m))
  return rows
})

/** V2 + inline reconcile: selected rows first so they stay easy to spot. */
const tableMedicationsForDisplay = computed(() => {
  const rows = filteredMedications.value
  if (!isProfileV2.value || !v2InlineReconcileOpen.value) return rows
  const selIds = new Set(selectedMedications.value.map((r) => r.id))
  const selected: MedicationRow[] = []
  const rest: MedicationRow[] = []
  for (const r of rows) {
    if (selIds.has(r.id)) selected.push(r)
    else rest.push(r)
  }
  return [...selected, ...rest]
})

function medStatusClass(status: MedicationStatus): string {
  switch (status) {
    case 'Active':
      return 'active'
    case 'Discontinued':
      return 'discontinued'
  }
}

function getViewMenuItems(row: MedicationRow): MenuItem[] {
  const alreadyReconciled = row.reconciliationUid != null
  const reconcileDisabled = alreadyReconciled || statusBlocksReconcile(row.status)
  return [
    { label: 'Link', command: () => onViewMenuLink(row) },
    { label: 'Print', command: () => onViewMenuPrint(row) },
    { label: 'Edit notes', command: () => openNotesEditor(row) },
    {
      label: 'Reconcile',
      disabled: reconcileDisabled,
      command: () => onViewMenuReconcile(row),
    },
    { label: 'History', command: () => onViewMenuHistory(row) },
    { label: 'View\nMonograph', command: () => onViewMenuMonograph(row) },
  ]
}

function onViewMenuLink(_row: MedicationRow) {
  /* prototype */
}

function onViewMenuPrint(_row: MedicationRow) {
  /* prototype */
}

function onViewMenuReconcile(row: MedicationRow) {
  if (isProfileV2.value) {
    selectedMedications.value = [row]
    void nextTick(() => {
      runV2BulkReconcileFromCurrentSelection()
      bulkActionValue.value = null
    })
    return
  }
  openNewReconciliationEditModal([row])
}

function onViewMenuHistory(row: MedicationRow) {
  void router.push({ name: 'medication-detail', params: { id: row.id }, query: { tab: 'history' } })
}

function onViewMenuMonograph(_row: MedicationRow) {
  /* prototype */
}

function onViewPrimary(row: MedicationRow) {
  void router.push({ name: 'medication-detail', params: { id: row.id } })
}

function commentPreviewLabel(comments: string | undefined): string {
  const t = comments?.trim()
  return t && t.length > 0 ? t : '—'
}

function openNotesEditor(row: MedicationRow) {
  notesEditMedicationId.value = row.id
  notesEditDraft.value = row.comments?.trim() ?? ''
  notesEditDialogOpen.value = true
}

function saveNotesEdit() {
  const id = notesEditMedicationId.value
  let saved = false
  if (id) {
    const row = allMedications.value.find((m) => m.id === id)
    if (row) {
      row.comments = notesEditDraft.value.trim()
      saved = true
    }
    setMedCommentExpanded(id, false)
  }
  notesEditDialogOpen.value = false
  if (saved) {
    toast.add({
      severity: 'success',
      summary: 'Notes saved',
      life: 3500,
      closable: true,
    })
  }
}

function cancelNotesEdit() {
  notesEditDialogOpen.value = false
}

watch(notesEditDialogOpen, (open) => {
  if (!open) {
    const id = notesEditMedicationId.value
    if (id) setMedCommentExpanded(id, false)
    notesEditMedicationId.value = null
    notesEditDraft.value = ''
  }
})
</script>

<template>
  <ClientMedWorkspace fill-main>
    <section class="med-panel med-panel--table-host">
        <div class="med-panel__head">
          <h2 class="med-panel__title">Medication Profile</h2>
          <div class="med-panel__toolbar">
            <div class="med-toolbar__pair-group" role="presentation">
              <AcButton
                class="p-button-secondary med-toolbar__btn med-toolbar__btn--toolbar-pair med-toolbar__btn--reconcile"
                :aria-label="`View reconciliation list, ${reconciliationListTotal} total`"
                @click="goToReconciliationsList"
              >
                <span class="med-toolbar__reconcile-inner">
                  <span class="med-toolbar__reconcile-label">View reconciliation</span>
                  <span class="med-toolbar__reconcile-count" aria-hidden="true">{{ reconciliationListTotal }}</span>
                </span>
              </AcButton>
              <AcButton label="Administration" class="p-button-secondary med-toolbar__btn med-toolbar__btn--toolbar-pair" />
            </div>
            <AcButton label="Medication" icon="ph ph-plus" class="med-toolbar__btn med-toolbar__btn--add add-med-btn" aria-label="Add medication" />
          </div>
        </div>

        <div
          class="med-panel__filters"
          :class="{
            'med-panel__filters--bulk':
              hasMedicationSelection || (isProfileV2 && v2InlineReconcileOpen),
          }"
        >
          <div class="med-panel__filters-row">
            <div class="med-panel__filters-left med-panel__search-filter">
              <div class="search-field">
                <AcInputText
                  v-model="searchQuery"
                  placeholder="Search medications ..."
                  icon="ph ph-magnifying-glass"
                  icon-alignment="left"
                  :hide-label="true"
                />
              </div>
              <div class="filter-btn-wrap">
                <AcButton
                  icon="ph ph-funnel"
                  class="filter-btn"
                  aria-label="Filter"
                  :aria-expanded="filtersExpanded"
                  :class="{ 'filter-btn--active': filtersExpanded || activeFilterCount > 0 }"
                  @click="toggleFilterPanel"
                />
                <span v-if="activeFilterCount > 0" class="filter-badge" aria-hidden="true">{{
                  activeFilterCount
                }}</span>
              </div>
            </div>
            <div
              class="med-panel__filters-right"
              :class="{ 'med-panel__filters-right--bulk': hasMedicationSelection }"
            >
              <template v-if="!hasMedicationSelection">
                <AcButton icon="ph ph-printer" class="p-button-text p-button-secondary" aria-label="Print" />
              </template>
              <template v-else>
                <span class="bulk-selected-label" aria-live="polite">
                  {{ selectedMedications.length }} Selected
                </span>
                <AcDropdown
                  v-model="bulkActionValue"
                  :options="bulkActionOptions"
                  option-label="label"
                  option-value="value"
                  option-disabled="disabled"
                  placeholder="Bulk Actions"
                  class="bulk-dropdown bulk-dropdown--toolbar"
                  :panel-style="{ minWidth: '18rem' }"
                  @update:model-value="onBulkActionChosen"
                >
                  <template #option="{ option }">
                    <div class="bulk-option" :class="{ 'bulk-option--muted': option.disabled }">
                      <div class="bulk-option__label">{{ option.label }}</div>
                      <div v-if="option.hint" class="bulk-option__hint">{{ option.hint }}</div>
                    </div>
                  </template>
                </AcDropdown>
                <AcButton
                  icon="ph ph-x"
                  class="p-button-text p-button-rounded bulk-clear-btn"
                  aria-label="Clear selection"
                  @click="clearMedicationSelection"
                />
              </template>
            </div>
          </div>

          <div
            v-if="isProfileV2 && v2InlineReconcileOpen"
            class="med-panel__v2-inline-reconcile med-v2-rec"
            role="region"
            aria-label="Bulk reconciliation"
          >
            <h3 class="med-v2-rec__title">Bulk reconciliation</h3>

            <div class="med-v2-rec__row med-v2-rec__row--cols3">
              <div class="med-v2-rec__field">
                <label class="med-v2-rec__label" for="med-v2-rec-discrepancy">
                  Discrepancy type
                  <span class="med-v2-rec__req" aria-hidden="true">*</span>
                </label>
                <AcDropdown
                  id="med-v2-rec-discrepancy"
                  v-model="v2DiscrepancyType"
                  :options="[...v2DiscrepancyOptions]"
                  option-label="label"
                  option-value="value"
                  append-to="body"
                  :panel-style="filterOverlayPanelStyle"
                  :hide-label="true"
                  class="med-v2-rec__control"
                />
              </div>
              <div class="med-v2-rec__field">
                <label class="med-v2-rec__label" for="med-v2-rec-action">
                  Action
                  <span class="med-v2-rec__req" aria-hidden="true">*</span>
                </label>
                <AcDropdown
                  id="med-v2-rec-action"
                  v-model="v2ActionTaken"
                  :options="v2ActionOptions"
                  option-label="label"
                  option-value="value"
                  append-to="body"
                  :panel-style="filterOverlayPanelStyle"
                  :hide-label="true"
                  class="med-v2-rec__control"
                />
              </div>
              <div class="med-v2-rec__field">
                <label class="med-v2-rec__label" for="med-v2-rec-dd">Date discontinued</label>
                <AcCalendar
                  id="med-v2-rec-dd"
                  v-model="v2DateDiscontinued"
                  placeholder="Select if discontinued"
                  date-format="yy/mm/dd"
                  show-icon
                  append-to="body"
                  :panel-style="filterOverlayPanelStyle"
                  :hide-label="true"
                  class="med-v2-rec__control"
                />
              </div>
            </div>

            <div class="med-v2-rec__row">
              <AcTextarea
                id="med-v2-rec-comment"
                v-model="v2ReconcileComment"
                label="Comment"
                :rows="4"
                auto-resize
                class="med-v2-rec__comment"
              />
            </div>

            <div class="med-v2-rec__foot">
              <AcButton label="Apply to selected" @click="submitV2InlineReconcile" />
            </div>
          </div>
        </div>

        <div v-show="filtersExpanded" class="med-filter-panel">
          <div class="med-filter-panel__grid">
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
              class="med-filter-panel__field"
            />
            <AcCalendar
              v-model="draftFilters.createdFrom"
              label="Created Date"
              placeholder="Select date..."
              date-format="yy/mm/dd"
              show-icon
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="med-filter-panel__field"
            />
            <AcCalendar
              v-model="draftFilters.receivedFrom"
              label="Received Date"
              placeholder="Select date..."
              date-format="yy/mm/dd"
              show-icon
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="med-filter-panel__field"
            />
            <AcDropdown
              v-model="recipientDraft"
              label="Recipient"
              placeholder="Select recipient..."
              :options="recipientFilterOptions"
              option-label="label"
              option-value="value"
              show-clear
              append-to="body"
              :panel-style="filterOverlayPanelStyle"
              class="med-filter-panel__field"
            />
            <div class="med-filter-panel__toggle">
              <span id="med-profile-resolved-label" class="med-filter-panel__toggle-label">Resolved</span>
              <AcInputSwitch
                v-model="draftFilters.resolvedOnly"
                aria-labelledby="med-profile-resolved-label"
              />
            </div>
          </div>
          <div class="med-filter-panel__actions">
            <button type="button" class="med-filter-panel__reset" @click="resetFilterPanel">Reset Filters</button>
            <AcButton label="Apply" @click="applyFilterPanel" />
          </div>
        </div>

        <div class="table-card">
          <AcDataTable
            v-model:selection="selectedMedications"
            :value="tableMedicationsForDisplay"
            data-key="id"
            paginator
            :rows="10"
            :rows-per-page-options="[10, 25, 50]"
            striped-rows
            scrollable
            :scroll-height="tableScrollHeight"
            class="med-table"
            paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
            current-page-report-template="{first}-{last} of {totalRecords}"
          >
            <AcColumn selection-mode="multiple" header-style="width: 3rem" />
            <AcColumn field="name" header="Medication Name" sortable style="min-width: 11rem" />
            <AcColumn field="status" header="Status" sortable style="min-width: 11rem">
              <template #body="{ data }">
                <span class="med-status" :class="`med-status--${medStatusClass(data.status)}`">
                  {{ data.status }}
                </span>
              </template>
            </AcColumn>
            <AcColumn field="reconciliationUid" header="Reconciliation" sortable style="min-width: 10rem">
              <template #body="{ data }">
                <button
                  v-if="data.reconciliationUid != null"
                  type="button"
                  class="reconciliation-link"
                  @click="openReconciliationOverlay(data)"
                >
                  #{{ data.reconciliationUid }}
                </button>
                <span v-else class="reconciliation-empty">--</span>
              </template>
            </AcColumn>
            <AcColumn field="ingredientStrength" header="Ingredient Strength" style="min-width: 9rem" />
            <AcColumn field="dosageForm" header="Dosage form" style="min-width: 8rem" />
            <AcColumn field="dosageQuantity" header="Dosage/Quantity" style="min-width: 9rem" />
            <AcColumn field="route" header="Route" sortable style="min-width: 6rem" />
            <AcColumn field="frequency" header="Frequency" style="min-width: 7rem" />
            <AcColumn field="administrationType" header="Administration Type" style="min-width: 10rem" />
            <AcColumn field="startAt" header="Start Date/Time" sortable style="min-width: 10rem" />
            <AcColumn field="endAt" header="End Date/Time" style="min-width: 10rem" />
            <AcColumn
              field="comments"
              header="Comments"
              header-style="min-width: 22rem; width: 22rem; max-width: 28rem"
              body-style="min-width: 22rem; width: 22rem; max-width: 28rem"
              body-class="med-table-comments-cell"
            >
              <template #body="{ data }">
                <div class="comment-cell comment-cell--med-table">
                  <template v-if="medCommentExpandedById[data.id]">
                    <AcTextarea
                      v-model="data.comments"
                      :hide-label="true"
                      :rows="4"
                      auto-resize
                      placeholder="Notes…"
                      class="comment-cell__inline-field"
                    />
                  </template>
                  <template v-else>
                    <div class="comment-cell__preview-row">
                      <span
                        class="comment-cell__ellipsis comment-cell__ellipsis--collapsed"
                        :title="commentPreviewLabel(data.comments)"
                      >{{ commentPreviewLabel(data.comments) }}</span>
                      <button
                        type="button"
                        class="comment-cell__more"
                        aria-label="See more"
                        @click="onMedProfileCommentSeeMoreClick(data, $event)"
                      >
                        See more
                      </button>
                    </div>
                  </template>
                  <div v-if="medCommentExpandedById[data.id]" class="comment-cell__actions">
                    <button
                      type="button"
                      class="comment-cell__more"
                      aria-label="See less"
                      @click="onMedProfileCommentSeeLessClick(data.id, $event)"
                    >
                      See less
                    </button>
                  </div>
                </div>
              </template>
            </AcColumn>
            <AcColumn
              frozen
              align-frozen="right"
              header-style="width: 8.5rem; min-width: 8.5rem"
              body-style="width: 8.5rem; min-width: 8.5rem"
            >
              <template #header>
                <AcButton
                  icon="ph ph-dots-three-vertical"
                  class="p-button-text p-button-rounded p-button-sm med-table-actions-header-btn"
                  aria-label="Actions column menu"
                />
              </template>
              <template #body="{ data }">
                <AcSplitButton
                  label="View"
                  :model="getViewMenuItems(data)"
                  :pt="{ menu: { root: { class: 'med-view-actions-menu' } } }"
                  menu-button-icon="ph ph-caret-down"
                  class="view-action-split"
                  size="small"
                  @click="onViewPrimary(data)"
                />
              </template>
            </AcColumn>
          </AcDataTable>
        </div>
      </section>
  </ClientMedWorkspace>

  <AcDialog
    v-model:visible="notesEditDialogOpen"
    modal
    :dismissable-mask="true"
    :closable="true"
    :draggable="false"
    append-to="body"
    :base-z-index="notesDialogBaseZIndex"
    :style="notesDialogStyle"
    class="med-notes-edit-dialog"
  >
    <template #header>
      <h2 id="med-notes-edit-title" class="med-notes-edit-dialog__title">Edit notes</h2>
    </template>
    <AcTextarea
      v-model="notesEditDraft"
      label="Notes"
      :rows="8"
      auto-resize
      class="med-notes-edit-dialog__field"
    />
    <template #footer>
      <div class="med-notes-edit-dialog__footer">
        <AcButton label="Cancel" class="p-button-secondary p-button-outlined" @click="cancelNotesEdit" />
        <AcButton label="Save" @click="saveNotesEdit" />
      </div>
    </template>
  </AcDialog>

  <ReconciliationEditModal
    :key="editModalKey"
    v-model="editModalOpen"
    :reconciliation-id="editModalReconciliationId"
    :list-status="editModalListStatus"
    :medications="editModalMedications"
    :edit-seed="editModalEditSeed"
    :is-new-reconciliation="editModalIsNewReconciliation"
    :open-in-read-only="editModalOpenInReadOnly"
    @save="onReconciliationEditSaved"
  />
</template>

<style scoped>
.med-panel {
  --med-border: #e0e0e0;
  flex: 1;
  min-width: 0;
  padding: 1.25rem 1.25rem 2rem;
  background: #fff;
}

.med-panel.med-panel--table-host {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  padding-bottom: 0.75rem;
}

.med-panel--table-host .med-panel__head,
.med-panel--table-host .med-panel__filters,
.med-panel--table-host .med-filter-panel {
  flex-shrink: 0;
}

.med-panel--table-host .table-card {
  flex: 1;
  min-height: 12rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.med-panel--table-host .med-table {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.med-panel--table-host .med-table :deep(.p-datatable) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* VirtualScroller off: overflow lives on .p-datatable-wrapper (wide tables scroll here without blanking). */
.med-panel--table-host .med-table :deep(.p-datatable-wrapper) {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto !important;
  scrollbar-gutter: stable;
}

.med-panel--table-host .med-table :deep(.p-virtualscroller) {
  /* If VirtualScroller is ever enabled, avoid strict containment / paint glitches on horizontal pan */
  contain: none !important;
  overflow: auto !important;
  scrollbar-gutter: stable;
}

.med-panel--table-host .med-table :deep(.p-datatable > nav) {
  flex-shrink: 0;
  z-index: 3;
  background: #fafafa;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.06);
}

.med-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.med-panel__title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: #111;
}

.med-panel__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}

.med-toolbar__pair-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

/* View reconciliation + Administration: light gray filled pills (reference UI) */
.med-panel__toolbar :deep(.med-toolbar__btn--toolbar-pair.p-button.p-button-secondary:not(.p-button-outlined)) {
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.875rem;
  line-height: 1.25;
  min-height: 2.375rem;
  padding-left: 1rem;
  padding-right: 1rem;
  background: #e8eaef;
  border: 1px solid #d9dde5;
  color: #2d3748;
}

.med-panel__toolbar :deep(.med-toolbar__btn--toolbar-pair.p-button.p-button-secondary:not(.p-button-outlined):enabled:hover) {
  background: #dde2ea;
  border-color: #cdd3de;
  color: #1a202c;
}

.med-panel__toolbar :deep(.med-toolbar__btn--toolbar-pair.p-button.p-button-secondary:not(.p-button-outlined):enabled:focus-visible) {
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px rgba(25, 118, 210, 0.35);
}

.med-panel__toolbar :deep(.med-toolbar__btn--toolbar-pair.p-button.p-button-secondary:not(.p-button-outlined):enabled:active) {
  background: #d0d6e0;
}

.med-panel__toolbar :deep(.med-toolbar__btn--add.p-button) {
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.875rem;
  min-height: 2.375rem;
  padding-left: 0.75rem;
  padding-right: 1rem;
  gap: 0.35rem;
}

.med-toolbar__reconcile-inner {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.med-toolbar__reconcile-label {
  font-weight: 600;
  letter-spacing: 0.01em;
}

.med-toolbar__reconcile-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 1.375rem;
  height: 1.375rem;
  padding: 0 0.28rem;
  box-sizing: border-box;
  border-radius: 50%;
  background: #1976d2;
  color: #fff;
  border: none;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.add-med-btn {
  font-weight: 600;
}

.med-panel__filters {
  --toolbar-control-h: 2.75rem;
  --search-slate: #6b7280;
  --search-placeholder: #6b7280;
  --search-border: #d1d5db;
  --search-radius: 12px;
  --filter-bg: #e4ebf2;
  --filter-bg-hover: #d8e3ed;
  --filter-border: #c5ced8;
  --filter-radius: 10px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.75rem;
  width: 100%;
  max-width: 100%;
  padding: 0 0.25rem;
  padding-bottom: 0.75rem;
  margin-bottom: 0;
  box-sizing: border-box;
  border-bottom: 1px solid #dce0e5;
}

.med-panel__filters-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  min-width: 0;
}

.med-panel__filters--bulk {
  background: #e8f4fc;
  border: 1px solid #c5ddee;
  border-radius: 8px;
  border-bottom: 1px solid #c5ddee;
  padding: 0.5rem 0.75rem 0.6rem;
  margin-bottom: 0.75rem;
}

.med-panel__v2-inline-reconcile.med-v2-rec {
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 1rem 1rem 0.875rem;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #d1d5db;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
}

.med-v2-rec__title {
  margin: 0 0 0.85rem;
  font-size: 1rem;
  font-weight: 700;
  color: #111827;
  letter-spacing: 0.01em;
}

.med-v2-rec__row {
  margin-bottom: 0.85rem;
}

.med-v2-rec__row:last-of-type {
  margin-bottom: 0;
}

.med-v2-rec__row--cols3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem 1rem;
  align-items: stretch;
}

.med-v2-rec__field {
  min-width: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.med-v2-rec__label {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #374151;
  margin-bottom: 0.35rem;
  letter-spacing: 0.01em;
}

.med-v2-rec__req {
  color: #dc2626;
  font-weight: 700;
}

.med-v2-rec__control {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.med-v2-rec__row--cols3 .med-v2-rec__field :deep(.acds-fieldwrapper),
.med-v2-rec__row--cols3 .med-v2-rec__control :deep(.acds-fieldwrapper),
.med-v2-rec__row--cols3 .med-v2-rec__field :deep(.p-dropdown),
.med-v2-rec__row--cols3 .med-v2-rec__field :deep(.p-calendar),
.med-v2-rec__row--cols3 .med-v2-rec__field :deep(.p-calendar .p-inputtext),
.med-v2-rec__row--cols3 .med-v2-rec__field :deep(.p-inputwrapper) {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.med-v2-rec__row--cols3 :deep(.p-dropdown),
.med-v2-rec__row--cols3 :deep(.p-calendar) {
  width: 100%;
}

.med-v2-rec__comment {
  width: 100%;
}

.med-v2-rec__comment :deep(textarea) {
  min-height: 5.5rem;
}

.med-v2-rec__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.25rem;
  padding-top: 0.65rem;
  border-top: 1px solid #e5e7eb;
}

@media only screen and (max-width: 960px) {
  .med-v2-rec__row--cols3 {
    grid-template-columns: 1fr;
  }
}

.med-filter-panel {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  margin: 0 0.25rem 0.75rem;
  padding: 1rem 1rem 0.875rem;
  border-radius: 8px;
  background: #eceff2;
  border: 1px solid #d5dce3;
}

.med-filter-panel__grid {
  display: grid;
  gap: 1rem 1.25rem;
  grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  align-items: flex-end;
}

.med-filter-panel__field {
  min-width: 0;
}

.med-filter-panel__field :deep(.acds-fieldwrapper),
.med-filter-panel__field :deep(.p-calendar),
.med-filter-panel__field :deep(.p-dropdown) {
  width: 100%;
}

.med-filter-panel__toggle {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 0.65rem;
  min-height: 2.75rem;
  padding-bottom: 0.15rem;
}

.med-filter-panel__toggle-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
}

.med-filter-panel__actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.75rem;
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid #d5dce3;
}

.med-filter-panel__reset {
  padding: 0.35rem 0.5rem;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  color: #1976d2;
  cursor: pointer;
  text-decoration: none;
}

.med-filter-panel__reset:hover {
  color: #1257a1;
  text-decoration: underline;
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
  background: #1976d2;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.05rem;
  text-align: center;
  box-sizing: border-box;
  pointer-events: none;
}

.med-panel__filters-right--bulk {
  align-items: center;
  gap: 0.75rem;
}

.bulk-selected-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
  white-space: nowrap;
}

.bulk-clear-btn {
  width: 2.25rem;
  height: 2.25rem;
  min-width: 2.25rem;
  padding: 0;
  color: #5a6570;
}

.bulk-clear-btn:hover {
  color: #1f2937;
  background: rgba(255, 255, 255, 0.65);
}

.med-panel__filters-left {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.med-panel__search-filter {
  gap: 0.5625rem;
}

.search-field {
  flex: 0 1 40rem;
  width: 100%;
  max-width: min(40rem, 100%);
  min-width: 17.5rem;
}

.search-field :deep(.acds-fieldwrapper) {
  width: 100%;
}

.search-field :deep(.p-input-icon-left) {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--toolbar-control-h);
  padding: 0 0.875rem 0 0.75rem;
  box-sizing: border-box;
  border: 1px solid var(--search-border);
  border-radius: var(--search-radius);
  background: #fff;
  box-shadow: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.search-field:focus-within :deep(.p-input-icon-left) {
  border-color: #9ca3af;
  box-shadow: 0 0 0 1px rgba(107, 114, 128, 0.18);
}

.search-field :deep(.p-input-icon-left > i) {
  position: static;
  inset: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.125rem;
  height: var(--toolbar-control-h);
  margin: 0;
  color: var(--search-slate);
  font-size: 1rem;
  line-height: 1;
}

.search-field :deep(.p-input-icon-left .p-inputtext) {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  height: var(--toolbar-control-h);
  border: none;
  border-radius: 0;
  /* Theme often reserves space for absolute-positioned icons; we use flex + gap instead */
  padding: 0 !important;
  margin: 0;
  box-sizing: border-box;
  background: transparent;
  color: #374151;
  font-size: 0.9375rem;
  /* Match line-height to control height so placeholder/text centers vertically with the icon */
  line-height: var(--toolbar-control-h);
  box-shadow: none;
  outline: none;
}

.search-field :deep(.p-input-icon-left .p-inputtext:enabled:hover),
.search-field :deep(.p-input-icon-left .p-inputtext:enabled:focus) {
  border: none;
  box-shadow: none;
}

.search-field :deep(.p-input-icon-left .p-inputtext::placeholder) {
  color: var(--search-placeholder);
  opacity: 1;
}

.med-panel__filters-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.65rem;
  flex: 0 0 auto;
  flex-shrink: 0;
}

.bulk-dropdown {
  min-width: 9.5rem;
}

.bulk-dropdown :deep(.p-dropdown) {
  height: var(--toolbar-control-h);
  align-items: center;
  border: 1px solid #d8d8d8;
  border-radius: 6px;
  background: #f2f2f2;
}

.bulk-dropdown :deep(.p-dropdown:not(.p-disabled):hover) {
  border-color: #c8c8c8;
  background: #ebebeb;
}

.bulk-dropdown.bulk-dropdown--toolbar {
  min-width: 10.5rem;
}

.bulk-dropdown.bulk-dropdown--toolbar :deep(.p-dropdown) {
  background: #fff !important;
  border: 1px solid #c5ced8 !important;
}

.bulk-dropdown.bulk-dropdown--toolbar :deep(.p-dropdown:not(.p-disabled):hover) {
  background: #f8fafc !important;
  border-color: #9eb0c0 !important;
}

.bulk-dropdown :deep(.p-dropdown-label) {
  padding: 0 0.5rem 0 0.75rem;
  color: #3d4852;
  font-size: 0.875rem;
}

.bulk-dropdown :deep(.p-dropdown-label.p-placeholder) {
  color: #3d4852;
}

.bulk-dropdown :deep(.p-dropdown-trigger) {
  width: 2.125rem;
  color: #5a6570;
}

.bulk-option {
  text-align: left;
  padding: 0.125rem 0;
}

.bulk-option__label {
  font-size: 0.875rem;
  color: #2d3748;
  line-height: 1.35;
}

.bulk-option__hint {
  margin-top: 0.125rem;
  font-size: 0.75rem;
  color: #6b7280;
  line-height: 1.3;
}

.bulk-option--muted .bulk-option__label {
  color: #6b7280;
}

@media (max-width: 720px) {
  .med-panel__filters-row {
    flex-wrap: wrap;
  }

  .med-panel__filters-right {
    width: 100%;
    justify-content: flex-end;
  }

  .med-panel__filters-right--bulk {
    width: 100%;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
}

.table-card {
  margin-top: 1rem;
  border: 1px solid var(--med-border);
  border-radius: 6px;
  overflow: hidden;
  background: #fff;
}

.med-table-actions-header-btn {
  width: 2rem;
  height: 2rem;
  padding: 0;
  color: #5a6570;
}

.med-table :deep(.p-datatable-thead > tr > th) {
  font-size: 0.8125rem;
  white-space: nowrap;
  background: #f5f5f5;
  color: #333;
  font-weight: 600;
  border-color: var(--med-border);
}

.med-table :deep(.p-datatable-tbody > tr > td) {
  font-size: 0.8125rem;
  border-color: var(--med-border);
  vertical-align: middle;
}

.med-table :deep(td.med-table-comments-cell) {
  min-width: 22rem;
  width: 22rem;
  max-width: 28rem;
  overflow: visible;
  vertical-align: top;
}

.comment-cell--med-table {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  width: 100%;
}

.comment-cell__preview-row {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  gap: 0;
  width: 100%;
  min-width: 0;
}

.comment-cell__ellipsis {
  flex: 1 1 auto;
  min-width: 0;
  padding-right: 0.25rem;
  font-size: 0.8125rem;
  color: #374151;
  line-height: 1.4;
  word-break: break-word;
}

.comment-cell__ellipsis--collapsed {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
}

.comment-cell__preview-row .comment-cell__more {
  flex: 0 0 auto;
  flex-shrink: 0;
  align-self: flex-end;
  margin-left: auto;
  position: sticky;
  right: 0;
  z-index: 2;
  padding-left: 0.5rem;
  padding-right: 0.05rem;
  background-color: #ffffff;
  box-shadow: -10px 0 14px 6px #ffffff;
}

.med-table :deep(.p-datatable-tbody > tr:nth-child(even) .comment-cell__preview-row .comment-cell__more) {
  background-color: #fafafa;
  box-shadow: -10px 0 14px 6px #fafafa;
}

.comment-cell__actions {
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
}

.comment-cell__inline-field {
  width: 100%;
  min-width: 0;
}

.comment-cell__inline-field :deep(.acds-fieldwrapper),
.comment-cell__inline-field :deep(textarea) {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.comment-cell__more {
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1976d2;
  cursor: pointer;
  white-space: nowrap;
}

.comment-cell__more:hover {
  color: #1257a1;
  text-decoration: underline;
}

.med-notes-edit-dialog__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: #1f2937;
}

.med-notes-edit-dialog__field {
  width: 100%;
}

.med-notes-edit-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
}

.med-table :deep(.p-datatable-tbody > tr.p-highlight > td) {
  background-color: #eef2ff !important;
}

.med-table :deep(.p-paginator) {
  border-top: 1px solid var(--med-border);
  background: #fafafa;
  font-size: 0.875rem;
}

.med-table :deep(.p-datatable-thead > tr > th.p-frozen-column) {
  background: #f5f5f5;
  box-shadow: -6px 0 10px -4px rgba(0, 0, 0, 0.1);
  z-index: 2;
}

.med-table :deep(.p-datatable-tbody > tr > td.p-frozen-column) {
  background-color: #fff;
  box-shadow: -6px 0 10px -4px rgba(0, 0, 0, 0.08);
  z-index: 1;
}

.med-table :deep(.p-datatable-tbody > tr:nth-child(even) > td.p-frozen-column) {
  background-color: #fafafa;
}

.med-table :deep(.p-datatable-tbody > tr.p-highlight > td.p-frozen-column) {
  background-color: #eef2ff !important;
  box-shadow: -6px 0 10px -4px rgba(99, 102, 241, 0.12);
}

.med-table :deep(.view-action-split.p-splitbutton) {
  display: inline-flex;
}

.med-table :deep(.view-action-split .p-button) {
  background: #eef0f3;
  border: 1px solid #dfe3e8;
  color: #4a5568;
  font-weight: 500;
  font-size: 0.8125rem;
  box-shadow: none;
}

.med-table :deep(.view-action-split .p-button:enabled:hover) {
  background: #e4e7ec;
  border-color: #cfd4dc;
  color: #374151;
}

.med-table :deep(.view-action-split .p-splitbutton-defaultbutton) {
  border-radius: 6px 0 0 6px;
  padding-left: 0.65rem;
  padding-right: 0.35rem;
}

.med-table :deep(.view-action-split .p-splitbutton-menubutton) {
  border-radius: 0 6px 6px 0;
  border-left: 0;
  padding-left: 0.35rem;
  padding-right: 0.45rem;
}

.med-table :deep(.view-action-split .p-splitbutton-menubutton .p-button-icon) {
  font-size: 0.7rem;
}

.med-panel__search-filter :deep(.filter-btn.p-button) {
  width: var(--toolbar-control-h);
  height: var(--toolbar-control-h);
  min-width: var(--toolbar-control-h);
  padding: 0;
  border-radius: var(--filter-radius);
  border: 1px solid var(--filter-border) !important;
  background: var(--filter-bg) !important;
  color: var(--search-slate) !important;
  box-shadow: none !important;
}

.med-panel__search-filter :deep(.filter-btn.p-button .p-button-icon),
.med-panel__search-filter :deep(.filter-btn.p-button .pi) {
  font-size: 0.9375rem;
  color: var(--search-slate);
}

.med-panel__search-filter :deep(.filter-btn.p-button:enabled:hover) {
  background: var(--filter-bg-hover) !important;
  border-color: #b5c0cb !important;
  color: var(--search-slate) !important;
}

.med-panel__search-filter :deep(.filter-btn.p-button:enabled:focus) {
  box-shadow: 0 0 0 1px rgba(92, 107, 122, 0.15) !important;
  border-color: #9eb0c0 !important;
}

.med-panel__filters-right :deep(.p-button.p-button-text) {
  color: #5a6570;
}

.med-panel__filters-right :deep(.p-button.p-button-text:hover) {
  color: #2d3748;
  background: rgba(0, 0, 0, 0.04);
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

.reconciliation-link {
  color: #1976d2;
  text-decoration: underline;
  font-size: 0.8125rem;
  font-weight: 500;
  padding: 0;
  border: none;
  background: none;
  font-family: inherit;
  cursor: pointer;
}

.reconciliation-link:hover {
  color: #1257a1;
}

.reconciliation-empty {
  color: #6b7280;
  font-size: 0.8125rem;
}
</style>

<style>
.med-view-actions-menu.p-tieredmenu .p-menuitem-text {
  white-space: pre-line;
}

.med-notes-edit-dialog.p-dialog {
  border-radius: 8px;
  box-shadow: 0 12px 40px rgba(15, 23, 42, 0.18);
}

.med-notes-edit-dialog.p-dialog .p-dialog-header {
  border-bottom: 1px solid #e5e7eb;
  padding: 1rem 1.25rem;
}

.med-notes-edit-dialog.p-dialog .p-dialog-content {
  padding: 1rem 1.25rem 1.25rem;
}

.med-notes-edit-dialog.p-dialog .p-dialog-footer {
  border-top: 1px solid #e5e7eb;
  padding: 0.75rem 1.25rem 1rem;
}
</style>
