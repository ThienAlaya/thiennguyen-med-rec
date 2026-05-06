<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AcCalendar,
  AcChip,
  AcDialog,
  AcDropdown,
  AcMultiSelect,
  AcTextarea,
} from '@alayacare/alaya-design-system'
import type { MedicationRow } from '@/types/medication'
import { getReconciliationEditSeed, type ReconciliationEditSeed } from '@/data/reconciliations'
import { useReconciliationDraftStore } from '@/stores/reconciliationDraft'

/** Chip text in the Medications field (compact; avoids duplicating strength when it is already in the name). */
function medicationChipLabel(m: MedicationRow): string {
  const name = m.name.replace(/\s*\([^)]*\)\s*$/, '').trim()
  const strength = m.ingredientStrength.trim()
  if (!strength) return name
  const strengthCompact = strength.replace(/\s+/g, '')
  const nameNorm = name.toLowerCase().replace(/\s+/g, '')
  const strengthNorm = strengthCompact.toLowerCase()
  if (nameNorm.includes(strengthNorm)) return name
  return `${name} ${strengthCompact}`
}

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    medications: MedicationRow[]
    /** When set, dialog shows an existing reconciliation (no new draft number). */
    reconciliationUid?: number | null
    /** Medication row id used to pick the correct demo snapshot (same UID can appear on different rows). */
    reconciliationAnchorMedicationId?: string | null
    /**
     * When set (e.g. reconciliations list drill-in), overrides `getReconciliationEditSeed` for form fields
     * and multiselect ids — supports synthetic demo data per reconciliation #.
     */
    overlayEditSeed?: ReconciliationEditSeed | null
  }>(),
  { reconciliationUid: null, reconciliationAnchorMedicationId: null, overlayEditSeed: null },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const innerVisible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const reconciliationDraft = useReconciliationDraftStore()

/** Shown before first open; overwritten when the dialog opens. */
const sessionReconciliationNumber = ref(32)

/** Matches production-style medication reconciliation discrepancy types (prototype). */
const discrepancyOptions = [
  { label: 'Not set', value: 'not-set' },
  { label: 'Allergy to prescribed medication', value: 'allergy' },
  { label: 'Client not taking medication on source list', value: 'client-not-taking-source' },
  { label: 'Client taking medication not on source list', value: 'client-taking-not-on-source' },
  { label: 'Dose different', value: 'dose-different' },
  { label: 'Drug interaction', value: 'drug-interaction' },
  { label: 'Duplicate of medication', value: 'duplicate' },
  { label: 'Expired medication', value: 'expired' },
  { label: 'Change in formulation', value: 'change-formulation' },
  { label: 'Formulation incorrect or omitted', value: 'formulation' },
  { label: 'Frequency different', value: 'frequency-different' },
  { label: 'None', value: 'none' },
  { label: 'Other', value: 'other' },
  { label: 'Route Different', value: 'route-different' },
]

/** Overlays (kept for disabled control chrome; panels do not open while view-only). */
const overlayPanelStyle = { zIndex: 5000 }

/** Header workflow status dropdown panel. */
const statusPanelStyle = { ...overlayPanelStyle, minWidth: '220px' }

/** Wide overlay; options stay one line and extend horizontally (scroll if needed). */
const discrepancyPanelStyle = {
  ...overlayPanelStyle,
  maxWidth: 'min(calc(100vw - 2rem), 1100px)',
  width: 'max-content',
  minWidth: 'min(100%, 22rem)',
}

const actionOptions = [
  { label: 'Active', value: 'Active' },
  { label: 'Discontinued', value: 'Discontinued' },
]

const workflowStatusOptions = [
  { label: 'Sent', value: 'sent' },
  { label: 'Received', value: 'received' },
  { label: 'Active', value: 'active' },
  { label: 'Follow-Up Required', value: 'follow-up-required' },
  { label: 'Resolved', value: 'resolved' },
] as const

function workflowStatusLabel(value: unknown): string {
  if (typeof value !== 'string') return ''
  const opt = workflowStatusOptions.find((o) => o.value === value)
  return opt?.label ?? value
}

