import type { MedicationRow, MedicationStatus } from '@/types/medication'

type MedicationRowDraft = Omit<MedicationRow, 'reconciliationUid'>

/** Bias toward Active rows so bulk reconciliation can be exercised in the prototype. */
const STATUS_CYCLE: MedicationStatus[] = ['Active', 'Active', 'Active', 'Discontinued']

/** Curated rows shown first so pagination/sorting still surfaces every status in the first page. */
const showcaseMedications: MedicationRowDraft[] = [
  {
    id: 'ex-aspirin',
    name: 'Aspirin (AC Aspirin)',
    status: 'Active',
    ingredientStrength: '325 mg',
    dosageForm: 'Tablet',
    dosageQuantity: '1 tab',
    route: 'Oral',
    frequency: 'Q4H PRN',
    administrationType: 'Scheduled',
    startAt: '2024-04-29 8:00 am',
    endAt: '2024-07-31 11:59 pm',
    comments: 'PRN — pain (demo profile)',
  },
  {
    id: 'ex-levetiracetam',
    name: 'Levetiracetam',
    status: 'Active',
    ingredientStrength: '500 mg',
    dosageForm: 'Tablet',
    dosageQuantity: '1 tab',
    route: 'Oral',
    frequency: 'BID',
    administrationType: 'Scheduled',
    startAt: '2025-04-28 9:00 am',
    endAt: '',
    comments: 'Sent to central fill — awaiting delivery',
  },
  {
    id: 'ex-insulin-detemir',
    name: 'Insulin detemir',
    status: 'Active',
    ingredientStrength: '100 units/mL',
    dosageForm: 'Vial',
    dosageQuantity: '10 units',
    route: 'Subcutaneous',
    frequency: 'Daily HS',
    administrationType: 'Scheduled',
    startAt: '2025-04-27 2:00 pm',
    endAt: '',
    comments: 'Cold chain receipt confirmed',
  },
  {
    id: 'ex-warfarin-inr',
    name: 'Warfarin (INR follow-up)',
    status: 'Active',
    ingredientStrength: '3 mg',
    dosageForm: 'Tablet',
    dosageQuantity: '1 tab',
    route: 'Oral',
    frequency: 'Daily',
    administrationType: 'Scheduled',
    startAt: '2025-03-01 8:00 am',
    endAt: '',
    comments: 'INR 4.2 — pharmacy to review dose',
  },
  {
    id: 'ex-amoxicillin-course',
    name: 'Amoxicillin (completed course)',
    status: 'Discontinued',
    ingredientStrength: '500 mg',
    dosageForm: 'Capsule',
    dosageQuantity: '1 cap',
    route: 'Oral',
    frequency: 'TID',
    administrationType: 'Scheduled',
    startAt: '2025-03-10 8:00 am',
    endAt: '2025-04-15 6:00 pm',
    comments: 'Antibiotic course completed — DC on chart',
  },
  {
    id: 'ex-nitroglycerin',
    name: 'Nitroglycerin',
    status: 'Active',
    ingredientStrength: '0.4 mg',
    dosageForm: 'Spray',
    dosageQuantity: '1 spray',
    route: 'Sublingual',
    frequency: 'PRN',
    administrationType: 'PRN',
    startAt: '2024-12-01 10:00 am',
    endAt: '',
    comments: 'PRN chest pain — carry at all times',
  },
]

/** Explicit reconciliation UIDs for Active showcase rows (null = active med, no open reconciliation). */
const SHOWCASE_RECON_UIDS: Record<string, number | null> = {
  'ex-aspirin': 31,
  'ex-warfarin-inr': 24,
  'ex-nitroglycerin': null,
}

function numericCycleUid(_index: number): number | null {
  /** Do not assign list UIDs (31–24) to generic rows — only `SHOWCASE_RECON_UIDS` may use those. */
  return null
}

function reconciliationUidForRow(row: MedicationRowDraft, index: number): number | null {
  if (row.status !== 'Active') return null
  if (row.id in SHOWCASE_RECON_UIDS) {
    return SHOWCASE_RECON_UIDS[row.id]!
  }
  return numericCycleUid(index)
}

