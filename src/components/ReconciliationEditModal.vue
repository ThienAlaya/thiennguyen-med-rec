<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import {
  AcButton,
  AcCalendar,
  AcChip,
  AcColumn,
  AcDataTable,
  AcDialog,
  AcDropdown,
  AcInputText,
  AcMultiSelect,
  AcRadioButton,
  AcSplitButton,
  AcTextarea,
  useAcToast,
} from '@alayacare/alaya-design-system'
import type { MenuItem } from 'primevue/menuitem'
import type { ReconciliationEditSeed } from '@/data/reconciliations'
import { getAllMedications } from '@/data/medications'
import type { MedicationRow, MedicationStatus } from '@/types/medication'
import type { ReconciliationListStatus } from '@/types/reconciliationList'

export type ReconciliationEditTableRow = {
  medicationId: string
  name: string
  discrepancyType: string
  actionTaken: string
  dateDiscontinued: Date | null
  comments: string
}

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    reconciliationId: number
    listStatus: ReconciliationListStatus
    medications: MedicationRow[]
    editSeed: ReconciliationEditSeed | null
    /** Bulk new reconciliation from medication profile — hide row actions, alternate title. */
    isNewReconciliation?: boolean
    /**
     * When true and the dialog opens, the form is read-only until the user chooses Edit
     * (e.g. View on medication profile for an existing reconciliation).
     */
    openInReadOnly?: boolean
  }>(),
  { isNewReconciliation: false, openInReadOnly: false },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  save: []
}>()

/** Split dropdown next to Add Medications — matches reference (Link, Print). */
const addMedicationsMenuItems: MenuItem[] = [
  { label: 'Link', command: () => onAddMedicationsMenuLink() },
  { label: 'Print', command: () => onAddMedicationsMenuPrint() },
]

const toast = useAcToast()

/** Controlled so we can block close while dirty until discard is confirmed. */
const dialogShown = ref(false)
const discardConfirmOpen = ref(false)

const overlayPanelStyle = { zIndex: 5200 }
const discardDialogStyle = { width: 'min(26rem, calc(100vw - 2rem))' }
const resolveDialogStyle = { width: 'min(32rem, calc(100vw - 2rem))' }
/** Stacked above the edit modal mask (PrimeVue modal base ~1100 + stack). */
const discardDialogBaseZIndex = 13000
/** Replace edit modal when resolving workflow status. */
const resolveReconciliationDialogBaseZIndex = 13200

type ResolveReconciliationKind = 'resolved' | 'entered-in-error'

const workflowStatusOptions = [
  { label: 'Sent', value: 'sent' },
  { label: 'Received', value: 'received' },
  { label: 'Active', value: 'active' },
  { label: 'Follow-Up Required', value: 'follow-up-required' },
  { label: 'Resolved', value: 'resolved' },
] as const

const workflowStatus = ref<ReconciliationListStatus>('sent')

const discrepancyOptions = [
  { label: 'Change in formulation', value: 'change-formulation' },
  { label: 'Dose different', value: 'dose-different' },
  { label: 'Frequency different', value: 'frequency-different' },
  { label: 'Route different', value: 'route-different' },
  { label: 'Formulation incorrect or omitted', value: 'formulation' },
  { label: 'Drug interaction', value: 'drug-interaction' },
  { label: 'Duplicate of medication', value: 'duplicate' },
  { label: 'None', value: 'none' },
]

const actionOptions = [
  { label: 'Active', value: 'Active' },
  { label: 'Discontinued', value: 'Discontinued' },
]

function workflowStatusLabel(value: unknown): string {
  if (typeof value !== 'string') return ''
  const opt = workflowStatusOptions.find((o) => o.value === value)
  return opt?.label ?? value
}

function onWorkflowStatusPick(next: ReconciliationListStatus) {
  if (next === 'resolved') {
    resolveKind.value = 'resolved'
    resolveComment.value = ''
    resolveReconciliationOpen.value = true
    dialogShown.value = false
    return
  }
  workflowStatus.value = next
}

function onResolveDialogVisibleUpdate(next: boolean) {
  resolveReconciliationOpen.value = next
  if (!next && !suppressRestoreEditAfterResolve.value) {
    void nextTick(() => {
      dialogShown.value = true
    })
  }
}

function onResolveCancel() {
  resolveReconciliationOpen.value = false
}

function onResolveSave() {
  suppressRestoreEditAfterResolve.value = true
  workflowStatus.value = 'resolved'
  resolveReconciliationOpen.value = false
  dialogShown.value = false
  emit('save')
  emit('update:modelValue', false)
  const summary =
    resolveKind.value === 'resolved'
      ? `Reconciliation #${props.reconciliationId} resolved`
      : `Reconciliation #${props.reconciliationId} marked entered in error`
  toast.add({
    severity: 'success',
    summary,
    life: 4500,
    closable: true,
  })
  void nextTick(() => {
    suppressRestoreEditAfterResolve.value = false
  })
}

function discrepancyOptionLabel(value: unknown): string {
  if (typeof value !== 'string') return ''
  const opt = discrepancyOptions.find((o) => o.value === value)
  return opt?.label ?? value
}

const recipient = ref('')
const receivedDate = ref<Date | null>(null)
const tableRows = ref<ReconciliationEditTableRow[]>([])
const selectedRows = ref<ReconciliationEditTableRow[]>([])

const bulkDiscrepancyType = ref('change-formulation')
const bulkActionTaken = ref('Active')
const bulkDateDiscontinued = ref<Date | null>(null)
const bulkComment = ref('')

/** Shown in footer after bulk "Apply to selected" until modal closes. */
const bulkApplyConfirmation = ref('')

const bulkMedIds = computed({
  get: () => selectedRows.value.map((r) => r.medicationId),
  set(ids: string[]) {
    const set = new Set(ids)
    selectedRows.value = tableRows.value.filter((r) => set.has(r.medicationId))
  },
})

const medicationMultiOptions = computed(() =>
  tableRows.value.map((r) => ({ label: r.name, value: r.medicationId })),
)

function medicationLabelForId(id: string): string {
  return tableRows.value.find((r) => r.medicationId === id)?.name ?? id
}

function normalizeSelectedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((x): x is string => typeof x === 'string')
}

function removeMedId(id: string) {
  bulkMedIds.value = bulkMedIds.value.filter((x) => x !== id)
}

/** Read-only until the user clicks Edit (driven by `openInReadOnly` on open, then cleared internally). */
const viewOnlyMode = ref(false)
const isViewOnly = computed(() => viewOnlyMode.value)

const showBulkPanel = computed(() => !isViewOnly.value && selectedRows.value.length >= 1)

