/** Medication row status on the medication profile table (prototype). */
export type MedicationStatus = 'Active' | 'Discontinued'

/** Only Active medications participate in reconciliation workflows on this page. */
export const RECONCILE_BLOCKING_STATUSES: MedicationStatus[] = ['Discontinued']

export function statusBlocksReconcile(status: MedicationStatus): boolean {
  return RECONCILE_BLOCKING_STATUSES.includes(status)
}

export type BulkActionValue = 'reconcile' | 'change-status' | '485-ongoing'

export interface BulkActionOption {
  label: string
  value: BulkActionValue
  disabled: boolean
  /** Shown under the label (e.g. why Reconcile is unavailable). */
  hint?: string
}

export interface MedicationRow {
  id: string
  name: string
  status: MedicationStatus
  /** Present only when status is Active and tied to a reconciliation record (prototype UID). */
  reconciliationUid: number | null
  ingredientStrength: string
  dosageForm: string
  dosageQuantity: string
  route: string
  frequency: string
  administrationType: string
  startAt: string
  endAt: string
  comments: string
}