function discrepancyOptionLabel(value: unknown): string {
  if (typeof value !== 'string') return ''
  const opt = discrepancyOptions.find((o) => o.value === value)
  return opt?.label ?? value
}

const discrepancyType = ref('not-set')
const actionTaken = ref('Active')
const dateDiscontinued = ref<Date | null>(new Date(2025, 6, 24))
const selectedMedicationIds = ref<string[]>([])
const workflowStatus = ref<(typeof workflowStatusOptions)[number]['value']>('sent')
const comment = ref(
  'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia',
)

function medicationLabelForId(id: string): string {
  const m = props.medications.find((x) => x.id === id)
  return m ? medicationChipLabel(m) : id
}

function normalizeSelectedIds(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
  if (typeof v === 'string' && v.length > 0) return [v]
  return []
}

const medicationMultiOptions = computed(() =>
  props.medications.map((m) => ({
    label: medicationChipLabel(m),
    value: m.id,
  })),
)

function applyFormFromReconciliationSeed(
  uid: number,
  anchorMedicationId: string | null | undefined,
  overrideSeed: ReconciliationEditSeed | null | undefined,
) {
  const anchor = anchorMedicationId ?? ''
  const seed = overrideSeed ?? getReconciliationEditSeed(uid, anchor)
  if (seed) {
    discrepancyType.value = seed.discrepancyType
    actionTaken.value = seed.actionTaken
    if (workflowStatusOptions.some((o) => o.value === seed.workflowStatus)) {
      workflowStatus.value = seed.workflowStatus as (typeof workflowStatusOptions)[number]['value']
    }
    comment.value = seed.comment
    return
  }
  discrepancyType.value = 'not-set'
  actionTaken.value = 'Active'
  workflowStatus.value = 'sent'
  const anchorRow = props.medications.find((m) => m.id === anchor)
  const rowComment = anchorRow?.comments?.trim()
  comment.value =
    rowComment && rowComment.length > 0
      ? rowComment
      : 'Reconciliation details for this medication will appear here (prototype).'
}

function resetNewReconcileFormDefaults() {
  discrepancyType.value = 'not-set'
  actionTaken.value = 'Active'
  workflowStatus.value = 'sent'
  dateDiscontinued.value = new Date(2025, 6, 24)
  comment.value =
    'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia'
}

watch(
  () =>
    [
      props.modelValue,
      props.reconciliationUid,
      props.reconciliationAnchorMedicationId,
      props.overlayEditSeed,
      props.medications.map((m) => m.id).join('|'),
    ] as const,
  () => {
    if (!props.modelValue) {
      return
    }
    const uid = props.reconciliationUid
    if (uid != null) {
      sessionReconciliationNumber.value = uid
      const anchorId = props.reconciliationAnchorMedicationId ?? ''
      const seed = props.overlayEditSeed ?? getReconciliationEditSeed(uid, anchorId)
      applyFormFromReconciliationSeed(uid, anchorId, props.overlayEditSeed)
      const allowed = new Set(props.medications.map((m) => m.id))
      if (seed) {
        selectedMedicationIds.value = seed.medicationIds.filter((id) => allowed.has(id))
      } else {
        const single = anchorId && allowed.has(anchorId) ? [anchorId] : props.medications.map((m) => m.id)
        selectedMedicationIds.value = single
      }
    } else {
      sessionReconciliationNumber.value = reconciliationDraft.takeNextReconciliationNumber()
      resetNewReconcileFormDefaults()
      selectedMedicationIds.value = props.medications.map((m) => m.id)
    }
  },
  { immediate: true, flush: 'sync' },
)
</script>