/** Inline expand for comment preview in the grid (per medication row). */
const commentExpandedByMedId = ref<Record<string, boolean>>({})

function resetCommentExpansion() {
  commentExpandedByMedId.value = {}
}

function setCommentExpanded(medicationId: string, expanded: boolean) {
  if (expanded) {
    commentExpandedByMedId.value = { ...commentExpandedByMedId.value, [medicationId]: true }
  } else {
    const next = { ...commentExpandedByMedId.value }
    delete next[medicationId]
    commentExpandedByMedId.value = next
  }
}

const baselineSerialized = ref('')
const hasBaseline = ref(false)

function syncRowsFromProps() {
  const seed = props.editSeed
  const fallbackComment = props.isNewReconciliation ? '' : '—'
  tableRows.value = props.medications.map((m) => ({
    medicationId: m.id,
    name: m.name,
    discrepancyType: seed?.discrepancyType ?? 'change-formulation',
    actionTaken: seed?.actionTaken ?? 'Active',
    dateDiscontinued: null,
    comments: props.isNewReconciliation
      ? ''
      : m.comments?.trim() || seed?.comment?.trim() || fallbackComment,
  }))
}

function serializeState(): string {
  const rows = tableRows.value.map((r) => ({
    id: r.medicationId,
    d: r.discrepancyType,
    a: r.actionTaken,
    dt: r.dateDiscontinued?.getTime() ?? null,
    c: r.comments,
  }))
  return JSON.stringify({
    wf: workflowStatus.value,
    rec: recipient.value,
    rd: receivedDate.value?.getTime() ?? null,
    rows,
    bulk: {
      dt: bulkDiscrepancyType.value,
      at: bulkActionTaken.value,
      dd: bulkDateDiscontinued.value?.getTime() ?? null,
      c: bulkComment.value,
    },
  })
}

function captureBaseline() {
  baselineSerialized.value = serializeState()
  hasBaseline.value = true
}

const isDirty = computed(() => hasBaseline.value && serializeState() !== baselineSerialized.value)

const legacyEditTitle = computed(() => `Edit Medication Reconciliation #${props.reconciliationId}`)

const showRowActionsColumn = computed(() => !props.isNewReconciliation && !isViewOnly.value)

/** Header Add Medications only when editing an existing reconciliation (not bulk new flow). */
const showAddMedicationsHeader = computed(
  () => !isViewOnly.value && !props.isNewReconciliation,
)

const resolveReconciliationOpen = ref(false)
const resolveKind = ref<ResolveReconciliationKind>('resolved')
const resolveComment = ref('')
/** When true, closing resolve dialog must not reopen the edit modal (successful save). */
const suppressRestoreEditAfterResolve = ref(false)

const addMedicationsPickerOpen = ref(false)
const addMedicationsPickerSelection = ref<MedicationRow[]>([])
const addMedicationsPickerSearch = ref('')
/** Filter funnel: when true, list only Active medications (prototype). */
const addMedicationsPickerActiveOnly = ref(false)

const addMedicationsPickerHint = 'Add more medication to a reconciliation'

const editModalShellStyle = computed(() =>
  addMedicationsPickerOpen.value
    ? { width: 'min(960px, calc(100vw - 1.5rem))' }
    : { width: 'min(1320px, calc(100vw - 1.5rem))' },
)

const availableMedicationsForPicker = computed(() => {
  const inTable = new Set(tableRows.value.map((r) => r.medicationId))
  return getAllMedications().filter((m) => !inTable.has(m.id))
})

const filteredAddMedicationsPickerMedications = computed(() => {
  let rows = availableMedicationsForPicker.value
  if (addMedicationsPickerActiveOnly.value) {
    rows = rows.filter((m) => m.status === 'Active')
  }
  const q = addMedicationsPickerSearch.value.trim().toLowerCase()
  if (q) {
    rows = rows.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.ingredientStrength.toLowerCase().includes(q) ||
        m.route.toLowerCase().includes(q) ||
        m.status.toLowerCase().includes(q),
    )
  }
  return rows
})

watch(
  addMedicationsPickerSelection,
  (sel) => {
    const activeOnly = sel.filter((m) => m.status === 'Active')
    if (activeOnly.length !== sel.length) {
      void nextTick(() => {
        addMedicationsPickerSelection.value = activeOnly
      })
    }
  },
  { deep: true },
)

function pickerMedStatusClass(status: MedicationStatus): string {
  return status === 'Active' ? 'active' : 'discontinued'
}

function addMedicationsPickerRowClass(data: MedicationRow): Record<string, boolean> {
  return {
    'rec-add-meds-picker__row--muted': data.status !== 'Active',
  }
}

function toggleAddMedicationsPickerActiveFilter() {
  addMedicationsPickerActiveOnly.value = !addMedicationsPickerActiveOnly.value
}

watch(addMedicationsPickerOpen, (open) => {
  if (!open) {
    addMedicationsPickerSelection.value = []
    addMedicationsPickerSearch.value = ''
    addMedicationsPickerActiveOnly.value = false
  }
})

const lastSelectionSig = ref('')

watch(
  () =>
    [
      props.modelValue,
      props.reconciliationId,
      props.listStatus,
      props.openInReadOnly,
      props.medications.map((m) => m.id).join('|'),
      props.editSeed?.discrepancyType ?? '',
      props.editSeed?.comment ?? '',
    ] as const,
  () => {
    dialogShown.value = props.modelValue
    if (!props.modelValue) {
      discardConfirmOpen.value = false
      hasBaseline.value = false
      baselineSerialized.value = ''
      viewOnlyMode.value = false
      addMedicationsPickerOpen.value = false
      resolveReconciliationOpen.value = false
      suppressRestoreEditAfterResolve.value = false
      bulkApplyConfirmation.value = ''
      resetCommentExpansion()
      return
    }
    bulkApplyConfirmation.value = ''
    viewOnlyMode.value = props.openInReadOnly
    workflowStatus.value = props.listStatus
    recipient.value = ''
    receivedDate.value = null
    bulkDiscrepancyType.value = props.editSeed?.discrepancyType ?? 'change-formulation'
    bulkActionTaken.value = 'Active'
    bulkDateDiscontinued.value = null
    syncRowsFromProps()
    resetCommentExpansion()
    selectedRows.value = []
    bulkComment.value = props.isNewReconciliation
      ? ''
      : props.editSeed?.comment?.trim() ??
        'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia'
    void nextTick(() => captureBaseline())
  },
  { flush: 'sync' },
)

