<template>
  <div class="home-page admin-page">
    <section class="hero-panel">
      <div class="hero-copy">
        <h1>徒步业务管理总览</h1>
        <p class="hero-desc">统一管理路线、活动、轨迹、装备、SOS 与用户数据，核心指标与状态一屏查看。</p>
        <div class="hero-actions">
          <el-button type="primary" @click="$router.push('/routes')">进入路线库</el-button>
          <el-button @click="$router.push('/sos-alerts')">查看 SOS 事件</el-button>
        </div>
      </div>
    </section>

    <section class="metric-grid">
      <article v-for="card in statsCards" :key="card.label" class="metric-card">
        <p class="metric-label">{{ card.label }}</p>
        <div class="metric-row">
          <strong class="metric-value">{{ card.value }}</strong>
          <span class="metric-badge">{{ card.badge }}</span>
        </div>
        <p class="metric-hint">{{ card.hint }}</p>
      </article>
    </section>

    <section class="module-section">
      <div class="section-head">
        <h2>管理模块</h2>
        <span>点击模块可直接进入对应管理页</span>
      </div>
      <div class="module-grid">
        <article v-for="module in modules" :key="module.path" class="module-card" @click="$router.push(module.path)">
          <div class="module-icon">{{ module.icon }}</div>
          <div class="module-main">
            <h3>{{ module.title }}</h3>
            <p>{{ module.desc }}</p>
          </div>
          <span class="module-arrow">→</span>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import axios from 'axios'

// 首页核心统计数据（来自后端聚合接口）
const summary = ref({ routes: 0, publishedRoutes: 0, activities: 0, openActivities: 0 })
const trackCount = ref(0)
const equipmentCount = ref(0)
const sosCount = ref(0)
const userCount = ref(0)

// 管理模块入口配置
const modules = [
  { icon: '🖼', title: '轮播图管理', desc: '管理小程序探索页轮播内容与排序。', path: '/banners' },
  { icon: '🗺', title: '路线库管理', desc: '维护路线内容、难度、标签与发布状态。', path: '/routes' },
  { icon: '🎪', title: '活动管理', desc: '管理活动报名状态、时间和费用信息。', path: '/activities' },
  { icon: '📍', title: '轨迹管理', desc: '管理导入轨迹、离线地图与导航数据。', path: '/tracks' },
  { icon: '🎒', title: '装备管理', desc: '维护装备清单并统计打包重量。', path: '/equipments' },
  { icon: '🚨', title: 'SOS 管理', desc: '跟进紧急事件、联系人与处理状态。', path: '/sos-alerts' },
  { icon: '👤', title: '用户管理', desc: '管理用户账号、角色与状态信息。', path: '/users' }
]

// 统计卡片展示层（由 summary 与各模块数量组合）
const statsCards = computed(() => [
  {
    label: '路线总数',
    value: summary.value.routes,
    badge: '路线库',
    hint: `${summary.value.publishedRoutes} 条已发布`
  },
  {
    label: '活动总数',
    value: summary.value.activities,
    badge: '活动',
    hint: `${summary.value.openActivities} 场报名中`
  },
  {
    label: '轨迹条目',
    value: trackCount.value,
    badge: '轨迹',
    hint: '支持离线地图和轨迹导入'
  },
  {
    label: '装备条目',
    value: equipmentCount.value,
    badge: '装备',
    hint: '支持重量与价值统计'
  },
  {
    label: 'SOS 事件',
    value: sosCount.value,
    badge: '安全',
    hint: '需重点跟进处理'
  },
  {
    label: '用户总数',
    value: userCount.value,
    badge: '用户',
    hint: '包含管理员与普通用户'
  }
])

// 获取用户数量：优先使用当前 token，失败则回退管理员账号拉取
async function fetchUsers() {
  const localToken = localStorage.getItem('token')
  if (localToken) {
    try {
      const res = await axios.get('http://127.0.0.1:3000/api/user', {
        headers: { Authorization: `Bearer ${localToken}` }
      })
      return res.data?.users?.length || 0
    } catch (_) {}
  }

  const loginRes = await axios.post('http://127.0.0.1:3000/api/user/login', {
    username: 'admin',
    password: 'admin123'
  })
  const res = await axios.get('http://127.0.0.1:3000/api/user', {
    headers: { Authorization: `Bearer ${loginRes.data.token}` }
  })
  return res.data?.users?.length || 0
}