<template>
  <AcDialog
    v-model:visible="innerVisible"
    modal
    :dismissable-mask="true"
    :closable="true"
    :draggable="false"
    :style="{ width: 'min(1100px, calc(100vw - 2rem))' }"
    class="med-reconcile-dialog"
    append-to="body"
  >
    <template #header>
      <div class="med-reconcile-dialog__header">
        <div class="med-reconcile-dialog__header-main">
          <h2 id="med-reconcile-title" class="med-reconcile-dialog__title">
            Reconciliation #{{ sessionReconciliationNumber }}
          </h2>
          <AcDropdown
            v-model="workflowStatus"
            :options="[...workflowStatusOptions]"
            option-label="label"
            option-value="value"
            append-to="body"
            :panel-style="statusPanelStyle"
            panel-class="med-reconcile-status-panel"
            class="med-reconcile-dialog__status-dd"
            :hide-label="true"
            aria-label="Reconciliation status"
          >
            <template #value="{ value }">
              <span
                v-if="value != null && value !== ''"
                class="med-reconcile-status-chip"
                :class="`med-reconcile-status-chip--${String(value)}`"
              >
                {{ workflowStatusLabel(value) }}
              </span>
            </template>
            <template #option="{ option }">
              <span class="med-reconcile-status-panel__option">{{ option.label }}</span>
            </template>
          </AcDropdown>
        </div>
      </div>
    </template>

    <div class="med-reconcile-dialog__body" role="region" aria-label="Reconciliation details (read-only)">
      <div class="med-reconcile-dialog__row med-reconcile-dialog__row--top">
        <AcDropdown
          v-model="discrepancyType"
          label="Discrepancy type"
          :options="discrepancyOptions"
          option-label="label"
          option-value="value"
          append-to="body"
          :panel-style="discrepancyPanelStyle"
          panel-class="med-reconcile-dialog__discrepancy-panel"
          disabled
          class="med-reconcile-dialog__field med-reconcile-dialog__field--discrepancy med-reconcile-dialog__discrepancy-dd"
        >
          <template #value="{ value }">
            <span class="med-reconcile-dialog__discrepancy-value" :title="discrepancyOptionLabel(value)">
              {{ discrepancyOptionLabel(value) }}
            </span>
          </template>
        </AcDropdown>
        <AcDropdown
          v-model="actionTaken"
          label="Action"
          :options="actionOptions"
          option-label="label"
          option-value="value"
          append-to="body"
          :panel-style="overlayPanelStyle"
          disabled
          class="med-reconcile-dialog__field"
        />
        <AcCalendar
          v-model="dateDiscontinued"
          label="Date Discontinued"
          date-format="yy/mm/dd"
          show-icon
          append-to="body"
          :panel-style="overlayPanelStyle"
          disabled
          class="med-reconcile-dialog__field"
        />
        <AcMultiSelect
          v-model="selectedMedicationIds"
          label="Medications"
          :options="medicationMultiOptions"
          option-label="label"
          option-value="value"
          display="chip"
          :show-toggle-all="false"
          :filter="false"
          disabled
          append-to="body"
          :panel-style="overlayPanelStyle"
          class="med-reconcile-dialog__field med-reconcile-dialog__field--meds med-reconcile-dialog__meds-ms"
        >
          <template #value="{ value, placeholder }">
            <div class="med-reconcile-dialog__med-chips">
              <AcChip
                v-for="id in normalizeSelectedIds(value)"
                :key="id"
                class="med-reconcile-dialog__med-chip"
                :label="medicationLabelForId(id)"
              />
              <span
                v-if="normalizeSelectedIds(value).length === 0 && placeholder"
                class="med-reconcile-dialog__med-placeholder"
              >
                {{ placeholder }}
              </span>
            </div>
          </template>
        </AcMultiSelect>
      </div>

      <AcTextarea
        v-model="comment"
        label="Comment"
        rows="4"
        auto-resize
        readonly
        class="med-reconcile-dialog__comment"
      />
    </div>
  </AcDialog>
</template>

<style scoped>
.med-reconcile-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  padding-right: 0.25rem;
}

.med-reconcile-dialog__header-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  min-width: 0;
}

.med-reconcile-dialog__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: #1f2937;
}

.med-reconcile-dialog__status-dd {
  flex-shrink: 0;
}

.med-reconcile-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding-top: 0.25rem;
}

.med-reconcile-dialog__row {
  display: grid;
  gap: 1rem;
}