watch(
  () => selectedRows.value.map((r) => r.medicationId).sort().join('|'),
  (sig) => {
    if (selectedRows.value.length === 0) {
      lastSelectionSig.value = sig
      return
    }
    if (sig === lastSelectionSig.value) return
    lastSelectionSig.value = sig
    const first = selectedRows.value[0]!
    bulkDiscrepancyType.value = first.discrepancyType
    bulkActionTaken.value = first.actionTaken
    bulkDateDiscontinued.value =
      first.actionTaken === 'Discontinued' && first.dateDiscontinued
        ? new Date(first.dateDiscontinued)
        : null
  },
  { deep: true },
)

watch(bulkActionTaken, (v) => {
  if (v === 'Active') bulkDateDiscontinued.value = null
})

function commentCellDisplay(comments: string): string {
  const t = comments.trim()
  if (props.isNewReconciliation) {
    return t === '' ? 'Add comment' : comments
  }
  if (t === '' || t === '—') return '—'
  return comments
}

function commentCellLooksEmpty(comments: string): boolean {
  const t = comments.trim()
  if (props.isNewReconciliation) return t === ''
  return t === '' || t === '—'
}

function commentCellTitle(comments: string): string {
  const t = comments.trim()
  if (t === '' || t === '—') return ''
  return comments
}

function onCommentSeeMoreClick(data: ReconciliationEditTableRow, e: MouseEvent) {
  e.preventDefault()
  e.stopPropagation()
  setCommentExpanded(data.medicationId, true)
}

function onCommentSeeLessClick(medicationId: string, e: MouseEvent) {
  e.preventDefault()
  e.stopPropagation()
  setCommentExpanded(medicationId, false)
}

function onDialogVisibleUpdate(next: boolean) {
  if (next) {
    dialogShown.value = true
    return
  }
  if (addMedicationsPickerOpen.value) {
    cancelAddMedicationsPicker()
    void nextTick(() => {
      dialogShown.value = true
    })
    return
  }
  attemptClose()
}

function onEditModalCloseClick() {
  if (addMedicationsPickerOpen.value) {
    cancelAddMedicationsPicker()
    return
  }
  attemptClose()
}

/** PrimeVue only binds Escape when `closable` is true; we use a custom close control instead. */
function onEditModalEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (!dialogShown.value || discardConfirmOpen.value) return
  if (addMedicationsPickerOpen.value) {
    e.preventDefault()
    cancelAddMedicationsPicker()
    return
  }
  e.preventDefault()
  attemptClose()
}

watch(
  () =>
    dialogShown.value &&
    !discardConfirmOpen.value,
  (bind) => {
    if (bind) {
      document.addEventListener('keydown', onEditModalEscape, true)
    } else {
      document.removeEventListener('keydown', onEditModalEscape, true)
    }
  },
  { flush: 'sync' },
)

onUnmounted(() => {
  document.removeEventListener('keydown', onEditModalEscape, true)
  resetCommentExpansion()
})

function attemptClose() {
  if (!isDirty.value) {
    dialogShown.value = false
    emit('update:modelValue', false)
    return
  }
  discardConfirmOpen.value = true
}

function onDiscardConfirm() {
  discardConfirmOpen.value = false
  dialogShown.value = false
  emit('update:modelValue', false)
}

function onDiscardCancel() {
  discardConfirmOpen.value = false
}

function formatBulkUpdatedMedicationsMessage(names: string[]): string {
  const n = names.length
  if (n === 0) return ''
  if (n === 1) return `${names[0]} was updated.`
  if (n === 2) return `${names[0]} and ${names[1]} were updated.`
  const head = names.slice(0, -1).join(', ')
  const tail = names[n - 1]!
  return `${head}, and ${tail} were updated.`
}

function applyBulkToSelection() {
  const snapshot = [...selectedRows.value]
  const count = snapshot.length
  if (count === 0) return
  const ids = new Set(snapshot.map((r) => r.medicationId))
  const d = bulkDateDiscontinued.value
  for (const row of tableRows.value) {
    if (!ids.has(row.medicationId)) continue
    row.discrepancyType = bulkDiscrepancyType.value
    row.actionTaken = bulkActionTaken.value
    row.dateDiscontinued =
      bulkActionTaken.value === 'Active'
        ? null
        : d
          ? new Date(d.getTime())
          : null
    const c = bulkComment.value.trim()
    if (c) row.comments = c
  }
  bulkApplyConfirmation.value = formatBulkUpdatedMedicationsMessage(snapshot.map((r) => r.name))
  selectedRows.value = []
}

function onSwitchToEdit() {
  viewOnlyMode.value = false
  selectedRows.value = []
  void nextTick(() => captureBaseline())
}

function onCancelViewOnly() {
  dialogShown.value = false
  emit('update:modelValue', false)
}

function onCancel() {
  attemptClose()
}

function onSave() {
  emit('save')
  emit('update:modelValue', false)
  toast.add({
    severity: 'success',
    summary: props.isNewReconciliation
      ? `Reconciliation #${props.reconciliationId} saved`
      : `Reconciliation #${props.reconciliationId} updated`,
    life: 4500,
    closable: true,
  })
}

function onRowActionTakenChange(row: ReconciliationEditTableRow, value: string | null) {
  if (value === 'Active') row.dateDiscontinued = null
}

/** Adds medications at the top of the table; returns the new row objects (for selection). */
function prependMedicationsFromCatalog(ids: string[]): ReconciliationEditTableRow[] {
  const seed = props.editSeed
  const byId = new Map(getAllMedications().map((m) => [m.id, m]))
  const existing = new Set(tableRows.value.map((r) => r.medicationId))
  const fallbackComment = props.isNewReconciliation ? '' : '—'
  const additions: ReconciliationEditTableRow[] = []
  for (const id of ids) {
    if (existing.has(id)) continue
    const m = byId.get(id)
    if (!m) continue
    existing.add(id)
    additions.push({
      medicationId: m.id,
      name: m.name,
      discrepancyType: seed?.discrepancyType ?? 'change-formulation',
      actionTaken: seed?.actionTaken ?? 'Active',
      dateDiscontinued: null,
      comments: props.isNewReconciliation
        ? ''
        : m.comments?.trim() || seed?.comment?.trim() || fallbackComment,
    })
  }
  if (additions.length === 0) return []
  tableRows.value = [...additions, ...tableRows.value]
  return additions
}

function openAddMedicationsPicker() {
  addMedicationsPickerSelection.value = []
  addMedicationsPickerSearch.value = ''
  addMedicationsPickerActiveOnly.value = false
  addMedicationsPickerOpen.value = true
}

