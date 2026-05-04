<template>
  <section class="page" v-if="alert">
    <div class="page-header">
      <div>
        <h1>SOS 事件处理</h1>
        <p>{{ alert.routeName }}</p>
      </div>
      <el-button @click="router.push('/sos-alerts')">返回 SOS 管理</el-button>
    </div>

    <section class="hero-card">
      <div>
        <span class="hero-tag">{{ alertStatus }}</span>
        <h2>{{ alert.userName }}</h2>
        <p>{{ alert.sentAt }}</p>
      </div>
      <div class="hero-location">位置：{{ alert.location }}</div>
    </section>

    <section class="action-bar">
      <el-button
        v-if="alertStatus !== '已处理'"
        type="success"
        @click="updateStatus('已处理')"
      >
        标记处理完成
      </el-button>
      <el-button
        v-else
        @click="updateStatus('处理中')"
      >
        重新打开事件
      </el-button>
      <el-button @click="router.push('/sos-alerts')">返回列表</el-button>
    </section>

    <section class="detail-grid">
      <el-card shadow="never">
        <template #header>事件信息</template>
        <div class="info-list">
          <div><span>求救用户</span><strong>{{ alert.userName }}</strong></div>
          <div><span>当前路线</span><strong>{{ alert.routeName }}</strong></div>
          <div><span>发送时间</span><strong>{{ alert.sentAt }}</strong></div>
          <div><span>处理状态</span><strong>{{ alertStatus }}</strong></div>
          <div><span>短信状态</span><strong>{{ alert.smsStatus || '待发送' }}</strong></div>
          <div><span>短信通道</span><strong>{{ alert.smsProvider || 'mock' }}</strong></div>
          <div><span>通知对象</span><strong>{{ formatRecipients(alert.smsRecipients) }}</strong></div>
          <div><span>最近回执</span><strong>{{ alert.smsMessage || '暂无' }}</strong></div>
          <div><span>处理时间</span><strong>{{ alert.handledAt || '未处理' }}</strong></div>
          <div><span>处理人</span><strong>{{ alert.handledBy || '未记录' }}</strong></div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>处理建议</template>
        <ul class="notes">
          <li>第一时间电话回拨确认用户状态。</li>
          <li>同步通知紧急联系人与附近救援资源。</li>
          <li>补充当前位置、天气和路线难度信息后归档。</li>
        </ul>
      </el-card>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const route = useRoute()
const router = useRouter()
const alert = ref(null)
const alertStatus = computed(() => String(alert.value?.status || '').trim())

function formatRecipients(list = []) {
  return list.length > 0 ? list.join('、') : '暂无'
}

async function loadDetail() {
  const response = await axios.get(`http://127.0.0.1:3000/api/sos/alerts/${route.params.id}`)
  alert.value = response.data.alert
}

async function updateStatus(status) {
  try {
    const response = await axios.patch(`http://127.0.0.1:3000/api/sos/alerts/${route.params.id}/status`, {
      status,
      handledBy: '后台管理员'
    })
    ElMessage.success(response.data.message)
    await loadDetail()
  } catch (error) {
    ElMessage.error('更新状态失败，请确认后端已重启到最新版本')
  }
}

onMounted(async () => {
  await loadDetail()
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
  background: linear-gradient(135deg, #581c1c 0%, #d92d20 100%);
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

.hero-location {
  align-self: center;
  padding: 16px 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.14);
}

.action-bar {
  display: flex;
  gap: 10px;
  margin-bottom: 18px;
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
