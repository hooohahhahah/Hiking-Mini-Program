<template>
  <section class="page admin-page">
    <AdminPageHeader
      badge="活动管理"
      title="活动编辑与发布"
      subtitle="支持活动新增、编辑、删除，并关联到具体路线"
    />

    <div class="toolbar">
      <el-input v-model="keyword" placeholder="搜索活动名称/城市/作者" clearable />
      <el-button type="primary" @click="openCreateDialog">新增活动</el-button>
    </div>

    <el-table :data="filteredActivities" stripe border>
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="title" label="活动名称" min-width="220" />
      <el-table-column prop="routeId" label="关联路线ID" width="110" />
      <el-table-column prop="city" label="城市" width="120" />
      <el-table-column prop="date" label="日期" width="130" />
      <el-table-column prop="seats" label="名额" width="90" />
      <el-table-column prop="booked" label="已报" width="90" />
      <el-table-column prop="fee" label="费用" width="90" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
          <el-popconfirm title="确认删除该活动？" @confirm="removeActivity(row.id)">
            <template #reference>
              <el-button size="small" type="danger" plain>删除</el-button>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑活动' : '新增活动'" width="620px">
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="活动名称">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="关联路线">
          <el-select v-model="editForm.routeId" filterable clearable placeholder="选择路线（可选）" style="width: 100%">
            <el-option v-for="route in routeOptions" :key="route.id" :label="`#${route.id} ${route.name}`" :value="route.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="城市">
          <el-input v-model="editForm.city" />
        </el-form-item>
        <el-form-item label="日期">
          <el-input v-model="editForm.date" placeholder="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="总名额">
          <el-input-number v-model="editForm.seats" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="已报名">
          <el-input-number v-model="editForm.booked" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="费用">
          <el-input-number v-model="editForm.fee" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="editForm.status" style="width: 100%">
            <el-option label="报名中" value="报名中" />
            <el-option label="待发布" value="待发布" />
            <el-option label="已结束" value="已结束" />
          </el-select>
        </el-form-item>
        <el-form-item label="作者">
          <el-input v-model="editForm.author" />
        </el-form-item>
        <el-form-item label="活动描述">
          <el-input v-model="editForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveActivity">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const activities = ref([])
const routeOptions = ref([])
const keyword = ref('')
const dialogVisible = ref(false)
const saving = ref(false)

const emptyForm = () => ({
  id: null,
  title: '',
  routeId: null,
  city: '',
  date: '',
  seats: 20,
  booked: 0,
  fee: 0,
  status: '待发布',
  author: '管理员',
  description: ''
})

const editForm = ref(emptyForm())

const filteredActivities = computed(() =>
  activities.value.filter((item) => {
    const text = `${item.title || ''} ${item.city || ''} ${item.author || ''}`.toLowerCase()
    return text.includes(keyword.value.toLowerCase())
  })
)

function getErrorMessage(error, fallback = '操作失败') {
  return error?.response?.data?.error || error?.response?.data?.message || error?.message || fallback
}

function normalizeActivity(item) {
  return {
    ...item,
    routeId: Number(item.routeId || 0) || null,
    seats: Number(item.seats || 0),
    booked: Number(item.booked || 0),
    fee: Number(item.fee || 0)
  }
}

async function fetchRoutes() {
  try {
    const response = await axios.get('http://127.0.0.1:3000/api/hiking/routes?includeAll=1')
    const list = Array.isArray(response.data?.routes) ? response.data.routes : []
    routeOptions.value = list.map((item) => ({ id: Number(item.id || 0), name: item.name || `路线${item.id}` })).filter((i) => i.id > 0)
  } catch (error) {
    routeOptions.value = []
    ElMessage.warning(getErrorMessage(error, '路线列表加载失败'))
  }
}

async function fetchActivities() {
  try {
    const response = await axios.get('http://127.0.0.1:3000/api/hiking/activities?includeAll=1')
    activities.value = (response.data?.activities || []).map((item) => normalizeActivity(item))
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '活动列表加载失败'))
  }
}

function openCreateDialog() {
  editForm.value = emptyForm()
  dialogVisible.value = true
}

function openEditDialog(item) {
  editForm.value = { ...emptyForm(), ...normalizeActivity(item) }
  dialogVisible.value = true
}

async function saveActivity() {
  if (saving.value) return
  const payload = { ...editForm.value }
  if (!String(payload.title || '').trim()) {
    ElMessage.warning('请先填写活动名称')
    return
  }
  if (!payload.routeId) payload.routeId = null

  saving.value = true
  try {
    if (payload.id) {
      const response = await axios.put(`http://127.0.0.1:3000/api/hiking/activities/${payload.id}`, payload)
      activities.value = activities.value.map((item) => (item.id === payload.id ? normalizeActivity(response.data.activity) : item))
      ElMessage.success('活动已更新')
    } else {
      const { id, _id, ...createPayload } = payload
      const response = await axios.post('http://127.0.0.1:3000/api/hiking/activities', createPayload)
      activities.value = [normalizeActivity(response.data.activity), ...activities.value]
      ElMessage.success('活动已新增')
    }
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '保存活动失败'))
  } finally {
    saving.value = false
  }
}

async function removeActivity(id) {
  try {
    await axios.delete(`http://127.0.0.1:3000/api/hiking/activities/${id}`)
    activities.value = activities.value.filter((item) => item.id !== id)
    ElMessage.success('活动已删除')
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '删除活动失败'))
  }
}

onMounted(async () => {
  await Promise.all([fetchRoutes(), fetchActivities()])
})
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