function confirmAddMedications() {
  /** Snapshot before closing the picker (dialog teardown clears selection). */
  const snapshot = [...addMedicationsPickerSelection.value]
  const ids = snapshot.filter((m) => m.status === 'Active').map((m) => m.id)
  if (ids.length === 0) return
  const addedRows = prependMedicationsFromCatalog(ids)
  if (addedRows.length === 0) return
  addMedicationsPickerOpen.value = false
  void nextTick(() => {
    selectedRows.value = [...addedRows]
  })
  toast.add({
    severity: 'success',
    summary: `Added ${addedRows.length} medication${addedRows.length === 1 ? '' : 's'} to this reconciliation`,
    life: 3500,
    closable: true,
  })
}

function cancelAddMedicationsPicker() {
  addMedicationsPickerOpen.value = false
}

function onAddMedications() {
  openAddMedicationsPicker()
}

function onAddMedicationsMenuLink() {
  /* prototype */
}

function onAddMedicationsMenuPrint() {
  /* prototype */
}

function onTableRowMoreOptions() {
  /* prototype */
}
</script>

<template>
  <AcDialog
    :visible="dialogShown"
    modal
    :dismissable-mask="true"
    :closable="false"
    :draggable="false"
    append-to="body"
    :style="editModalShellStyle"
    class="rec-edit-modal"
    :class="{ 'rec-edit-modal--add-meds-inline': addMedicationsPickerOpen }"
    @update:visible="onDialogVisibleUpdate"
  >
    <template #header>
      <template v-if="addMedicationsPickerOpen">
        <div class="rec-edit-modal__header">
          <div class="rec-edit-modal__header-main">
            <h2 class="rec-edit-modal__title">Add Medications</h2>
            <AcButton
              icon="ph ph-x"
              class="p-button-text p-button-rounded rec-edit-modal__close"
              aria-label="Close"
              @click.stop="cancelAddMedicationsPicker"
            />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="rec-edit-modal__header">
          <div class="rec-edit-modal__header-main">
            <div class="rec-edit-modal__header-title-group">
              <h2 v-if="isNewReconciliation || isViewOnly" class="rec-edit-modal__title">
                Reconciliation #{{ reconciliationId }}
              </h2>
              <h2 v-else class="rec-edit-modal__title">{{ legacyEditTitle }}</h2>
              <AcDropdown
                :model-value="workflowStatus"
                :options="[...workflowStatusOptions]"
                option-label="label"
                option-value="value"
                append-to="body"
                :panel-style="overlayPanelStyle"
                panel-class="rec-edit-modal__status-panel"
                class="rec-edit-modal__status-dd"
                :hide-label="true"
                :disabled="isViewOnly"
                aria-label="Reconciliation status"
                @update:model-value="onWorkflowStatusPick"
              >
                <template #value="{ value }">
                  <span
                    v-if="value != null && value !== ''"
                    class="rec-edit-modal__status-chip"
                    :class="`rec-edit-modal__status-chip--${String(value)}`"
                  >
                    {{ workflowStatusLabel(value) }}
                  </span>
                </template>
                <template #option="{ option }">
                  <span>{{ option.label }}</span>
                </template>
              </AcDropdown>
            </div>
            <AcButton
              icon="ph ph-x"
              class="p-button-text p-button-rounded rec-edit-modal__close"
              aria-label="Close"
              @click.stop="onEditModalCloseClick"
            />
          </div>
          <div v-if="showAddMedicationsHeader" class="rec-edit-modal__header-actions-row">
            <AcSplitButton
              label="Add Medications"
              :model="addMedicationsMenuItems"
              :pt="{ menu: { root: { class: 'rec-edit-modal__add-meds-menu' } } }"
              menu-button-icon="ph ph-caret-down"
              class="rec-edit-modal__add-medications-split"
              @click="onAddMedications"
            />
          </div>
        </div>
      </template>
    </template>

    <div v-if="addMedicationsPickerOpen" class="rec-edit-modal__body">
      <p class="rec-edit-modal__add-meds-picker-context">{{ addMedicationsPickerHint }}</p>
      <div v-if="availableMedicationsForPicker.length > 0" class="rec-add-meds-picker__toolbar">
        <AcInputText
          v-model="addMedicationsPickerSearch"
          placeholder="Search medications..."
          icon="ph ph-magnifying-glass"
          icon-alignment="left"
          :hide-label="true"
          class="rec-add-meds-picker__search"
        />
        <div class="rec-add-meds-picker__filter-wrap">
          <AcButton
            icon="ph ph-funnel"
            class="p-button-secondary p-button-outlined rec-add-meds-picker__filter-btn"
            :class="{ 'rec-add-meds-picker__filter-btn--active': addMedicationsPickerActiveOnly }"
            aria-label="Show active medications only"
            :aria-pressed="addMedicationsPickerActiveOnly"
            @click="toggleAddMedicationsPickerActiveFilter"
          />
          <span v-if="addMedicationsPickerActiveOnly" class="rec-add-meds-picker__filter-badge" aria-hidden="true">1</span>
        </div>
      </div>
      <p
        v-if="availableMedicationsForPicker.length > 0 && filteredAddMedicationsPickerMedications.length === 0"
        class="rec-edit-modal__add-meds-picker-empty"
      >
        No medications match your search or filters.
      </p>
      <AcDataTable
        v-if="availableMedicationsForPicker.length > 0"
        v-model:selection="addMedicationsPickerSelection"
        :value="filteredAddMedicationsPickerMedications"
        data-key="id"
        paginator
        :rows="10"
        :rows-per-page-options="[10, 25, 50]"
        striped-rows
        scrollable
        scroll-height="min(420px, 45vh)"
        class="rec-add-meds-picker__table"
        paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
        current-page-report-template="{first}-{last} of {totalRecords}"
        :row-class="addMedicationsPickerRowClass"
      >
        <AcColumn selection-mode="multiple" header-style="width: 3rem" />
        <AcColumn field="name" header="Medication Name" sortable style="min-width: 12rem" />
        <AcColumn field="status" header="Status" sortable style="min-width: 10rem">
          <template #body="{ data }">
            <span
              class="rec-add-meds-picker__status"
              :class="`rec-add-meds-picker__status--${pickerMedStatusClass(data.status)}`"
            >
              {{ data.status }}
            </span>
          </template>
        </AcColumn>
        <AcColumn field="ingredientStrength" header="Ingredient strength" sortable style="min-width: 9rem" />
        <AcColumn field="route" header="Route" sortable style="min-width: 7rem" />
      </AcDataTable>
      <p v-if="availableMedicationsForPicker.length === 0" class="rec-edit-modal__add-meds-picker-empty">
        No additional medications are available to add.
      </p>
    </div>

    <div v-else class="rec-edit-modal__body">
      <div v-if="!showBulkPanel" class="rec-edit-modal__fields">
        <AcInputText
          v-model="recipient"
          label="Recipient"
          placeholder="Add Recipient"
          class="rec-edit-modal__field"
          :disabled="isViewOnly"
        />
        <AcCalendar
          v-model="receivedDate"
          label="Received Date"
          placeholder="Select date..."
          date-format="yy/mm/dd"
          show-icon
          append-to="body"
          :panel-style="overlayPanelStyle"
          class="rec-edit-modal__field"
          :disabled="isViewOnly"
        />
      </div>

      <section v-if="showBulkPanel" class="rec-edit-modal__bulk" aria-label="Bulk edit selected medications">
        <div class="rec-edit-modal__bulk-grid">
          <AcDropdown
            v-model="bulkDiscrepancyType"
            label="Discrepancy type"
            :options="discrepancyOptions"
            option-label="label"
            option-value="value"
            append-to="body"
            :panel-style="overlayPanelStyle"
            required
            class="rec-edit-modal__bulk-field"
          />
          <AcDropdown
            v-model="bulkActionTaken"
            label="Action"
            :options="actionOptions"
            option-label="label"
            option-value="value"
            append-to="body"
            :panel-style="overlayPanelStyle"
            required
            class="rec-edit-modal__bulk-field"
          />
          <AcCalendar
            v-model="bulkDateDiscontinued"
            label="Date Discontinued"
            placeholder="Select if discontinued"
            date-format="yy/mm/dd"
            show-icon
            append-to="body"
            :panel-style="overlayPanelStyle"
            :disabled="bulkActionTaken === 'Active'"
            :required="bulkActionTaken === 'Discontinued'"
            class="rec-edit-modal__bulk-field"
          />
        </div>
        <AcMultiSelect
          v-model="bulkMedIds"
          label="Medications"
          :options="medicationMultiOptions"
          option-label="label"
          option-value="value"
          display="chip"
          :show-toggle-all="false"
          filter
          append-to="body"
          :panel-style="overlayPanelStyle"
          class="rec-edit-modal__bulk-field rec-edit-modal__bulk-field--meds"
        >
          <template #value="{ value, placeholder }">
            <div class="rec-edit-modal__med-chips">
              <AcChip
                v-for="id in normalizeSelectedIds(value)"
                :key="id"
                class="rec-edit-modal__med-chip"
                :label="medicationLabelForId(id)"
                removable
                @remove="() => removeMedId(id)"
              />
              <span
                v-if="normalizeSelectedIds(value).length === 0 && placeholder"
                class="rec-edit-modal__med-placeholder"
              >
                {{ placeholder }}
              </span>
            </div>
          </template>
        </AcMultiSelect>
        <AcTextarea v-model="bulkComment" label="Comment" :rows="4" auto-resize class="rec-edit-modal__bulk-comment" />
        <div class="rec-edit-modal__bulk-actions">
          <AcButton label="Apply to selected" @click="applyBulkToSelection" />
        </div>
      </section>

      <AcDataTable
        v-model:selection="selectedRows"
        :value="tableRows"
        data-key="medicationId"
        striped-rows
        scrollable
        scroll-height="min(420px, 50vh)"
        class="rec-edit-modal__table"
      >
        <AcColumn v-if="!isViewOnly" selection-mode="multiple" header-style="width: 3rem" />
        <AcColumn field="name" header="Medication Name" sortable style="min-width: 11rem" />
        <AcColumn field="discrepancyType" header="Discrepancy Type" sortable style="min-width: 12rem">
          <template #body="{ data }">
            <AcDropdown
              v-model="data.discrepancyType"
              :options="discrepancyOptions"
              option-label="label"
              option-value="value"
              append-to="body"
              :panel-style="overlayPanelStyle"
              :hide-label="true"
              :disabled="isViewOnly"
              class="rec-edit-modal__cell-dd"
            >
              <template v-if="isViewOnly" #value="{ value }">
                <span class="rec-edit-modal__cell-readonly-text">{{ discrepancyOptionLabel(value) }}</span>
              </template>
            </AcDropdown>
          </template>
        </AcColumn>
        <AcColumn field="actionTaken" header="Action" sortable style="min-width: 9rem">
          <template #body="{ data }">
            <AcDropdown
              v-model="data.actionTaken"
              :options="actionOptions"
              option-label="label"
              option-value="value"
              append-to="body"
              :panel-style="overlayPanelStyle"
              :hide-label="true"
              :disabled="isViewOnly"
              class="rec-edit-modal__cell-dd"
              @update:model-value="(v) => onRowActionTakenChange(data, v)"
            >
              <template v-if="isViewOnly" #value="{ value }">
                <span class="rec-edit-modal__cell-readonly-text">{{ value }}</span>
              </template>
            </AcDropdown>
          </template>
        </AcColumn>
        <AcColumn field="dateDiscontinued" header="Date Discontinued" sortable style="min-width: 10rem">
          <template #body="{ data }">
            <AcCalendar
              v-model="data.dateDiscontinued"
              placeholder="Select if discontinued"
              date-format="yy/mm/dd"
              show-icon
              append-to="body"
              :panel-style="overlayPanelStyle"
              :hide-label="true"
              :disabled="isViewOnly || data.actionTaken === 'Active'"
              class="rec-edit-modal__cell-cal"
            />
          </template>
        </AcColumn>
        <AcColumn
          field="comments"
          header="Comments"
          sortable
          header-class="rec-edit-modal__comments-col"
          body-class="rec-edit-modal__comments-col"
          header-style="width: 500px; max-width: 500px; min-width: 500px"
          body-style="width: 500px; max-width: 500px; min-width: 500px"
        >
          <template #body="{ data }">
            <div class="rec-edit-modal__comment-cell">
              <div
                class="rec-edit-modal__comment-cell-edit"
                :class="{
                  'rec-edit-modal__comment-cell-edit--muted':
                    commentCellLooksEmpty(data.comments) && !commentExpandedByMedId[data.medicationId],
                  'rec-edit-modal__comment-cell-edit--expanded': commentExpandedByMedId[data.medicationId],
                }"
              >
                <template v-if="commentExpandedByMedId[data.medicationId]">
                  <AcTextarea
                    v-if="!isViewOnly"
                    v-model="data.comments"
                    :hide-label="true"
                    :rows="5"
                    auto-resize
                    placeholder="Add comment…"
                    class="rec-edit-modal__comment-inline-field"
                  />
                  <span v-else class="rec-edit-modal__comment-full">{{ commentCellDisplay(data.comments) }}</span>
                </template>
                <template v-else>
                  <div class="rec-edit-modal__comment-preview-row">
                    <span
                      class="rec-edit-modal__comment-ellipsis"
                      :class="{
                        'rec-edit-modal__comment-ellipsis--collapsed':
                          !commentCellLooksEmpty(data.comments),
                      }"
                      :title="commentCellTitle(data.comments)"
                    >{{ commentCellDisplay(data.comments) }}</span>
                    <button
                      type="button"
                      class="rec-edit-modal__comment-more"
                      :aria-label="isViewOnly ? 'See more' : 'Edit comment'"
                      @click="onCommentSeeMoreClick(data, $event)"
                    >
                      {{ isViewOnly ? 'See more' : 'Edit' }}
                    </button>
                  </div>
                </template>
                <div v-if="commentExpandedByMedId[data.medicationId]" class="rec-edit-modal__comment-actions">
                  <button
                    type="button"
                    class="rec-edit-modal__comment-more"
                    aria-label="See less"
                    @click="onCommentSeeLessClick(data.medicationId, $event)"
                  >
                    See less
                  </button>
                </div>
              </div>
            </div>
          </template>
        </AcColumn>
        <AcColumn
          v-if="showRowActionsColumn"
          frozen
          align-frozen="right"
          header-style="width: 3.5rem; min-width: 3.5rem"
          body-style="width: 3.5rem; min-width: 3.5rem; text-align: center"
        >
          <template #header>
            <span class="rec-edit-modal__actions-th ph ph-dots-three-vertical" aria-hidden="true" />
            <span class="rec-edit-modal__sr-only">Row actions</span>
          </template>
          <template #body>
            <AcButton
              icon="ph ph-dots-three-vertical"
              class="p-button-text p-button-rounded p-button-sm"
              aria-label="Row actions"
              @click="onTableRowMoreOptions"
            />
          </template>
        </AcColumn>
      </AcDataTable>
    </div>

    <template #footer>
      <template v-if="addMedicationsPickerOpen">
        <div class="rec-edit-modal__add-meds-picker-footer">
          <AcButton
            label="Cancel"
            class="p-button-secondary p-button-outlined"
            @click="cancelAddMedicationsPicker"
          />
          <AcButton
            label="Add"
            :disabled="
              addMedicationsPickerSelection.length === 0 || availableMedicationsForPicker.length === 0
            "
            @click="confirmAddMedications"
          />
        </div>
      </template>
      <template v-else>
        <div class="rec-edit-modal__footer" :class="{ 'rec-edit-modal__footer--edit': !isViewOnly }">
          <template v-if="isViewOnly">
            <AcButton label="Close" class="p-button-secondary p-button-outlined" @click="onCancelViewOnly" />
            <AcButton label="Edit" @click="onSwitchToEdit" />
          </template>
          <template v-else>
            <p
              v-if="bulkApplyConfirmation"
              class="rec-edit-modal__footer-bulk-confirm"
              role="status"
              aria-live="polite"
            >
              {{ bulkApplyConfirmation }}
            </p>
            <div class="rec-edit-modal__footer-actions">
              <AcButton label="Cancel" class="p-button-secondary p-button-outlined" @click="onCancel" />
              <AcButton label="Save" :disabled="!isDirty" @click="onSave" />
            </div>
          </template>
        </div>
      </template>
    </template>
  </AcDialog>

  <AcDialog
    v-model:visible="discardConfirmOpen"
    modal
    :dismissable-mask="true"
    :closable="true"
    append-to="body"
    :base-z-index="discardDialogBaseZIndex"
    :style="discardDialogStyle"
    class="rec-edit-modal__discard-dlg"
  >
    <template #header>
      <span class="rec-edit-modal__discard-title">Discard Changes?</span>
    </template>
    <div class="rec-edit-modal__discard-body">
      <p>If you cancel now, you will lose your changes.</p>
      <p>Are you sure you want to discard them?</p>
    </div>
    <template #footer>
      <div class="rec-edit-modal__discard-footer">
        <AcButton label="No, Go Back" class="p-button-secondary p-button-outlined" @click="onDiscardCancel" />
        <AcButton label="Yes, Discard" @click="onDiscardConfirm" />
      </div>
    </template>
  </AcDialog>

  <AcDialog
    :visible="resolveReconciliationOpen"
    modal
    :dismissable-mask="true"
    :closable="true"
    append-to="body"
    :base-z-index="resolveReconciliationDialogBaseZIndex"
    :style="resolveDialogStyle"
    class="rec-resolve-modal"
    @update:visible="onResolveDialogVisibleUpdate"
  >
    <template #header>
      <span class="rec-resolve-modal__title">Resolve Reconciliation</span>
    </template>
    <div class="rec-resolve-modal__body">
      <div class="rec-resolve-modal__warn" role="alert">
        <span class="ph ph-warning rec-resolve-modal__warn-icon" aria-hidden="true" />
        <p class="rec-resolve-modal__warn-text">
          Are you sure that you want to <strong>resolve this reconciliation</strong>? This action cannot be
          undone.
        </p>
      </div>

      <fieldset class="rec-resolve-modal__fieldset">
        <legend class="rec-resolve-modal__legend">This Reconciliation Is:</legend>
        <div class="rec-resolve-modal__radio-row">
          <AcRadioButton
            v-model="resolveKind"
            input-id="rec-resolve-kind-resolved"
            name="rec-resolve-kind"
            value="resolved"
          />
          <label class="rec-resolve-modal__radio-label" for="rec-resolve-kind-resolved">Resolved</label>
          <button
            type="button"
            class="rec-resolve-modal__info"
            aria-label="Resolved: updates the medication profile"
            title="This will update the medication profile"
          >
            <span class="ph ph-info" aria-hidden="true" />
          </button>
        </div>
        <div class="rec-resolve-modal__radio-row">
          <AcRadioButton
            v-model="resolveKind"
            input-id="rec-resolve-kind-error"
            name="rec-resolve-kind"
            value="entered-in-error"
          />
          <label class="rec-resolve-modal__radio-label" for="rec-resolve-kind-error">Entered in Error</label>
          <button
            type="button"
            class="rec-resolve-modal__info"
            aria-label="Entered in Error: does not update the medication profile"
            title="This won't update the medication profile"
          >
            <span class="ph ph-info" aria-hidden="true" />
          </button>
        </div>
      </fieldset>

      <AcTextarea v-model="resolveComment" label="Comment" :rows="4" auto-resize class="rec-resolve-modal__comment" />
    </div>
    <template #footer>
      <div class="rec-resolve-modal__footer">
        <AcButton label="Cancel" class="p-button-secondary p-button-outlined" @click="onResolveCancel" />
        <AcButton label="Save" @click="onResolveSave" />
      </div>
    </template>
  </AcDialog>
