<template>
  <section class="page admin-page">
    <AdminPageHeader
      badge="轮播图管理"
      title="首页轮播内容维护"
      subtitle="支持新增、编辑、启停、删除、图片上传与跳转配置"
    />

    <div class="toolbar">
      <el-input v-model="keyword" placeholder="搜索标题/副标题" clearable />
      <el-button type="primary" @click="openCreateDialog">新增轮播图</el-button>
    </div>

    <el-table :data="filteredList" stripe border>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="title" label="标题" min-width="220" />
      <el-table-column prop="subtitle" label="副标题" min-width="260" />
      <el-table-column prop="mark" label="角标" width="140" />
      <el-table-column label="跳转" min-width="160">
        <template #default="{ row }">
          <span v-if="row.activityId">活动 #{{ row.activityId }}</span>
          <span v-else-if="row.routeId">路线 #{{ row.routeId }}</span>
          <span v-else>默认活动页</span>
        </template>
      </el-table-column>
      <el-table-column label="图片" width="120">
        <template #default="{ row }">
          <img v-if="row.coverImage" :src="row.coverImage" class="table-thumb" />
          <span v-else>未设置</span>
        </template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="100" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === '启用' ? 'success' : 'info'">{{ row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
          <el-button size="small" :type="row.status === '启用' ? 'warning' : 'success'" @click="toggleStatus(row)">
            {{ row.status === '启用' ? '停用' : '启用' }}
          </el-button>
          <el-popconfirm title="确认删除该轮播图？" @confirm="removeBanner(row.id)">
            <template #reference>
              <el-button size="small" type="danger" plain>删除</el-button>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑轮播图' : '新增轮播图'" width="620px">
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="标题">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="editForm.subtitle" />
        </el-form-item>
        <el-form-item label="角标">
          <el-input v-model="editForm.mark" />
        </el-form-item>
        <el-form-item label="关联活动ID">
          <el-input-number v-model="editForm.activityId" :min="1" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="关联路线ID">
          <el-input-number v-model="editForm.routeId" :min="1" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="轮播图片">
          <div class="upload-row">
            <el-input v-model="editForm.coverImage" placeholder="上传后自动回填，或手动填写 URL" />
            <el-upload :show-file-list="false" :http-request="uploadBannerImage" accept="image/png,image/jpeg,image/webp,image/gif">
              <el-button>上传图片</el-button>
            </el-upload>
          </div>
          <img v-if="editForm.coverImage" :src="editForm.coverImage" class="preview-image" />
        </el-form-item>
        <el-form-item label="背景样式">
          <el-input v-model="editForm.coverColor" placeholder="例如 linear-gradient(135deg, #c7ead9 0%, #9bcfbf 100%)" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="editForm.sort" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="editForm.status" style="width: 100%">
            <el-option label="启用" value="启用" />
            <el-option label="停用" value="停用" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveBanner">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const banners = ref([])
const keyword = ref('')
const dialogVisible = ref(false)
const saving = ref(false)

const emptyForm = () => ({
  id: null,
  title: '',
  subtitle: '',
  mark: 'On Her Way',
  activityId: null,
  routeId: null,
  coverImage: '',
  coverColor: 'linear-gradient(135deg, #c7ead9 0%, #9bcfbf 100%)',
  sort: 1,
  status: '启用'
})

const editForm = ref(emptyForm())

const filteredList = computed(() =>
  banners.value.filter((item) => `${item.title || ''} ${item.subtitle || ''}`.toLowerCase().includes(keyword.value.toLowerCase()))
)

function normalizeBanner(item) {
  return {
    ...item,
    status: item.status === '启用' ? '启用' : '停用',
    activityId: Number(item.activityId || 0) || null,
    routeId: Number(item.routeId || 0) || null
  }
}

function getErrorMessage(error, fallback = '操作失败') {
  return error?.response?.data?.error || error?.response?.data?.message || error?.message || fallback
}

async function fetchBanners() {
  try {
    const response = await axios.get('http://127.0.0.1:3000/api/hiking/banners')
    banners.value = (response.data?.banners || []).map((item) => normalizeBanner(item))
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '加载轮播图失败'))
  }
}

function openCreateDialog() {
  editForm.value = emptyForm()
  dialogVisible.value = true
}

function openEditDialog(item) {
  editForm.value = { ...emptyForm(), ...normalizeBanner(item) }
  dialogVisible.value = true
}

async function uploadBannerImage(options) {
  const formData = new FormData()
  formData.append('file', options.file)
  formData.append('relatedType', 'banner')
  try {
    const response = await axios.post('http://127.0.0.1:3000/api/upload/image?bizType=banner&relatedType=banner', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    editForm.value.coverImage = response.data?.file?.url || ''
    ElMessage.success('图片上传成功')
    options.onSuccess?.(response.data)
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '图片上传失败'))
    options.onError?.(error)
  }
}

async function saveBanner() {
  if (saving.value) return
  const payload = { ...editForm.value }
  if (!String(payload.title || '').trim()) {
    ElMessage.warning('请先填写标题')
    return
  }
  if (!payload.activityId) payload.activityId = null
  if (!payload.routeId) payload.routeId = null

  saving.value = true
  try {
    if (payload.id) {
      const response = await axios.put(`http://127.0.0.1:3000/api/hiking/banners/${payload.id}`, payload)
      banners.value = banners.value.map((item) => (item.id === payload.id ? normalizeBanner(response.data.banner) : item))
      ElMessage.success('轮播图已更新')
    } else {
      const { id, _id, ...createPayload } = payload
      const response = await axios.post('http://127.0.0.1:3000/api/hiking/banners', createPayload)
      banners.value = [normalizeBanner(response.data.banner), ...banners.value]
      ElMessage.success('轮播图已新增')
    }
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '保存轮播图失败'))
  } finally {
    saving.value = false
  }
}

async function toggleStatus(item) {
  try {
    const nextStatus = item.status === '启用' ? '停用' : '启用'
    const response = await axios.put(`http://127.0.0.1:3000/api/hiking/banners/${item.id}`, {
      ...item,
      status: nextStatus
    })
    banners.value = banners.value.map((row) => (row.id === item.id ? normalizeBanner(response.data.banner) : row))
    ElMessage.success(nextStatus === '启用' ? '轮播图已启用' : '轮播图已停用')
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '更新轮播图状态失败'))
  }
}

async function removeBanner(id) {
  try {
    await axios.delete(`http://127.0.0.1:3000/api/hiking/banners/${id}`)
    banners.value = banners.value.filter((item) => item.id !== id)
    ElMessage.success('轮播图已删除')
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '删除轮播图失败'))
  }
}

onMounted(fetchBanners)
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

.table-thumb {
  width: 84px;
  height: 44px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.upload-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  width: 100%;
}

.preview-image {
  display: block;
  width: 240px;
  height: 120px;
  object-fit: cover;
  border-radius: 10px;
  margin-top: 8px;
  border: 1px solid #e5e7eb;
}
</style>
