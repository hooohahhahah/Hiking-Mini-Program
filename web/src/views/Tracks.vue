<template>
  <section class="page">
    <AdminPageHeader badge="轨迹管理" title="轨迹 CRUD" subtitle="支持轨迹新增、编辑、删除与离线包状态维护" />

    <div class="toolbar">
      <el-input v-model="keyword" placeholder="搜索轨迹名称/路线" clearable />
      <el-button type="primary" @click="openCreateDialog">新增轨迹</el-button>
    </div>

    <el-table :data="filteredTracks" stripe border>
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="name" label="轨迹名称" min-width="220" />
      <el-table-column prop="routeName" label="关联路线" min-width="160" />
      <el-table-column prop="source" label="来源" width="120" />
      <el-table-column prop="points" label="点数" width="90" />
      <el-table-column prop="downloaded" label="下载量" width="90" />
      <el-table-column label="离线包" width="100">
        <template #default="{ row }">
          <el-tag :type="row.offlinePackage ? 'success' : 'info'">{{ row.offlinePackage ? '已生成' : '未生成' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100" />
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
          <el-popconfirm title="确认删除该轨迹？" @confirm="removeTrack(row.id)">
            <template #reference>
              <el-button size="small" type="danger" plain>删除</el-button>
            </template>
          </el-popconfirm>
          <el-button size="small" type="primary" @click="router.push(`/track-detail/${row.id}`)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑轨迹' : '新增轨迹'" width="560px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="轨迹名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="路线ID"><el-input-number v-model="editForm.routeId" :min="1" style="width: 100%" /></el-form-item>
        <el-form-item label="来源"><el-input v-model="editForm.source" /></el-form-item>
        <el-form-item label="点数"><el-input-number v-model="editForm.points" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="下载量"><el-input-number v-model="editForm.downloaded" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="离线包">
          <el-switch v-model="editForm.offlinePackage" />
        </el-form-item>
        <el-form-item label="状态"><el-input v-model="editForm.status" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveTrack">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const router = useRouter()
const tracks = ref([])
const keyword = ref('')
const dialogVisible = ref(false)

const emptyForm = () => ({
  id: null,
  routeId: 1,
  name: '',
  source: '后台导入',
  points: 0,
  offlinePackage: false,
  downloaded: 0,
  status: '草稿'
})

const editForm = ref(emptyForm())

const filteredTracks = computed(() =>
  tracks.value.filter((item) => {
    const text = `${item.name || ''} ${item.routeName || ''}`.toLowerCase()
    return text.includes(keyword.value.toLowerCase())
  })
)

async function fetchTracks() {
  const response = await axios.get('http://127.0.0.1:3000/api/track/list')
  tracks.value = response.data.tracks || []
}

function openCreateDialog() {
  editForm.value = emptyForm()
  dialogVisible.value = true
}

function openEditDialog(item) {
  editForm.value = { ...emptyForm(), ...item }
  dialogVisible.value = true
}

async function saveTrack() {
  const payload = { ...editForm.value }
  if (payload.id) {
    const response = await axios.put(`http://127.0.0.1:3000/api/track/${payload.id}`, payload)
    tracks.value = tracks.value.map((item) => (item.id === payload.id ? response.data.track : item))
    ElMessage.success('轨迹已更新')
  } else {
    const response = await axios.post('http://127.0.0.1:3000/api/track', payload)
    tracks.value = [response.data.track, ...tracks.value]
    ElMessage.success('轨迹已新增')
  }
  dialogVisible.value = false
}

async function removeTrack(id) {
  await axios.delete(`http://127.0.0.1:3000/api/track/${id}`)
  tracks.value = tracks.value.filter((item) => item.id !== id)
  ElMessage.success('轨迹已删除')
}

onMounted(fetchTracks)
</script>

<style scoped>
.page {
  padding: 24px;
}

.toolbar {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) 120px;
  gap: 12px;
  margin-bottom: 16px;
}
</style>

