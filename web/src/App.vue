<template>
    <div id="app" class="admin-shell">
      <template v-if="showAdminLayout">
        <header class="admin-topbar">
          <div class="topbar-main">
            <div class="brand-block" @click="router.push('/')">
              <div class="brand-mark">H</div>
              <div>
                <p class="brand-eyebrow">徒步管理后台</p>
                <h1 class="brand-title">HIKING Admin</h1>
              </div>
            </div>

            <nav class="topbar-nav">
              <button
                v-for="item in navItems"
                :key="item.path"
                class="nav-chip"
                :class="{ active: isRouteActive(item.path) }"
                @click="router.push(item.path)"
              >
                <el-badge
                  v-if="item.path === '/sos-alerts'"
                  :value="unresolvedSosCount"
                  :hidden="unresolvedSosCount <= 0"
                  type="danger"
                  class="sos-menu-badge"
                >
                  {{ item.label }}
                </el-badge>
                <template v-else>{{ item.label }}</template>
              </button>
            </nav>

            <div class="topbar-side">
              <div class="page-indicator">
                <span class="indicator-label">当前页面</span>
                <strong>{{ currentPageLabel }}</strong>
              </div>
              <button class="logout-btn" @click="logout">退出登录</button>
            </div>
          </div>
        </header>

        <main class="admin-content">
          <router-view></router-view>
        </main>
      </template>
      <template v-else>
      <router-view></router-view>
      </template>
    </div>
  </template>
  
  <script setup>
  import { computed, onMounted, onUnmounted } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { storeToRefs } from 'pinia'
  import { useSosStore } from './stores/sos'

  const route = useRoute()
  const router = useRouter()
  const sosStore = useSosStore()
  const { unresolvedSosCount } = storeToRefs(sosStore)

  const publicPages = ['/login', '/register']
  const navItems = [
    { label: '概览', path: '/' },
    { label: '轮播图', path: '/banners' },
    { label: '路线库', path: '/routes' },
    { label: '活动', path: '/activities' },
    { label: '轨迹', path: '/tracks' },
    { label: '装备', path: '/equipments' },
    { label: 'SOS', path: '/sos-alerts' },
    { label: '用户', path: '/users' }
  ]

  const detailPageMap = {
    '/route-detail/': '路线详情',
    '/track-detail/': '轨迹详情',
    '/equipment-detail/': '装备详情',
    '/sos-alert-detail/': 'SOS 事件详情',
    '/user-detail/': '用户详情'
  }

  const showAdminLayout = computed(() => !publicPages.includes(route.path))

  const currentPageLabel = computed(() => {
    const directMatch = navItems.find((item) => route.path === item.path)
    if (directMatch) return directMatch.label

    const detailMatch = Object.entries(detailPageMap).find(([prefix]) => route.path.startsWith(prefix))
    return detailMatch ? detailMatch[1] : '后台管理'
  })

  function isRouteActive(path) {
    if (path === '/') return route.path === '/'
    return route.path === path || route.path.startsWith(`${path}/`)
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.push('/login')
  }

  onMounted(() => {
    sosStore.startPolling()
  })

  onUnmounted(() => {
    sosStore.stopPolling()
  })
  </script>
  
  <style scoped>
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  .admin-topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    padding: 18px 24px 0;
    backdrop-filter: blur(18px);
  }

  .topbar-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 18px 22px;
    border-radius: 28px;
    background: rgba(255, 255, 255, 0.88);
    box-shadow: 0 18px 48px rgba(15, 23, 42, 0.08);
  }

  .brand-block {
    display: flex;
    align-items: center;
    gap: 14px;
    cursor: pointer;
  }

  .brand-mark {
    display: grid;
    width: 48px;
    height: 48px;
    place-items: center;
    border-radius: 16px;
    background: linear-gradient(135deg, #123c4a 0%, #0f7a5c 100%);
    color: #fff;
    font-size: 20px;
    font-weight: 700;
  }

  .brand-eyebrow {
    margin: 0 0 4px;
    color: #667085;
    font-size: 12px;
    letter-spacing: 0.08em;
  }

  .brand-title {
    margin: 0;
    color: #17352d;
    font-size: 20px;
  }

  .topbar-nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    flex: 1;
  }

  .nav-chip {
    border: none;
    padding: 11px 16px;
    border-radius: 999px;
    background: #f2f4f7;
    color: #475467;
    font-size: 14px;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .nav-chip.active {
    background: linear-gradient(135deg, #123c4a 0%, #0f7a5c 100%);
    color: #fff;
    box-shadow: 0 12px 28px rgba(15, 122, 92, 0.24);
  }

  .sos-menu-badge {
    line-height: 1;
  }

  .topbar-side {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .page-indicator {
    display: flex;
    flex-direction: column;
    min-width: 110px;
    padding: 10px 14px;
    border-radius: 18px;
    background: #f8fafc;
  }

  .indicator-label {
    color: #98a2b3;
    font-size: 12px;
  }

  .page-indicator strong {
    color: #17352d;
    font-size: 15px;
  }

  .logout-btn {
    border: none;
    padding: 12px 18px;
    border-radius: 999px;
    background: #17352d;
    color: #fff;
    cursor: pointer;
  }

  .admin-content {
    padding-top: 8px;
  }

  @media (max-width: 1100px) {
    .topbar-main {
      flex-direction: column;
      align-items: stretch;
    }

    .topbar-side {
      justify-content: space-between;
    }
  }

  @media (max-width: 760px) {
    .admin-topbar {
      padding: 14px 14px 0;
    }

    .topbar-main {
      padding: 16px;
    }

    .topbar-side {
      flex-direction: column;
      align-items: stretch;
    }
  }
  </style>
