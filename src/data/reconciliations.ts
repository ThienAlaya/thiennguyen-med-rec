import type { MedicationRow } from '@/types/medication'
import type { ReconciliationListRow } from '@/types/reconciliationList'

/** Demo list length (matches toolbar count on medication profile). */
export const RECONCILIATION_LIST_TOTAL = 8

/** Prototype snapshot when opening an existing reconciliation from the medication table. */
export type ReconciliationEditSeed = {
  discrepancyType: string
  actionTaken: string
  workflowStatus: string
  comment: string
  /** Medication row ids shown in the multiselect (order preserved). */
  medicationIds: string[]
}

export function getReconciliationEditSeed(
  uid: number,
  anchorMedicationId: string,
): ReconciliationEditSeed | null {
  if (uid === 31 && anchorMedicationId === 'ex-aspirin') {
    return {
      discrepancyType: 'change-formulation',
      actionTaken: 'Active',
      workflowStatus: 'sent',
      comment:
        'The patient has negatives reaction upon receive this medication, including itchiness, nausea and insomnia',
      /** Matches reference UI: Morphine 10mg, Morphine 30mg, Lisinopril, Tylenol (ids 1–4). */
      medicationIds: ['1', '2', '3', '4'],
    }
  }
  if (uid === 24 && anchorMedicationId === 'ex-warfarin-inr') {
    return {
      discrepancyType: 'dose-different',
      actionTaken: 'Active',
      workflowStatus: 'resolved',
      comment: 'INR 4.2 — pharmacy to review dose; follow-up documented in chart.',
      medicationIds: ['ex-warfarin-inr'],
    }
  }
  return null
}

/** Rows passed into the reconcile dialog when drilling in from a reconciliation link. */
export function getMedicationsForReconciliationDialog(
  uid: number,
  allMedications: MedicationRow[],
  anchorMedicationId: string,
): MedicationRow[] {
  const seed = getReconciliationEditSeed(uid, anchorMedicationId)
  if (seed) {
    const byId = new Map(allMedications.map((m) => [m.id, m]))
    return seed.medicationIds.map((id) => byId.get(id)).filter((m): m is MedicationRow => m != null)
  }
  const anchor = allMedications.find((m) => m.id === anchorMedicationId)
  return anchor ? [anchor] : []
}

export function buildSyntheticReconciliationEditSeed(
  uid: number,
  medicationIds: string[],
): ReconciliationEditSeed {
  const mix = (salt: number) => Math.abs(((uid * 2654435761) ^ salt * 7919) >>> 0)
  const h = mix(medicationIds.length * 17 + 3)
  const discrepancies = [
    'dose-different',
    'frequency-different',
    'formulation',
    'duplicate',
    'drug-interaction',
    'change-formulation',
    'route-different',
    'none',
  ] as const
  const workflows = ['sent', 'received', 'active', 'follow-up-required', 'resolved'] as const
  const discrepancyType = discrepancies[h % discrepancies.length]!
  const workflowStatus = workflows[h % workflows.length]!
  const actionTaken = 'Active'
  const labelHint =
    medicationIds.length > 0
      ? medicationIds
          .slice(0, 2)
          .map((id) => id.replace(/^ex-/, ''))
          .join(', ')
      : 'medications'
  const commentBodies = [
    `Reconciliation #${uid}: MAR vs home meds reviewed; ${labelHint} cross-checked with pharmacy (demo).`,
    `Reconciliation #${uid}: discharge reconciliation — ${labelHint} verified against eMAR and prescriber notes.`,
    `Reconciliation #${uid}: community intake fax; ${labelHint} aligned with active orders pending sign-off.`,
    `Reconciliation #${uid}: dose/frequency variance flagged for prescriber callback (prototype).`,
  ]
  return {
    discrepancyType,
    actionTaken,
    workflowStatus,
    comment: commentBodies[h % commentBodies.length]!,
    medicationIds: [...medicationIds],
  }
}

function pickSyntheticMedicationRoster(uid: number, allMedications: MedicationRow[]): MedicationRow[] {
  const active = allMedications
    .filter((m) => m.status === 'Active')
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
  const pool = active.length > 0 ? active : [...allMedications].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
  if (pool.length === 0) return []
  const h = Math.abs((uid * 1597334677) >>> 0)
  const count = Math.min(2 + (h % 3), pool.length)
  const start = h % pool.length
  const out: MedicationRow[] = []
  for (let i = 0; i < count; i += 1) {
    out.push(pool[(start + i) % pool.length]!)
  }
  return out
}

