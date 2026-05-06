/** Workflow status on the reconciliations list table (prototype). */
export type ReconciliationListStatus =
  | 'sent'
  | 'received'
  | 'active'
  | 'follow-up-required'
  | 'resolved'

/**
 * Each timestamp column is split into a plain date/time prefix and a person
 * name shown as a link (matches production reconciliations list).
 */
export interface ReconciliationListRow {
  /** Displayed reconciliation number (e.g. 31 → “#31”). */
  id: number
  status: ReconciliationListStatus
  createdWhen: string
  createdByName: string
  recipientWhen: string
  recipientByName: string
  receivedWhen: string
  receivedByName: string
  resolvedWhen: string
  resolvedByName: string
}