.med-reconcile-dialog__row--top {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (min-width: 640px) {
  .med-reconcile-dialog__row--top {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.med-reconcile-dialog__field {
  min-width: 0;
}

.med-reconcile-dialog__field--meds {
  grid-column: 1 / -1;
}

.med-reconcile-dialog__field--discrepancy {
  grid-column: 1 / -1;
}

.med-reconcile-dialog__discrepancy-value {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (min-width: 640px) {
  .med-reconcile-dialog__field--discrepancy {
    grid-column: span 2;
  }
}
</style>

<style>
.med-reconcile-dialog.p-dialog .med-reconcile-dialog__discrepancy-dd .p-dropdown {
  width: 100%;
  align-items: center;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__discrepancy-dd .p-dropdown-label {
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  line-height: 1.35;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__discrepancy-dd .p-dropdown-trigger {
  flex-shrink: 0;
  align-self: center;
  align-items: center;
}

/* Portaled overlay — class set via panel-class on AcDropdown */
.p-dropdown-panel.med-reconcile-dialog__discrepancy-panel {
  max-width: min(calc(100vw - 2rem), 1100px);
  width: max-content;
}

.p-dropdown-panel.med-reconcile-dialog__discrepancy-panel .p-dropdown-items-wrapper {
  max-width: min(calc(100vw - 2rem), 1100px);
  overflow-x: auto;
}

.p-dropdown-panel.med-reconcile-dialog__discrepancy-panel .p-dropdown-item {
  white-space: nowrap !important;
  overflow: visible !important;
}

/* Header reconciliation status: pill chips (panel is portaled to body). */
.med-reconcile-status-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.25;
  border: 1px solid transparent;
  white-space: nowrap;
}

.med-reconcile-status-chip--sent {
  background: #ede9fe;
  color: #4c1d95;
  border-color: #ddd6fe;
}

.med-reconcile-status-chip--follow-up-required {
  background: #fef3c7;
  color: #92400e;
  border-color: #fde68a;
}

.med-reconcile-status-chip--resolved {
  background: #e2e8f0;
  color: #334155;
  border-color: #cbd5e1;
}

.med-reconcile-status-chip--received {
  background: #ffedd5;
  color: #7c2d12;
  border-color: #fed7aa;
}

.med-reconcile-status-chip--active {
  background: #e0f2fe;
  color: #0369a1;
  border-color: #bae6fd;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__status-dd {
  max-width: 16rem;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__status-dd .p-dropdown {
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid #ffffff;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.08);
  border-radius: 10px;
  min-height: 2.25rem;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__status-dd .p-dropdown-label {
  padding: 0.2rem 0.4rem 0.2rem 0.55rem;
}

/* Expanded menu: white card, plain list (matches reference). */
.med-reconcile-status-panel {
  margin-top: 0.35rem;
  padding: 0.4rem 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(15, 23, 42, 0.14);
}

.med-reconcile-status-panel .med-reconcile-status-panel__option {
  display: block;
  font-size: 0.9375rem;
  font-weight: 500;
  color: #111827;
  line-height: 1.35;
}

.med-reconcile-status-panel .p-dropdown-item {
  padding: 0.7rem 1.15rem;
  border-radius: 0;
}

.med-reconcile-status-panel .p-dropdown-item:not(.p-highlight):hover {
  background: #f9fafb;
}

.med-reconcile-status-panel .p-dropdown-item.p-highlight {
  background: #f3f4f6;
  color: #111827;
}

/* Medications multiselect: custom chips keyed by id (default DS chips used label keys and collapsed duplicates). */
.med-reconcile-dialog.p-dialog .med-reconcile-dialog__meds-ms .p-multiselect {
  align-items: stretch;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__meds-ms .p-multiselect-label-container {
  flex: 1;
  min-width: 0;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__meds-ms .med-reconcile-dialog__med-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.25rem;
  padding: 0.2rem 0.35rem 0.2rem 0.5rem;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__meds-ms .med-reconcile-dialog__med-placeholder {
  color: #6b7280;
  font-size: 0.875rem;
}

.med-reconcile-dialog.p-dialog .med-reconcile-dialog__meds-ms .med-reconcile-dialog__med-chip.p-chip {
  background: #dbeafe;
  color: #1e3a8a;
  border: 1px solid #bfdbfe;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
}
</style>
