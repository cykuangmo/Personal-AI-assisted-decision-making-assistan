import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/library', name: 'library', component: () => import('@/views/LibraryView.vue') },
    { path: '/settings', name: 'settings', component: () => import('@/views/SettingsView.vue') },
    { path: '/admin', name: 'admin', component: () => import('@/views/AdminView.vue') },
    {
      path: '/flow/edit/:id',
      name: 'flow-edit',
      component: () => import('@/views/FlowEditView.vue'),
      props: true,
    },
    {
      path: '/flow/run/:id',
      name: 'flow-run',
      component: () => import('@/views/FlowRunView.vue'),
      props: true,
    },
  ],
})

export default router