</template>

<style scoped>
.rec-edit-modal__header {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  width: 100%;
  min-width: 0;
}

.rec-edit-modal__header-main {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-width: 0;
}

.rec-edit-modal__header-title-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  min-width: 0;
  flex: 1;
}

.rec-edit-modal__close {
  flex-shrink: 0;
}

.rec-edit-modal__header-actions-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 0.5rem 0;
  margin-top: 0.75rem;
  border-top: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
}

.rec-edit-modal__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: #1f2937;
}

.rec-edit-modal__add-medications-split {
  flex-shrink: 0;
}

.rec-edit-modal__add-medications-split :deep(.p-splitbutton) {
  display: inline-flex;
  align-items: stretch;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.06);
  background: #f3f4f6;
}

.rec-edit-modal__add-medications-split :deep(.p-button) {
  background: #f3f4f6;
  border: none;
  color: #1e293b;
  font-weight: 600;
  font-size: 0.875rem;
}

.rec-edit-modal__add-medications-split :deep(.p-button:enabled:hover) {
  background: #e5e7eb;
  color: #0f172a;
}

.rec-edit-modal__add-medications-split :deep(.p-splitbutton-defaultbutton) {
  border-radius: 0;
  padding-left: 0.9rem;
  padding-right: 0.5rem;
}

