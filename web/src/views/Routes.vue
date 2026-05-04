<template>
  <section class="page admin-page">
    <AdminPageHeader
      badge="路线库管理"
      title="路线编辑、发布与轨迹导入"
      subtitle="支持新增/编辑/删除、轨迹导入、用户投稿审核与发布状态管理"
    />

    <div class="toolbar">
      <el-input v-model="keyword" clearable placeholder="搜索路线名/城市/作者" />
      <el-select v-model="difficulty" clearable placeholder="难度">
        <el-option label="新手" value="新手" />
        <el-option label="中等" value="中等" />
        <el-option label="困难" value="困难" />
        <el-option label="挑战" value="挑战" />
      </el-select>
      <el-select v-model="status" clearable placeholder="发布状态">
        <el-option label="已发布" value="已发布" />
        <el-option label="草稿" value="草稿" />
      </el-select>
      <el-select v-model="reviewStatus" clearable placeholder="审核状态">
        <el-option label="待审核" value="待审核" />
        <el-option label="已通过" value="已通过" />
        <el-option label="已驳回" value="已驳回" />
      </el-select>
      <el-button @click="seedCuratedRoutes">填充精选路线</el-button>
      <el-button type="primary" @click="openCreateDialog">新增路线</el-button>
    </div>

    <el-table :data="filteredRoutes" stripe border>
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="name" label="路线名称" min-width="220" />
      <el-table-column prop="city" label="城市" width="110" />
      <el-table-column prop="difficulty" label="难度" width="90">
        <template #default="{ row }">
          <span class="difficulty-chip" :data-level="row.difficulty">{{ row.difficulty }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="score" label="评分" width="90" />
      <el-table-column prop="distanceKm" label="里程(km)" width="100" />
      <el-table-column prop="ascentM" label="爬升(m)" width="100" />
      <el-table-column label="轨迹点" width="90">
        <template #default="{ row }">
          {{ Array.isArray(row.trackPoints) ? row.trackPoints.length : row.waypoints || 0 }}
        </template>
      </el-table-column>
      <el-table-column label="轨迹状态" min-width="200">
        <template #default="{ row }">
          <div class="track-status">
            <el-tag :type="Number(row.trackVersion || 0) > 0 ? 'success' : 'info'" size="small">
              {{ Number(row.trackVersion || 0) > 0 ? `已导入 V${row.trackVersion}` : '未导入' }}
            </el-tag>
            <span class="track-status-text">{{ row.trackImportedAt ? formatDateTime(row.trackImportedAt) : '暂无导入记录' }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="发布" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === '已发布' ? 'success' : 'info'">{{ row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="审核" width="100">
        <template #default="{ row }">
          <el-tag :type="row.reviewStatus === '已通过' ? 'success' : row.reviewStatus === '已驳回' ? 'danger' : 'warning'">
            {{ row.reviewStatus }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="author" label="作者" width="120" />
      <el-table-column label="操作" width="520" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
          <el-button size="small" @click="openTrackImportDialog(row)">导入轨迹</el-button>
          <el-button size="small" type="primary" @click="viewRouteDetail(row.id)">详情</el-button>
          <el-button
            size="small"
            :type="row.status === '已发布' ? 'warning' : 'success'"
            :disabled="row.status !== '已发布' && row.reviewStatus !== '已通过'"
            @click="togglePublish(row)"
          >
            {{ row.status === '已发布' ? '下线' : '发布' }}
          </el-button>
          <el-button
            v-if="row.source === 'user' && row.reviewStatus !== '已通过'"
            size="small"
            type="success"
            plain
            @click="reviewRoute(row, '已通过')"
          >
            通过
          </el-button>
          <el-button
            v-if="row.source === 'user' && row.reviewStatus !== '已驳回'"
            size="small"
            type="danger"
            plain
            @click="reviewRoute(row, '已驳回')"
          >
            驳回
          </el-button>
          <el-popconfirm title="确认删除该路线？" @confirm="removeRoute(row.id)">
            <template #reference>
              <el-button size="small" type="danger" plain>删除</el-button>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑路线' : '新增路线'" width="700px">
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="路线名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="城市"><el-input v-model="editForm.city" /></el-form-item>
        <el-form-item label="区域"><el-input v-model="editForm.region" /></el-form-item>
        <el-form-item label="作者"><el-input v-model="editForm.author" /></el-form-item>
        <el-form-item label="来源">
          <el-select v-model="editForm.source" style="width: 100%">
            <el-option label="后台" value="admin" />
            <el-option label="用户投稿" value="user" />
          </el-select>
        </el-form-item>
        <el-form-item label="难度">
          <el-select v-model="editForm.difficulty" style="width: 100%">
            <el-option label="新手" value="新手" />
            <el-option label="中等" value="中等" />
            <el-option label="困难" value="困难" />
            <el-option label="挑战" value="挑战" />
          </el-select>
        </el-form-item>
        <el-form-item label="评分">
          <el-input-number v-model="editForm.score" :min="0" :max="5" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="发布状态">
          <el-select v-model="editForm.status" style="width: 100%">
            <el-option label="已发布" value="已发布" />
            <el-option label="草稿" value="草稿" />
          </el-select>
        </el-form-item>
        <el-form-item label="审核状态">
          <el-select v-model="editForm.reviewStatus" style="width: 100%">
            <el-option label="待审核" value="待审核" />
            <el-option label="已通过" value="已通过" />
            <el-option label="已驳回" value="已驳回" />
          </el-select>
        </el-form-item>
        <el-form-item label="里程(km)">
          <el-input-number v-model="editForm.distanceKm" :min="0" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="爬升(m)">
          <el-input-number v-model="editForm.ascentM" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="时长(h)">
          <el-input-number v-model="editForm.durationHours" :min="0" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="海拔(m)">
          <el-input-number v-model="editForm.maxAltitudeM" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="editForm.tagsText" placeholder="多个标签用逗号分隔" />
        </el-form-item>
        <el-form-item label="封面图片">
          <div class="upload-row">
            <el-input v-model="editForm.coverImage" placeholder="上传后自动回填，或手动填写 URL" />
            <el-upload
              :show-file-list="false"
              :http-request="uploadRouteCover"
              accept="image/png,image/jpeg,image/webp,image/gif"
            >
              <el-button>上传图片</el-button>
            </el-upload>
          </div>
          <img v-if="editForm.coverImage" :src="editForm.coverImage" class="preview-image" />
        </el-form-item>
        <el-form-item label="路线图集">
          <div class="upload-row">
            <el-input
              v-model="editForm.galleryImagesText"
              placeholder="多个图片 URL 用逗号分隔，或点右侧按钮上传多张"
            />
            <el-upload
              :show-file-list="false"
              :http-request="uploadRouteGalleryImage"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
            >
              <el-button>上传图集</el-button>
            </el-upload>
          </div>
          <div class="gallery-preview-list" v-if="editForm.galleryImages && editForm.galleryImages.length">
            <div class="gallery-preview-item" v-for="(img, idx) in editForm.galleryImages" :key="`${img}-${idx}`">
              <img :src="img" class="preview-image small" />
              <el-button size="small" text type="danger" @click="removeGalleryImage(idx)">移除</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="背景样式">
          <el-input v-model="editForm.coverColor" />
        </el-form-item>
        <el-form-item label="简介">
          <el-input v-model="editForm.description" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveRoute">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="trackDialogVisible" title="导入路线轨迹" width="760px">
      <el-form :model="trackImportForm" label-width="90px">
        <el-form-item label="路线">
          <el-input v-model="trackImportForm.routeName" disabled />
        </el-form-item>
        <el-form-item label="格式">
          <el-select v-model="trackImportForm.format">
            <el-option label="文本坐标(lat,lng 每行一组)" value="text" />
            <el-option label="GeoJSON(LineString)" value="geojson" />
            <el-option label="GPX 文件" value="gpx" />
            <el-option label="KML 文件" value="kml" />
            <el-option label="KMZ 压缩包" value="kmz" />
          </el-select>
        </el-form-item>
        <el-form-item label="轨迹文件">
          <el-upload
            :auto-upload="false"
            :show-file-list="false"
            :on-change="onTrackFileChange"
            accept=".txt,.json,.geojson,.gpx,.kml,.kmz,application/gpx+xml,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz"
          >
            <el-button>选择文件</el-button>
          </el-upload>
          <span v-if="trackFileName" class="track-file-name">{{ trackFileName }}</span>
        </el-form-item>
        <el-form-item label="来源">
          <el-input v-model="trackImportForm.sourceName" placeholder="例如：两步路整理版" />
        </el-form-item>
        <el-form-item label="当前轨迹">
          <div class="current-track-info">
            <el-tag :type="Number(trackImportForm.currentTrackVersion || 0) > 0 ? 'success' : 'info'" size="small">
              {{ Number(trackImportForm.currentTrackVersion || 0) > 0 ? `已导入 V${trackImportForm.currentTrackVersion}` : '未导入' }}
            </el-tag>
            <span class="current-track-copy">
              {{ trackImportForm.currentTrackImportedAt ? `上次导入：${formatDateTime(trackImportForm.currentTrackImportedAt)}` : '首次导入后会显示版本与时间' }}
            </span>
          </div>
        </el-form-item>
        <el-form-item label="内容">
          <el-input
            v-model="trackImportForm.content"
            type="textarea"
            :rows="10"
            placeholder="text: lat,lng[,alt] 每行一组；或 GeoJSON/GPX/KML/KMZ"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="trackDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="trackImportLoading" @click="submitTrackImport">开始导入</el-button>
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
const routes = ref([])
const keyword = ref('')
const difficulty = ref('')
const status = ref('')
const reviewStatus = ref('')
const dialogVisible = ref(false)
const trackDialogVisible = ref(false)
const trackFileName = ref('')
const trackImportLoading = ref(false)

function normalizeDifficulty(value) {
  const text = String(value || '').trim()
  if (['新手', '轻松'].includes(text)) return '新手'
  if (['中等', '标准'].includes(text)) return '中等'
  if (text === '困难') return '困难'
  if (text === '挑战') return '挑战'
  return '中等'
}

function normalizeStatus(value) {
  if (['已发布', '宸插彂甯?'].includes(value)) return '已发布'
  return '草稿'
}

function normalizeReviewStatus(value) {
  if (['待审核', '寰呭鏍?'].includes(value)) return '待审核'
  if (['已驳回'].includes(value)) return '已驳回'
  return '已通过'
}

function normalizeImageList(input) {
  if (Array.isArray(input)) {
    return input.map((item) => String(item || '').trim()).filter(Boolean)
  }
  return String(input || '')
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const emptyForm = () => ({
  id: null,
  name: '',
  city: '',
  region: '',
  author: 'admin',
  difficulty: '中等',
  score: 0,
  status: '草稿',
  distanceKm: 0,
  ascentM: 0,
  durationHours: 0,
  maxAltitudeM: 0,
  downloads: 0,
  favorites: 0,
  waypoints: 0,
  tags: [],
  tagsText: '',
  coverImage: '',
  galleryImages: [],
  galleryImagesText: '',
  coverColor: 'linear-gradient(135deg,#8ba0b5 0%,#4d6378 50%,#d9e3ec 100%)',
  description: '',
  source: 'admin',
  reviewStatus: '已通过'
})

const editForm = ref(emptyForm())
const trackImportForm = ref({
  routeId: 0,
  routeName: '',
  format: 'text',
  sourceName: '两步路整理版',
  content: '',
  currentTrackVersion: 0,
  currentTrackImportedAt: ''
})

function normalizeRoute(item) {
  const tags = Array.isArray(item.tags) ? item.tags : []
  const galleryImages = normalizeImageList(item.galleryImages)
  return {
    ...item,
    source: item.source || 'admin',
    difficulty: normalizeDifficulty(item.difficulty),
    score: Number(item.score || item.rating || 0),
    status: normalizeStatus(item.status),
    reviewStatus: normalizeReviewStatus(item.reviewStatus),
    tags,
    tagsText: tags.join(', '),
    galleryImages,
    galleryImagesText: galleryImages.join(', ')
  }
}

const filteredRoutes = computed(() =>
  routes.value.filter((item) => {
    const text = `${item.name || ''} ${item.city || ''} ${item.region || ''} ${item.author || ''}`.toLowerCase()
    const textMatch = text.includes(keyword.value.toLowerCase())
    const diffMatch = difficulty.value ? item.difficulty === difficulty.value : true
    const statusMatch = status.value ? item.status === status.value : true
    const reviewMatch = reviewStatus.value ? item.reviewStatus === reviewStatus.value : true
    return textMatch && diffMatch && statusMatch && reviewMatch
  })
)

function parseTags(text) {
  return String(text || '')
    .split(/[，,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

async function fetchRoutes() {
  const response = await axios.get('http://127.0.0.1:3000/api/hiking/routes?includeAll=1')
  routes.value = (response.data?.routes || []).map((item) => normalizeRoute(item))
}

function viewRouteDetail(id) {
  router.push(`/route-detail/${id}`)
}

function openCreateDialog() {
  editForm.value = emptyForm()
  dialogVisible.value = true
}

function openEditDialog(route) {
  editForm.value = { ...emptyForm(), ...normalizeRoute(route) }
  dialogVisible.value = true
}

async function uploadRouteCover(options) {
  const formData = new FormData()
  formData.append('file', options.file)
  formData.append('bizType', 'route')
  formData.append('relatedType', 'route')
  if (editForm.value?.id) {
    formData.append('relatedId', String(editForm.value.id))
  }
  try {
    const response = await axios.post('http://127.0.0.1:3000/api/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    editForm.value.coverImage = response.data?.file?.url || ''
    ElMessage.success('图片上传成功')
    options.onSuccess?.(response.data)
  } catch (error) {
    ElMessage.error('图片上传失败')
    options.onError?.(error)
  }
}

async function uploadRouteGalleryImage(options) {
  const formData = new FormData()
  formData.append('file', options.file)
  formData.append('bizType', 'route')
  formData.append('relatedType', 'route_gallery')
  if (editForm.value?.id) {
    formData.append('relatedId', String(editForm.value.id))
  }
  try {
    const response = await axios.post('http://127.0.0.1:3000/api/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    const url = String(response.data?.file?.url || '').trim()
    if (url) {
      const next = [...normalizeImageList(editForm.value.galleryImages), url]
      editForm.value.galleryImages = next
      editForm.value.galleryImagesText = next.join(', ')
      if (!editForm.value.coverImage) editForm.value.coverImage = url
    }
    ElMessage.success('图集图片上传成功')
    options.onSuccess?.(response.data)
  } catch (error) {
    ElMessage.error('图集图片上传失败')
    options.onError?.(error)
  }
}

function removeGalleryImage(index) {
  const list = normalizeImageList(editForm.value.galleryImages)
  list.splice(Number(index), 1)
  editForm.value.galleryImages = list
  editForm.value.galleryImagesText = list.join(', ')
}

async function saveRoute() {
  const payload = {
    ...editForm.value,
    score: Number(editForm.value.score || 0),
    rating: Number(editForm.value.score || 0),
    tags: parseTags(editForm.value.tagsText),
    galleryImages: normalizeImageList(editForm.value.galleryImagesText)
  }
  if (!payload.coverImage && payload.galleryImages.length) {
    payload.coverImage = payload.galleryImages[0]
  }
  delete payload.tagsText
  delete payload.galleryImagesText

  if (payload.source === 'user' && payload.reviewStatus !== '已通过') {
    payload.status = '草稿'
  }

  try {
    if (!payload.id) {
      delete payload.id
      delete payload._id
      const response = await axios.post('http://127.0.0.1:3000/api/hiking/routes', payload)
      routes.value = [normalizeRoute(response.data.route), ...routes.value]
      dialogVisible.value = false
      ElMessage.success('路线已新增')
      return
    }
    const response = await axios.put(`http://127.0.0.1:3000/api/hiking/routes/${payload.id}`, payload)
    routes.value = routes.value.map((item) => (item.id === payload.id ? normalizeRoute(response.data.route) : item))
    dialogVisible.value = false
    ElMessage.success('路线已更新')
  } catch (error) {
    const message = error?.response?.data?.message || error?.message || '保存失败'
    ElMessage.error(message)
  }
}

async function togglePublish(route) {
  const nextStatus = route.status === '已发布' ? '草稿' : '已发布'
  const response = await axios.patch(`http://127.0.0.1:3000/api/hiking/routes/${route.id}/status`, { status: nextStatus })
  routes.value = routes.value.map((item) => (item.id === route.id ? normalizeRoute(response.data.route) : item))
  ElMessage.success(nextStatus === '已发布' ? '路线已发布' : '路线已下线')
}

async function reviewRoute(route, nextReviewStatus) {
  const response = await axios.patch(`http://127.0.0.1:3000/api/hiking/routes/${route.id}/review`, {
    reviewStatus: nextReviewStatus
  })
  routes.value = routes.value.map((item) => (item.id === route.id ? normalizeRoute(response.data.route) : item))
  ElMessage.success(`已${nextReviewStatus === '已通过' ? '通过审核' : '驳回'}该投稿`)
}

async function removeRoute(id) {
  await axios.delete(`http://127.0.0.1:3000/api/hiking/routes/${id}`)
  routes.value = routes.value.filter((item) => item.id !== id)
  ElMessage.success('路线已删除')
}

function openTrackImportDialog(route) {
  trackImportForm.value = {
    routeId: route.id,
    routeName: route.name,
    format: 'text',
    sourceName: '两步路整理版',
    content: '',
    currentTrackVersion: Number(route.trackVersion || 0),
    currentTrackImportedAt: route.trackImportedAt || ''
  }
  trackFileName.value = ''
  trackDialogVisible.value = true
}

function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}

function detectTrackFormatByFilename(filename = '') {
  const lower = String(filename).toLowerCase()
  if (lower.endsWith('.geojson') || lower.endsWith('.json')) return 'geojson'
  if (lower.endsWith('.gpx')) return 'gpx'
  if (lower.endsWith('.kml')) return 'kml'
  if (lower.endsWith('.kmz')) return 'kmz'
  return 'text'
}

function fileToText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsText(file, 'utf-8')
  })
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsDataURL(file)
  })
}

async function onTrackFileChange(uploadFile) {
  const file = uploadFile?.raw
  if (!file) return

  const format = detectTrackFormatByFilename(file.name)
  trackImportForm.value.format = format
  trackFileName.value = file.name

  try {
    if (format === 'kmz') {
      trackImportForm.value.content = await fileToDataUrl(file)
    } else {
      trackImportForm.value.content = await fileToText(file)
    }
    ElMessage.success(`已读取文件：${file.name}`)
  } catch (error) {
    ElMessage.error('轨迹文件读取失败')
  }
}

async function submitTrackImport() {
  if (!trackImportForm.value.routeId) {
    ElMessage.error('请选择要导入的路线')
    return
  }
  if (!String(trackImportForm.value.content || '').trim()) {
    ElMessage.error('请先选择轨迹文件或填写轨迹内容')
    return
  }

  const payload = {
    format: trackImportForm.value.format,
    sourceName: trackImportForm.value.sourceName,
    content: trackImportForm.value.content
  }
  try {
    trackImportLoading.value = true
    const response = await axios.post(
      `http://127.0.0.1:3000/api/hiking/routes/${trackImportForm.value.routeId}/track-import`,
      payload
    )
    const route = response.data?.route
    if (route) {
      routes.value = routes.value.map((item) => (item.id === route.id ? normalizeRoute(route) : item))
      trackImportForm.value.currentTrackVersion = Number(route.trackVersion || 0)
      trackImportForm.value.currentTrackImportedAt = route.trackImportedAt || ''
    }
    ElMessage.success(
      `轨迹导入成功，共 ${response.data?.importedPoints || 0} 个点，标注点 ${response.data?.importedWaypoints || 0} 个`
    )
  } catch (error) {
    const message = error?.response?.data?.message || error?.message || '轨迹导入失败'
    ElMessage.error(message)
  } finally {
    trackImportLoading.value = false
  }
}

async function seedCuratedRoutes() {
  const response = await axios.post('http://127.0.0.1:3000/api/hiking/routes/seed-curated')
  ElMessage.success(response.data?.message || '已完成')
  fetchRoutes()
}

onMounted(fetchRoutes)
</script>

<style scoped>
.page {
  padding: 24px;
}

.toolbar {
  margin: 16px 0;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 120px 120px 120px 130px 110px;
  gap: 12px;
}

.track-status {
  display: flex;
  align-items: center;
  gap: 8px;
}

.track-status-text {
  color: #667085;
  font-size: 12px;
}

.current-track-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.current-track-copy {
  color: #667085;
  font-size: 12px;
}

.upload-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  width: 100%;
}

.preview-image {
  display: block;
  width: 220px;
  height: 120px;
  object-fit: cover;
  border-radius: 10px;
  margin-top: 8px;
  border: 1px solid #e5e7eb;
}

.preview-image.small {
  width: 120px;
  height: 76px;
  margin-top: 0;
}

.gallery-preview-list {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.gallery-preview-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}

.track-file-name {
  margin-left: 10px;
  color: #64748b;
  font-size: 12px;
}

.difficulty-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 56px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 1;
  font-weight: 600;
  border: 1px solid transparent;
}

.difficulty-chip[data-level='新手'] {
  color: #1f7a43;
  background: #ebf8f1;
  border-color: #c9ecd8;
}

.difficulty-chip[data-level='中等'] {
  color: #1f4f8c;
  background: #eef4ff;
  border-color: #d2e2ff;
}

.difficulty-chip[data-level='困难'] {
  color: #9a3412;
  background: #fff7ed;
  border-color: #fed7aa;
}

.difficulty-chip[data-level='挑战'] {
  color: #b54708;
  background: #fff4ed;
  border-color: #ffd8bf;
}

@media (max-width: 1300px) {
  .toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
