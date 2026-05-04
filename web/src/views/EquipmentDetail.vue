<template>
  <section class="page" v-if="equipment">
    <div class="page-header">
      <div>
        <h1>装备详情</h1>
        <p>{{ equipment.name }}</p>
      </div>
      <el-button @click="$router.push('/equipments')">返回装备管理</el-button>
    </div>

    <section class="hero-card">
      <div>
        <span class="hero-tag">{{ equipment.status }}</span>
        <h2>{{ equipment.category }}</h2>
        <p>品牌：{{ equipment.brand || '未填写' }}</p>
        <p>所属用户：{{ equipment.owner }}</p>
      </div>
      <div class="hero-metrics">
        <div class="metric-box">
          <strong>{{ equipment.weightG }}</strong>
          <span>重量(g)</span>
        </div>
        <div class="metric-box">
          <strong>{{ equipment.quantity }}</strong>
          <span>数量</span>
        </div>
      </div>
    </section>

    <section class="detail-grid">
      <el-card shadow="never">
        <template #header>装备信息</template>
        <div class="info-list">
          <div><span>装备名称</span><strong>{{ equipment.name }}</strong></div>
          <div><span>装备类别</span><strong>{{ equipment.category }}</strong></div>
          <div><span>品牌</span><strong>{{ equipment.brand || '未填写' }}</strong></div>
          <div><span>所属用户</span><strong>{{ equipment.owner }}</strong></div>
          <div><span>状态</span><strong>{{ equipment.status }}</strong></div>
        </div>
      </el-card>

      <el-card shadow="never">
        <template #header>打包建议</template>
        <ul class="notes">
          <li>重量较大的装备建议优先展示在打包页顶部。</li>
          <li>可继续补充基础重、穿戴和消耗品类型字段。</li>
          <li>建议保持品牌、重量、单价信息完整，便于统计。</li>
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
const equipment = ref(null)

onMounted(async () => {
  const response = await axios.get(`http://127.0.0.1:3000/api/equipment/${route.params.id}`)
  equipment.value = response.data.equipment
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