.rec-edit-modal__add-medications-split :deep(.p-splitbutton-menubutton) {
  border-radius: 0;
  border-left: 1px solid #d1d5db;
  padding-left: 0.45rem;
  padding-right: 0.55rem;
  min-width: 2.25rem;
}

.rec-edit-modal__add-medications-split :deep(.p-splitbutton-menubutton .p-button-icon) {
  color: #334155;
}

.rec-edit-modal__status-dd :deep(.p-dropdown) {
  min-width: 8.5rem;
}

.rec-edit-modal__status-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.25;
  border: 1px solid transparent;
}

.rec-edit-modal__status-chip--sent {
  background: #ede9fe;
  color: #4c1d95;
  border-color: #ddd6fe;
}

.rec-edit-modal__status-chip--received {
  background: #d1fae5;
  color: #065f46;
  border-color: #a7f3d0;
}

.rec-edit-modal__status-chip--active {
  background: var(--success-bg-subtle, #f2fcf6);
  color: var(--success-text-subtle, #145d2a);
  border-color: var(--success-border-subtle, #c0f2d0);
}

.rec-edit-modal__status-chip--follow-up-required {
  background: #ffedd5;
  color: #9a3412;
  border-color: #fed7aa;
}

.rec-edit-modal__status-chip--resolved {
  background: #e2e8f0;
  color: #334155;
  border-color: #cbd5e1;
}

.rec-edit-modal__body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-top: 0.25rem;
}

.rec-edit-modal__bulk {
  padding: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fafafa;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.rec-edit-modal__bulk-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem 1rem;
  align-items: flex-start;
}

@media (max-width: 720px) {
  .rec-edit-modal__bulk-grid {
    grid-template-columns: 1fr;
  }
}

.rec-edit-modal__bulk-field {
  min-width: 0;
}

.rec-edit-modal__bulk-field--meds {
  width: 100%;
}

.rec-edit-modal__bulk-comment {
  width: 100%;
}

.rec-edit-modal__bulk-actions {
  display: flex;
  justify-content: flex-end;
}

.rec-edit-modal__med-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  min-height: 2rem;
}

.rec-edit-modal__med-chip {
  max-width: 100%;
}

.rec-edit-modal__med-placeholder {
  font-size: 0.875rem;
  color: #9ca3af;
}

.rec-edit-modal__fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

@media (max-width: 640px) {
  .rec-edit-modal__fields {
    grid-template-columns: 1fr;
  }
}

.rec-edit-modal__field {
  min-width: 0;
}

.rec-edit-modal__table {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
}

.rec-edit-modal__table :deep(.p-datatable-thead > tr > th) {
  font-size: 0.8125rem;
  background: #fafafa;
  color: #374151;
  font-weight: 600;
}

.rec-edit-modal__table :deep(.p-datatable-tbody > tr > td) {
  font-size: 0.8125rem;
  vertical-align: middle;
}

.rec-edit-modal__table :deep(.p-datatable-thead > tr > th.p-frozen-column) {
  background: #fafafa;
  box-shadow: -6px 0 10px -4px rgba(0, 0, 0, 0.1);
  z-index: 2;
}

.rec-edit-modal__table :deep(.p-datatable-tbody > tr > td.p-frozen-column) {
  background-color: #fff;
  box-shadow: -6px 0 10px -4px rgba(0, 0, 0, 0.08);
  z-index: 1;
}

.rec-edit-modal__table :deep(.p-datatable-tbody > tr:nth-child(even) > td.p-frozen-column) {
  background-color: #fafafa;
}

.rec-edit-modal__actions-th {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-size: 1rem;
  color: #9ca3af;
}

.rec-edit-modal__sr-only {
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

.rec-edit-modal__table :deep(th.rec-edit-modal__comments-col),
.rec-edit-modal__table :deep(td.rec-edit-modal__comments-col),
.rec-edit-modal__table :deep(.rec-edit-modal__comments-col) {
  width: 500px !important;
  max-width: 500px !important;
  min-width: 500px !important;
  box-sizing: border-box;
}

.rec-edit-modal__table :deep(td.rec-edit-modal__comments-col),
.rec-edit-modal__table :deep(td .rec-edit-modal__comments-col) {
  overflow: visible;
  vertical-align: top;
}

.rec-edit-modal__cell-dd :deep(.p-dropdown),
.rec-edit-modal__cell-cal :deep(.p-calendar) {
  width: 100%;
  min-width: 0;
}

.rec-edit-modal__comment-cell {
  display: flex;
  align-items: stretch;
  gap: 0.35rem;
  min-width: 0;
  max-width: 100%;
}

.rec-edit-modal__comment-cell-edit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.35rem;
  min-width: 0;
  flex: 1;
  width: 100%;
  margin: -0.2rem;
  padding: 0.2rem;
  border-radius: 6px;
}

.rec-edit-modal__comment-cell-edit:hover {
  background: #f9fafb;
}

.rec-edit-modal__comment-cell-edit:focus {
  outline: none;
}

.rec-edit-modal__comment-cell-edit:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 1px;
}

