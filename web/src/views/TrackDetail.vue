<template>
  <section class="page" v-if="track">
    <div class="page-header">
      <div>
        <h1>轨迹详情</h1>
        <p>{{ track.name }}</p>
      </div>
      <el-button @click="$router.push('/tracks')">返回轨迹管理</el-button>
    </div>

    <section class="hero-card">
      <div class="hero-main">
        <span class="hero-tag">{{ track.status }}</span>
        <h2>{{ track.routeName }}</h2>
        <p>{{ track.source }} · {{ track.offlinePackage ? '离线包已生成' : '未生成离线包' }}</p>
      </div>
      <div class="hero-metrics">
        <div class="metric-box">
          <strong>{{ track.points }}</strong>
          <span>轨迹点数</span>
        </div>
        <div class="metric-box">
          <strong>{{ track.downloaded }}</strong>
          <span>下载量</span>
        </div>
      </div>
    </section>

    <section class="detail-grid">
      <el-card shadow="never">
        <template #header>轨迹信息</template>
        <div class="info-list">
          <div><span>轨迹名称</span><strong>{{ track.name }}</strong></div>
          <div><span>关联路线</span><strong>{{ track.routeName }}</strong></div>
          <div><span>来源</span><strong>{{ track.source }}</strong></div>
          <div><span>状态</span><strong>{{ track.status }}</strong></div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>运营建议</template>
        <ul class="notes">
          <li>优先补轨迹预览图和关键路段截图。</li>
          <li>离线包未生成的轨迹建议尽快补充离线底图。</li>
          <li>下载量高的轨迹可以优先补路线标记和装备建议。</li>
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
const track = ref(null)

onMounted(async () => {
  const response = await axios.get(`http://127.0.0.1:3000/api/track/${route.params.id}`)
  track.value = response.data.track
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
.hero-main h2 {
  margin: 0 0 6px;
}

.page-header p,
.hero-main p,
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