/**
 * Prototype demo: random distinct medications so the edit modal always fills during walkthroughs.
 * (Product path would use `getReconciliationOverlayFromList` roster only.)
 */
export function pickRandomMedicationsForDemo(allMedications: MedicationRow[], count: number): MedicationRow[] {
  const pool = [...allMedications]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = pool[i]!
    pool[i] = pool[j]!
    pool[j] = t
  }
  const n = Math.min(Math.max(1, count), pool.length)
  return pool.slice(0, n)
}

/** Medication roster, anchor, and form seed for the edit overlay from the reconciliations list (# link). */
export function getReconciliationOverlayFromList(
  uid: number,
  allMedications: MedicationRow[],
): { medications: MedicationRow[]; anchorMedicationId: string; editSeed: ReconciliationEditSeed } {
  let medications: MedicationRow[] = []
  let anchorMedicationId = ''

  const linked = allMedications.filter((m) => m.reconciliationUid === uid)
  if (linked.length > 0) {
    anchorMedicationId = linked[0]!.id
    medications = getMedicationsForReconciliationDialog(uid, allMedications, anchorMedicationId)
  }
  if (medications.length === 0) {
    const curatedAnchors: Record<number, string> = {
      31: 'ex-aspirin',
      24: 'ex-warfarin-inr',
    }
    const curated = curatedAnchors[uid]
    if (curated) {
      anchorMedicationId = curated
      medications = getMedicationsForReconciliationDialog(uid, allMedications, curated)
    }
  }
  if (medications.length === 0) {
    medications = pickSyntheticMedicationRoster(uid, allMedications)
    anchorMedicationId = medications[0]?.id ?? ''
  }

  const curatedSeed = getReconciliationEditSeed(uid, anchorMedicationId)
  const editSeed =
    curatedSeed ??
    buildSyntheticReconciliationEditSeed(
      uid,
      medications.map((m) => m.id),
    )

  return { medications, anchorMedicationId, editSeed }
}

/** Eight showcase rows (#31 … #24) aligned with the reference reconciliations list. */
export function getReconciliationListRows(): ReconciliationListRow[] {
  return [
    {
      id: 31,
      status: 'sent',
      createdWhen: 'Dec 17 2025, 12:02',
      createdByName: 'Lee Lynch',
      recipientWhen: '',
      recipientByName: '',
      receivedWhen: '',
      receivedByName: '',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 30,
      status: 'active',
      createdWhen: 'Dec 17 2025, 12:02',
      createdByName: 'Lee Lynch',
      recipientWhen: '',
      recipientByName: '',
      receivedWhen: '',
      receivedByName: '',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 29,
      status: 'received',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: 'Dec 17 2025, 12:02',
      recipientByName: 'John Smith',
      receivedWhen: 'Dec 17 2025, 14:02',
      receivedByName: 'Lee Lynch',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 28,
      status: 'received',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: 'Dec 17 2025, 12:02',
      recipientByName: 'John Smith',
      receivedWhen: 'Dec 17 2025, 14:02',
      receivedByName: 'Lee Lynch',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 27,
      status: 'received',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: 'Dec 17 2025, 12:02',
      recipientByName: 'John Smith',
      receivedWhen: 'Dec 17 2025, 14:02',
      receivedByName: 'Lee Lynch',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 26,
      status: 'follow-up-required',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: '',
      recipientByName: '',
      receivedWhen: '',
      receivedByName: '',
      resolvedWhen: '',
      resolvedByName: '',
    },
    {
      id: 25,
      status: 'resolved',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: 'Dec 17 2025, 12:02',
      recipientByName: 'John Smith',
      receivedWhen: 'Dec 17 2025',
      receivedByName: 'Lee Lynch',
      resolvedWhen: 'Sep 15, 2025',
      resolvedByName: 'Lee Lynch',
    },
    {
      id: 24,
      status: 'resolved',
      createdWhen: 'Dec 17 2025',
      createdByName: 'Lee Lynch',
      recipientWhen: 'Dec 17 2025, 12:02',
      recipientByName: 'John Smith',
      receivedWhen: 'Dec 17 2025',
      receivedByName: 'Lee Lynch',
      resolvedWhen: 'Sep 15, 2025',
      resolvedByName: 'Lee Lynch',
    },
  ]
}