.rec-edit-modal__comment-preview-row {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  gap: 0;
  width: 100%;
  min-width: 0;
}

.rec-edit-modal__comment-preview-row .rec-edit-modal__comment-ellipsis {
  flex: 1 1 auto;
  min-width: 0;
  padding-right: 0.25rem;
}

.rec-edit-modal__comment-preview-row .rec-edit-modal__comment-more {
  flex: 0 0 auto;
  flex-shrink: 0;
  align-self: flex-end;
  margin-left: auto;
  position: sticky;
  right: 0;
  z-index: 2;
  padding-left: 0.5rem;
  padding-right: 0.05rem;
  /* Cover scrolling text so the control stays readable at the right edge */
  background-color: #ffffff;
  box-shadow: -10px 0 14px 6px #ffffff;
}

.rec-edit-modal__table :deep(.p-datatable-tbody > tr:nth-child(even) .rec-edit-modal__comment-preview-row .rec-edit-modal__comment-more) {
  background-color: #fafafa;
  box-shadow: -10px 0 14px 6px #fafafa;
}

.rec-edit-modal__comment-actions {
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
  margin-top: 0.25rem;
}

.rec-edit-modal__comment-full {
  display: block;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: #374151;
  line-height: 1.45;
}

.rec-edit-modal__comment-inline-field {
  width: 100%;
  min-width: 0;
}

