import { createRouter, createWebHistory } from 'vue-router'
import MedicationProfileView from '../views/MedicationProfileView.vue'
import MedicationDetailView from '../views/MedicationDetailView.vue'
import ReconciliationStubView from '../views/ReconciliationStubView.vue'
import ReconciliationsListView from '../views/ReconciliationsListView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/v1' },
    {
      path: '/v1',
      name: 'home-v1',
      component: MedicationProfileView,
    },
    {
      path: '/v2',
      name: 'home-v2',
      component: MedicationProfileView,
    },
    {
      path: '/medications/:id',
      name: 'medication-detail',
      component: MedicationDetailView,
    },
    {
      path: '/reconciliations',
      name: 'reconciliations-list',
      component: ReconciliationsListView,
    },
    {
      path: '/reconciliation/:uid',
      name: 'reconciliation-detail',
      component: ReconciliationStubView,
    },
  ],
})

export default router
