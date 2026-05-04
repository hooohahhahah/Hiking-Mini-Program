<template>
  <section class="page" v-if="routeData">
    <div class="page-header">
      <el-button @click="$router.push('/routes')">返回路线库</el-button>
      <h1>{{ routeData.name }}</h1>
    </div>

    <div class="detail-grid">
      <el-card shadow="never">
        <template #header>基础信息</template>
        <div class="info-list">
          <div><span>地区</span><strong>{{ routeData.city }} / {{ routeData.region }}</strong></div>
          <div><span>难度</span><strong>{{ routeData.difficulty }}</strong></div>
          <div><span>距离</span><strong>{{ routeData.distanceKm }} km</strong></div>
          <div><span>时长</span><strong>{{ routeData.durationHours }} h</strong></div>
          <div><span>爬升</span><strong>{{ routeData.ascentM }} m</strong></div>
          <div><span>最高海拔</span><strong>{{ routeData.maxAltitudeM }} m</strong></div>
          <div><span>途经点数</span><strong>{{ routeData.waypoints }}</strong></div>
          <div><span>下载量</span><strong>{{ routeData.downloads }}</strong></div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>标签与说明</template>
        <div class="tag-list">
          <el-tag v-for="tag in routeData.tags" :key="tag">{{ tag }}</el-tag>
        </div>
        <p class="description">{{ routeData.description }}</p>
      </el-card>

      <el-card shadow="never">
        <template #header>实现建议</template>
        <ul class="notes">
          <li>小程序详情页可直接映射该结构，展示图文、轨迹统计和沿途标记。</li>
          <li>轨迹导入后可挂接离线包状态、收藏状态和导航入口。</li>
          <li>SOS 需要绑定联系人、当前位置和当前路线上下文。</li>
        </ul>
      </el-card>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import axios from 'axios'

const route = useRoute()
const routeData = ref(null)

onMounted(async () => {
  const response = await axios.get(`http://127.0.0.1:3000/api/hiking/routes/${route.params.id}`)
  routeData.value = response.data.route
})
</script>

<style scoped>
.page {
  padding: 24px;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.page-header h1 {
  margin: 0;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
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

.info-list span {
  color: #667085;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.description {
  margin: 0;
  line-height: 1.7;
  color: #475467;
}

.notes {
  margin: 0;
  padding-left: 18px;
  line-height: 1.8;
  color: #475467;
}
</style>