export function buildMedications(): MedicationRow[] {
  const rows: MedicationRowDraft[] = [
    ...showcaseMedications,
    {
      id: '1',
      name: 'Morphine 10mg',
      status: 'Active',
      ingredientStrength: '10 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Q4H PRN',
      administrationType: 'Scheduled',
      startAt: '2025-05-10 3:01 pm',
      endAt: '',
      comments: '',
    },
    {
      id: '2',
      name: 'Morphine 30mg',
      status: 'Active',
      ingredientStrength: '30 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'BID',
      administrationType: 'Scheduled',
      startAt: '2025-04-02 9:00 am',
      endAt: '',
      comments: 'Sent to central fill',
    },
    {
      id: '3',
      name: 'Lisinopril',
      status: 'Active',
      ingredientStrength: '10 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2024-11-01 8:00 am',
      endAt: '',
      comments: 'PA requested from plan',
    },
    {
      id: '4',
      name: 'Tylenol',
      status: 'Active',
      ingredientStrength: '500 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '2 tabs',
      route: 'Oral',
      frequency: 'Q6H PRN',
      administrationType: 'PRN',
      startAt: '2025-01-20 12:00 pm',
      endAt: '',
      comments: 'Delivery confirmed',
    },
    {
      id: '5',
      name: 'Warfarin 5mg',
      status: 'Active',
      ingredientStrength: '5 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2024-06-01 8:00 am',
      endAt: '',
      comments: 'Therapy completed',
    },
    {
      id: '6',
      name: 'Atorvastatin',
      status: 'Active',
      ingredientStrength: '20 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'HS',
      administrationType: 'Scheduled',
      startAt: '2025-03-12 9:00 pm',
      endAt: '',
      comments: '',
    },
    {
      id: '7',
      name: 'Metformin',
      status: 'Active',
      ingredientStrength: '500 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'BID',
      administrationType: 'Scheduled',
      startAt: '2025-04-18 11:00 am',
      endAt: '',
      comments: '',
    },
    {
      id: '8',
      name: 'Amlodipine',
      status: 'Active',
      ingredientStrength: '5 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-02-01 7:30 am',
      endAt: '',
      comments: '',
    },
    {
      id: '9',
      name: 'Omeprazole',
      status: 'Active',
      ingredientStrength: '20 mg',
      dosageForm: 'Capsule',
      dosageQuantity: '1 cap',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-01-05 8:00 am',
      endAt: '',
      comments: 'Dose discrepancy vs MAR',
    },
    {
      id: '10',
      name: 'Furosemide',
      status: 'Active',
      ingredientStrength: '40 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2024-09-15 6:00 am',
      endAt: '',
      comments: 'DC — fluid resolved',
    },
    {
      id: '11',
      name: 'Gabapentin 300mg',
      status: 'Active',
      ingredientStrength: '300 mg',
      dosageForm: 'Capsule',
      dosageQuantity: '1 cap',
      route: 'Oral',
      frequency: 'TID',
      administrationType: 'Scheduled',
      startAt: '2025-04-22 2:00 pm',
      endAt: '',
      comments: '',
    },
    {
      id: '12',
      name: 'Tramadol',
      status: 'Active',
      ingredientStrength: '50 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Q6H PRN',
      administrationType: 'PRN',
      startAt: '2025-04-25 10:15 am',
      endAt: '',
      comments: '',
    },
    {
      id: '13',
      name: 'Azithromycin',
      status: 'Active',
      ingredientStrength: '250 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-04-26 8:00 am',
      endAt: '',
      comments: 'Short course',
    },
    {
      id: '14',
      name: 'Prednisone',
      status: 'Active',
      ingredientStrength: '5 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-04-20 9:00 am',
      endAt: '',
      comments: 'Taper instructions pending',
    },
    {
      id: '15',
      name: 'Ciprofloxacin',
      status: 'Active',
      ingredientStrength: '500 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'BID',
      administrationType: 'Scheduled',
      startAt: '2025-04-24 3:00 pm',
      endAt: '',
      comments: '',
    },
    {
      id: '16',
      name: 'Docusate',
      status: 'Active',
      ingredientStrength: '100 mg',
      dosageForm: 'Capsule',
      dosageQuantity: '1 cap',
      route: 'Oral',
      frequency: 'BID',
      administrationType: 'Scheduled',
      startAt: '2024-12-01 8:00 am',
      endAt: '',
      comments: '',
    },
    {
      id: '17',
      name: 'Vitamin D',
      status: 'Active',
      ingredientStrength: '1000 IU',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-04-27 11:00 am',
      endAt: '',
      comments: '',
    },
    {
      id: '18',
      name: 'Allopurinol',
      status: 'Active',
      ingredientStrength: '100 mg',
      dosageForm: 'Tablet',
      dosageQuantity: '1 tab',
      route: 'Oral',
      frequency: 'Daily',
      administrationType: 'Scheduled',
      startAt: '2025-03-08 7:00 am',
      endAt: '',
      comments: '',
    },
  ]

  const templates: {
    name: string
    strength: string
    form: string
    qty: string
    route: string
    freq: string
  }[] = [
    { name: 'Bisoprolol', strength: '2.5 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'Daily' },
    { name: 'Rosuvastatin', strength: '10 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'HS' },
    { name: 'Escitalopram', strength: '10 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'Daily' },
    { name: 'Quetiapine', strength: '25 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'HS' },
    { name: 'Lorazepam', strength: '0.5 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'BID' },
    { name: 'Hydromorphone', strength: '2 mg', form: 'Tablet', qty: '1 tab', route: 'Oral', freq: 'Q4H PRN' },
    { name: 'Nitroglycerin', strength: '0.4 mg', form: 'Spray', qty: '1 spray', route: 'Sublingual', freq: 'PRN' },
  ]

  let n = rows.length
  while (n < 146) {
    const t = templates[n % templates.length]!
    const status = STATUS_CYCLE[n % STATUS_CYCLE.length]!
    const discontinuedLike = status === 'Discontinued'
    rows.push({
      id: String(n + 1),
      name: `${t.name}`,
      status,
      ingredientStrength: t.strength,
      dosageForm: t.form,
      dosageQuantity: t.qty,
      route: t.route,
      frequency: t.freq,
      administrationType: 'Scheduled',
      startAt: `2025-0${(n % 9) + 1}-10 10:00 am`,
      endAt: discontinuedLike ? '2025-03-01 4:00 pm' : '',
      comments: '',
    })
    n += 1
  }

  return rows.map(
    (row, index): MedicationRow => ({
      ...row,
      reconciliationUid: reconciliationUidForRow(row, index),
    }),
  )
}

let cachedList: MedicationRow[] | null = null

export function getAllMedications(): MedicationRow[] {
  if (!cachedList) {
    cachedList = buildMedications()
  }
  return cachedList
}

export function getMedicationById(id: string): MedicationRow | undefined {
  return getAllMedications().find((m) => m.id === id)
}
