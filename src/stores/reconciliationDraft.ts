import { ref } from 'vue'
import { defineStore } from 'pinia'

/**
 * Prototype-only draft reconciliation numbering. Each time the reconcile dialog
 * opens, the next integer is reserved for that session (unique within the browser tab).
 */
export const useReconciliationDraftStore = defineStore('reconciliationDraft', () => {
  /** First issued id (32 keeps prototype titles after table demo #31). */
  const nextId = ref(32)

  function takeNextReconciliationNumber(): number {
    const n = nextId.value
    nextId.value += 1
    return n
  }

  return { nextId, takeNextReconciliationNumber }
})