// 首页总装载：并发拉取所有核心模块统计
async function loadDashboard() {
  const [summaryRes, tracksRes, equipmentRes, sosRes, users] = await Promise.all([
    axios.get('http://127.0.0.1:3000/api/hiking/summary'),
    axios.get('http://127.0.0.1:3000/api/track/list'),
    axios.get('http://127.0.0.1:3000/api/equipment/list'),
    axios.get('http://127.0.0.1:3000/api/sos/alerts'),
    fetchUsers()
  ])

  summary.value = summaryRes.data?.summary || summary.value
  trackCount.value = tracksRes.data?.tracks?.length || 0
  equipmentCount.value = equipmentRes.data?.equipments?.length || 0
  sosCount.value = sosRes.data?.alerts?.length || 0
  userCount.value = users
}

onMounted(() => {
  loadDashboard().catch((error) => {
    console.error('load dashboard failed', error)
  })
})
</script>

<style scoped>
.home-page {
  --brand: #0f766e;
  --brand-deep: #0b3a43;
  --ink: #112036;
  --muted: #5f6f86;
  --line: #e8edf4;
  background:
    radial-gradient(1200px 520px at 20% -5%, rgba(15, 118, 110, 0.14), transparent 60%),
    radial-gradient(900px 460px at 100% 0%, rgba(7, 89, 133, 0.12), transparent 52%),
    linear-gradient(180deg, #f6f9fc 0%, #f0f4f9 100%);
}

.hero-panel {
  margin-bottom: 20px;
  padding: 28px;
  border-radius: 28px;
  background: linear-gradient(138deg, #123b43 0%, #0f766e 52%, #1f5f8b 100%);
  color: #fff;
  box-shadow: 0 20px 40px rgba(12, 38, 50, 0.22);
}

.hero-copy h1 {
  margin: 0;
  font-size: 38px;
  line-height: 1.18;
}

.hero-desc {
  margin: 14px 0 0;
  max-width: 640px;
  line-height: 1.7;
  opacity: 0.92;
}

.hero-actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}

.hero-actions :deep(.el-button--primary) {
  border-color: #fff;
  background: #fff;
  color: var(--brand-deep);
}

.hero-actions :deep(.el-button:not(.el-button--primary)) {
  border-color: rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(220px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.metric-card {
  padding: 18px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: linear-gradient(180deg, #fff 0%, #f9fbfd 100%);
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
}

.metric-label {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.metric-value {
  color: var(--ink);
  font-size: 34px;
  line-height: 1;
}

.metric-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: #e8f5f3;
  color: #0f766e;
  font-size: 12px;
}

.metric-hint {
  margin: 10px 0 0;
  color: #708097;
  font-size: 13px;
}

.module-section {
  padding: 22px;
  border-radius: 24px;
  border: 1px solid var(--line);
  background: #fff;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.05);
}

.section-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  margin-bottom: 14px;
}

.section-head h2 {
  margin: 0;
  color: var(--ink);
}

.section-head span {
  color: var(--muted);
  font-size: 13px;
}

.module-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(260px, 1fr));
  gap: 12px;
}

.module-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid #eaf0f5;
  background: #f9fcff;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.module-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
}

.module-icon {
  width: 36px;
  text-align: center;
  font-size: 20px;
}

.module-main h3 {
  margin: 0;
  color: #16324a;
  font-size: 16px;
}

.module-main p {
  margin: 4px 0 0;
  color: #6a7b90;
  font-size: 13px;
}

.module-arrow {
  margin-left: auto;
  color: #90a2b6;
}

@media (max-width: 1100px) {
  .metric-grid {
    grid-template-columns: repeat(2, minmax(220px, 1fr));
  }
  .module-grid {
    grid-template-columns: 1fr;
  }
}
</style>
