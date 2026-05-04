import { createRouter, createWebHistory } from 'vue-router'
import { isAdminLoggedIn } from '../utils/auth'

const routes = [
  { path: '/', name: 'Home', component: () => import('../views/Home.vue') },
  { path: '/activities', name: 'Activities', component: () => import('../views/Activities.vue') },
  { path: '/banners', name: 'Banners', component: () => import('../views/Banners.vue') },
  { path: '/routes', name: 'Routes', component: () => import('../views/Routes.vue') },
  { path: '/route-detail/:id', name: 'RouteDetail', component: () => import('../views/RouteDetail.vue') },
  { path: '/tracks', name: 'Tracks', component: () => import('../views/Tracks.vue') },
  { path: '/track-detail/:id', name: 'TrackDetail', component: () => import('../views/TrackDetail.vue') },
  { path: '/equipments', name: 'Equipments', component: () => import('../views/Equipments.vue') },
  { path: '/equipment-detail/:id', name: 'EquipmentDetail', component: () => import('../views/EquipmentDetail.vue') },
  { path: '/sos-alerts', name: 'SosAlerts', component: () => import('../views/SosAlerts.vue') },
  { path: '/sos-alert-detail/:id', name: 'SosAlertDetail', component: () => import('../views/SosAlertDetail.vue') },
  { path: '/users', name: 'Users', component: () => import('../views/Users.vue') },
  { path: '/user-detail/:id', name: 'UserDetail', component: () => import('../views/UserDetail.vue') },
  { path: '/login', name: 'Login', component: () => import('../views/Login.vue') },
  { path: '/register', name: 'Register', component: () => import('../views/Register.vue') }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const publicPages = ['/login', '/register']
  if (publicPages.includes(to.path)) {
    if (isAdminLoggedIn()) {
      return '/'
    }
    return true
  }

  if (!isAdminLoggedIn()) {
    return '/login'
  }

  return true
})

export default router