.rec-edit-modal__comment-inline-field :deep(.acds-fieldwrapper),
.rec-edit-modal__comment-inline-field :deep(textarea) {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

.rec-edit-modal__cell-readonly-text {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rec-edit-modal__comment-ellipsis {
  min-width: 0;
  color: #374151;
  line-height: 1.4;
  word-break: break-word;
}

.rec-edit-modal__comment-ellipsis--collapsed {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rec-edit-modal__comment-cell-edit--muted .rec-edit-modal__comment-ellipsis {
  color: #9ca3af;
}

.rec-edit-modal__comment-more {
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  flex: 0 0 auto;
  white-space: nowrap;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1976d2;
  cursor: pointer;
  text-decoration: none;
}

.rec-edit-modal__comment-more:hover {
  text-decoration: underline;
}

.rec-edit-modal__footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
}

.rec-edit-modal__footer--edit {
  justify-content: flex-start;
  align-items: center;
  flex-wrap: wrap;
  row-gap: 0.35rem;
  column-gap: 1rem;
}

.rec-edit-modal__footer-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
  margin-left: auto;
}

.rec-edit-modal__footer-bulk-confirm {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.35;
  font-weight: 600;
  color: #047857;
  min-width: 0;
  flex: 1 1 auto;
}

.rec-edit-modal__discard-title {
  font-weight: 700;
  font-size: 1.05rem;
  color: #1e3a5f;
}

.rec-edit-modal__discard-body {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: #4b5563;
}

.rec-edit-modal__discard-body p {
  margin: 0 0 0.5rem;
}

.rec-edit-modal__discard-body p:last-child {
  margin-bottom: 0;
}

.rec-edit-modal__discard-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
}

.rec-edit-modal__add-meds-picker-title {
  font-weight: 700;
  font-size: 1rem;
  color: #1f2937;
}

.rec-edit-modal__add-meds-picker-context {
  margin: 0 0 1rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: #9ca3af;
}

.rec-add-meds-picker__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.rec-add-meds-picker__search {
  flex: 1;
  min-width: 12rem;
}

.rec-add-meds-picker__filter-wrap {
  position: relative;
  flex-shrink: 0;
}

.rec-add-meds-picker__filter-btn--active {
  border-color: #2563eb !important;
  color: #1d4ed8 !important;
}

.rec-add-meds-picker__filter-badge {
  position: absolute;
  top: -0.35rem;
  right: -0.35rem;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.25rem;
  border-radius: 9999px;
  background: #2563eb;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.1rem;
  text-align: center;
}

.rec-add-meds-picker__table {
  width: 100%;
}

.rec-add-meds-picker__table :deep(tr.rec-add-meds-picker__row--muted) {
  color: #9ca3af;
}

.rec-add-meds-picker__table :deep(tr.rec-add-meds-picker__row--muted .rec-add-meds-picker__status) {
  opacity: 0.9;
}

.rec-add-meds-picker__status {
  display: inline-block;
  padding: 0.3rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
}

.rec-add-meds-picker__status--active {
  background: #d8f5e8;
  color: #0d5c4d;
}

.rec-add-meds-picker__status--discontinued {
  background: #e8eaee;
  color: #4b5563;
}

.rec-edit-modal__add-meds-picker-empty {
  margin: 0.75rem 0 0;
  font-size: 0.875rem;
  color: #6b7280;
}

.rec-edit-modal__add-meds-picker-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
}

.rec-resolve-modal__title {
  font-weight: 700;
  font-size: 1.05rem;
  color: #1f2937;
}

.rec-resolve-modal__body {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.rec-resolve-modal__warn {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 0.5rem 0;
}

.rec-resolve-modal__warn-icon {
  flex-shrink: 0;
  font-size: 1.75rem;
  color: #d97706;
  line-height: 1.2;
  margin-top: 0.1rem;
}

.rec-resolve-modal__warn-text {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: #374151;
}

.rec-resolve-modal__fieldset {
  margin: 0;
  padding: 0;
  border: none;
  min-width: 0;
}

.rec-resolve-modal__legend {
  padding: 0;
  margin: 0 0 0.65rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #6b7280;
}

.rec-resolve-modal__radio-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
}

.rec-resolve-modal__radio-row:last-child {
  margin-bottom: 0;
}

.rec-resolve-modal__radio-label {
  font-size: 0.9375rem;
  color: #1f2937;
  cursor: pointer;
}

.rec-resolve-modal__info {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0.15rem;
  border: none;
  background: none;
  color: #64748b;
  cursor: default;
  border-radius: 4px;
}

.rec-resolve-modal__info:hover {
  color: #334155;
  background: #f1f5f9;
}

.rec-resolve-modal__info .ph-info {
  font-size: 1rem;
}

.rec-resolve-modal__comment {
  width: 100%;
}

.rec-resolve-modal__footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
}
</style>

<style>
.rec-edit-modal__status-panel {
  margin-top: 0.35rem;
  padding: 0.35rem 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
}

.rec-edit-modal__add-meds-menu.p-tieredmenu {
  margin-top: 0.35rem;
  padding: 0.35rem 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
}

.rec-edit-modal__add-meds-menu.p-tieredmenu .p-menuitem-link {
  padding: 0.65rem 1rem;
}
</style>
