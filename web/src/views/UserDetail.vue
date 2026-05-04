<template>
  <section class="page" v-if="user">
    <div class="page-header">
      <div>
        <h1>用户详情</h1>
        <p>{{ user.username }}</p>
      </div>
      <el-button @click="$router.push('/users')">返回用户管理</el-button>
    </div>

    <section class="hero-card">
      <div>
        <span class="hero-tag">{{ user.status }}</span>
        <h2>{{ user.username }}</h2>
        <p>{{ user.role === 'admin' ? '管理员' : '普通用户' }}</p>
      </div>
      <div class="hero-metrics">
        <div class="metric-box">
          <strong>{{ user.totalDistanceKm }}</strong>
          <span>累计里程(km)</span>
        </div>
        <div class="metric-box">
          <strong>{{ user.favorites }}</strong>
          <span>收藏数</span>
        </div>
      </div>
    </section>

    <section class="detail-grid">
      <el-card shadow="never">
        <template #header>用户信息</template>
        <div class="info-list">
          <div><span>用户名</span><strong>{{ user.username }}</strong></div>
          <div><span>用户角色</span><strong>{{ user.role === 'admin' ? '管理员' : '普通用户' }}</strong></div>
          <div><span>账号状态</span><strong>{{ user.status }}</strong></div>
          <div><span>收藏数</span><strong>{{ user.favorites }}</strong></div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>运营建议</template>
        <ul class="notes">
          <li>对高活跃用户可推送进阶路线和活动招募。</li>
          <li>已停用用户后续可补原因记录和恢复操作。</li>
          <li>适合继续扩展累计爬升、下载量和 SOS 历史。</li>
        </ul>
      </el-card>
    </section>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import axios from 'axios'

const route = useRoute()
const user = ref(null)

onMounted(async () => {
  const login = await axios.post('http://127.0.0.1:3000/api/user/login', { username: 'admin', password: 'admin123' })
  const response = await axios.get(`http://127.0.0.1:3000/api/user/${route.params.id}`, {
    headers: { Authorization: `Bearer ${login.data.token}` }
  })
  user.value = response.data.user
})
</script>

<style scoped>
.page {
  padding: 24px;
  background: linear-gradient(180deg, #f7f9fc 0%, #f2f5fa 100%);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.page-header h1,
.hero-card h2 {
  margin: 0 0 6px;
}

.page-header p,
.hero-card p,
.info-list span,
.notes {
  color: #667085;
}

.hero-card {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 20px;
  padding: 24px;
  border-radius: 28px;
  background: linear-gradient(135deg, #17352d 0%, #0f7a5c 100%);
  color: #fff;
}

.hero-tag {
  display: inline-flex;
  margin-bottom: 12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 13px;
}

.hero-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(120px, 1fr));
  gap: 12px;
}

.metric-box {
  padding: 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.14);
  text-align: center;
}

.metric-box strong {
  display: block;
  font-size: 28px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-list div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.info-list strong {
  color: #17352d;
}

.notes {
  margin: 0;
  padding-left: 18px;
  line-height: 1.8;
}
</style>
