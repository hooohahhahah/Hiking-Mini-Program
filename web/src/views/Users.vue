<template>
  <section class="page">
    <AdminPageHeader badge="用户运营中心" title="用户管理" subtitle="查看角色、状态与反馈会话。">
      <template #actions>
        <el-button @click="$router.push('/')">返回概览</el-button>
      </template>
    </AdminPageHeader>

    <section class="summary-grid">
      <div class="summary-card">
        <span>用户总数</span>
        <strong>{{ displayUsers.length }}</strong>
      </div>
      <div class="summary-card success">
        <span>正常用户</span>
        <strong>{{ normalCount }}</strong>
      </div>
      <div class="summary-card">
        <span>管理员</span>
        <strong>{{ adminCount }}</strong>
      </div>
    </section>

    <section class="message-center">
      <div class="center-head">
        <h3>反馈消息中心</h3>
        <el-tag type="danger" effect="dark" v-if="pendingFeedbackCount > 0">待处理 {{ pendingFeedbackCount }}</el-tag>
        <el-tag v-else>暂无待处理</el-tag>
      </div>
      <el-table :data="feedbackThreadList" size="small" empty-text="暂无反馈会话">
        <el-table-column prop="username" label="用户" width="160" />
        <el-table-column prop="lastMessage" label="最后一条消息" min-width="280" show-overflow-tooltip />
        <el-table-column label="时间" width="180">
          <template #default="{ row }">{{ formatDateTime(row.lastAt) }}</template>
        </el-table-column>
        <el-table-column label="未读" width="100">
          <template #default="{ row }">
            <el-tag :type="row.unreadForAdmin > 0 ? 'danger' : 'info'">{{ row.unreadForAdmin || 0 }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button link type="primary" @click="openFeedbackDialogByRow(row)">回复</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <div class="user-grid">
      <article v-for="user in displayUsers" :key="user.id" class="user-card">
        <div class="user-top">
          <div class="avatar">{{ user.username.slice(0, 1).toUpperCase() }}</div>
          <div class="user-main">
            <h3>{{ user.username }}</h3>
            <p>{{ user.roleText }}</p>
          </div>
          <el-tag :type="user.status === '正常' ? 'success' : 'danger'">{{ user.status }}</el-tag>
        </div>

        <div class="action-row">
          <el-button round @click="openEditDialog(user)">编辑</el-button>
          <el-badge :value="getUnreadCount(user)" :hidden="!getUnreadCount(user)" class="feedback-badge">
            <el-button round type="warning" plain @click="openFeedbackDialog(user)">反馈会话</el-button>
          </el-badge>
          <el-popconfirm
            title="确认删除该用户？删除后其私有数据会一起清理。"
            @confirm="removeUser(user)"
          >
            <template #reference>
              <el-button type="danger" round plain>删除</el-button>
            </template>
          </el-popconfirm>
          <el-button type="primary" round @click="$router.push(`/user-detail/${user.id}`)">查看详情</el-button>
        </div>
      </article>
    </div>

    <el-dialog v-model="dialogVisible" title="编辑用户" width="520px">
      <el-form :model="editForm" label-position="top">
        <el-form-item label="用户名">
          <el-input v-model="editForm.username" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="editForm.role">
            <el-option label="管理员" value="admin" />
            <el-option label="普通用户" value="user" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="editForm.status">
            <el-option label="正常" value="正常" />
            <el-option label="已停用" value="已停用" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="feedbackDialogVisible" :title="`反馈会话 · ${feedbackUser?.username || ''}`" width="760px">
      <div class="feedback-panel" v-loading="feedbackLoading">
        <div v-if="!feedbackMessages.length" class="empty-feedback">暂无反馈消息</div>
        <div v-else class="feedback-list">
          <div
            v-for="msg in feedbackMessages"
            :key="msg.id"
            class="feedback-row"
            :class="msg.sender === 'admin' ? 'admin' : 'user'"
          >
            <div class="bubble">
              <div class="meta">{{ msg.sender === 'admin' ? '管理员' : feedbackUser?.username || '用户' }}</div>
              <div class="text">{{ msg.text }}</div>
              <div class="time">{{ formatDateTime(msg.createdAt) }}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="reply-box">
        <el-input
          v-model="replyText"
          type="textarea"
          :rows="3"
          placeholder="输入回复内容，发送后用户小程序“意见反馈”会看到"
        />
        <div class="reply-actions">
          <el-button @click="refreshFeedbackThread">刷新</el-button>
          <el-button type="primary" :loading="replying" @click="sendReply">发送回复</el-button>
        </div>
      </div>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const API_BASE = 'http://127.0.0.1:3000'

const users = ref([])
const dialogVisible = ref(false)
const editForm = ref({
  id: null,
  username: '',
  role: 'user',
  status: '正常'
})

const feedbackDialogVisible = ref(false)
const feedbackLoading = ref(false)
const replying = ref(false)
const feedbackUser = ref(null)
const feedbackMessages = ref([])
const feedbackUnreadMap = ref({})
const feedbackThreadList = ref([])
const replyText = ref('')

const displayUsers = computed(() =>
  users.value.map((user) => ({
    ...user,
    roleText: user.role === 'admin' ? '管理员' : '普通用户'
  }))
)

const normalCount = computed(() => displayUsers.value.filter((item) => item.status === '正常').length)
const adminCount = computed(() => displayUsers.value.filter((item) => item.role === 'admin').length)
const pendingFeedbackCount = computed(() => feedbackThreadList.value.reduce((sum, item) => sum + Number(item.unreadForAdmin || 0), 0))

function getUnreadCount(user) {
  return Number(feedbackUnreadMap.value[user.username] || 0)
}

async function getAdminHeaders() {
  const login = await axios.post(`${API_BASE}/api/user/login`, { username: 'admin', password: 'admin123' })
  return { Authorization: `Bearer ${login.data.token}` }
}

function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}

function openEditDialog(user) {
  editForm.value = { ...user }
  dialogVisible.value = true
}

async function saveUser() {
  const headers = await getAdminHeaders()
  const payload = {
    username: editForm.value.username,
    role: editForm.value.role,
    status: editForm.value.status
  }
  const response = await axios.put(`${API_BASE}/api/user/${editForm.value.id}`, payload, { headers })
  users.value = users.value.map((item) => (item.id === editForm.value.id ? response.data.user : item))
  dialogVisible.value = false
  ElMessage.success('用户已更新')
}

async function removeUser(user) {
  try {
    const headers = await getAdminHeaders()
    await axios.delete(`${API_BASE}/api/user/${user.id}`, { headers })
    users.value = users.value.filter((item) => item.id !== user.id)
    if (feedbackUser.value && Number(feedbackUser.value.id) === Number(user.id)) {
      feedbackDialogVisible.value = false
      feedbackUser.value = null
      feedbackMessages.value = []
      replyText.value = ''
    }
    await loadFeedbackList()
    ElMessage.success('用户已删除')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || '删除用户失败')
  }
}

async function loadUsers() {
  const headers = await getAdminHeaders()
  const response = await axios.get(`${API_BASE}/api/user`, { headers })
  users.value = response.data.users || []
}

async function loadFeedbackList() {
  const headers = await getAdminHeaders()
  const response = await axios.get(`${API_BASE}/api/user/feedback/admin/list`, { headers })
  const list = response.data?.list || []
  feedbackThreadList.value = list
  const map = {}
  list.forEach((item) => {
    map[item.username] = Number(item.unreadForAdmin || 0)
  })
  feedbackUnreadMap.value = map
}

async function openFeedbackDialogByRow(row) {
  const matched = users.value.find((item) => item.username === row.username)
  const targetUser = matched || { id: row.userId || null, username: row.username, status: '正常', role: 'user' }
  await openFeedbackDialog(targetUser)
}

async function openFeedbackDialog(user) {
  feedbackUser.value = user
  feedbackDialogVisible.value = true
  replyText.value = ''
  await refreshFeedbackThread()
}

async function refreshFeedbackThread() {
  if (!feedbackUser.value) return
  feedbackLoading.value = true
  try {
    const headers = await getAdminHeaders()
    const response = await axios.get(`${API_BASE}/api/user/feedback/admin/thread`, {
      headers,
      params: {
        userId: feedbackUser.value.id,
        username: feedbackUser.value.username
      }
    })
    feedbackMessages.value = response.data?.thread?.messages || []
    await loadFeedbackList()
  } catch (error) {
    ElMessage.error('加载反馈失败')
  } finally {
    feedbackLoading.value = false
  }
}

async function sendReply() {
  if (!feedbackUser.value) return
  const text = replyText.value.trim()
  if (!text) {
    ElMessage.warning('请输入回复内容')
    return
  }
  replying.value = true
  try {
    const headers = await getAdminHeaders()
    await axios.post(
      `${API_BASE}/api/user/feedback/admin/reply`,
      {
        userId: feedbackUser.value.id,
        username: feedbackUser.value.username,
        text
      },
      { headers }
    )
    replyText.value = ''
    await refreshFeedbackThread()
    ElMessage.success('回复已发送')
  } catch (error) {
    ElMessage.error('发送失败')
  } finally {
    replying.value = false
  }
}

onMounted(async () => {
  await loadUsers()
  await loadFeedbackList()
})
</script>

<style scoped>
.page {
  padding: 24px;
  background: linear-gradient(180deg, #f7f9fc 0%, #f2f5fa 100%);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.message-center {
  margin-bottom: 18px;
  padding: 16px;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.center-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.center-head h3 {
  margin: 0;
  font-size: 18px;
  color: #17352d;
}

.summary-card {
  padding: 20px;
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.summary-card span {
  color: #667085;
}

.summary-card strong {
  display: block;
  margin-top: 10px;
  color: #17352d;
  font-size: 30px;
}

.summary-card.success strong {
  color: #0f7a5c;
}

.user-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 18px;
}

.user-card {
  padding: 22px;
  border-radius: 26px;
  background: #fff;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
}

.user-top {
  display: flex;
  align-items: center;
  gap: 14px;
}

.avatar {
  width: 52px;
  height: 52px;
  line-height: 52px;
  border-radius: 50%;
  background: #dff4ec;
  color: #0f7a5c;
  text-align: center;
  font-weight: 700;
}

.user-main {
  flex: 1;
}

.user-main h3 {
  margin: 0 0 6px;
  color: #111827;
}

.user-main p {
  margin: 0;
  color: #667085;
}

.action-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

.feedback-badge {
  margin-right: 2px;
}

.feedback-panel {
  min-height: 240px;
  max-height: 420px;
  overflow: auto;
  padding: 8px 4px;
}

.empty-feedback {
  padding: 30px 12px;
  text-align: center;
  color: #98a2b3;
}

.feedback-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.feedback-row {
  display: flex;
}

.feedback-row.user {
  justify-content: flex-start;
}

.feedback-row.admin {
  justify-content: flex-end;
}

.bubble {
  max-width: 78%;
  border-radius: 14px;
  padding: 10px 12px;
  background: #f2f4f7;
}

.feedback-row.admin .bubble {
  background: #e8f5f0;
}

.meta {
  font-size: 12px;
  color: #667085;
}

.text {
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: break-all;
  color: #1f2937;
}

.time {
  margin-top: 6px;
  text-align: right;
  font-size: 12px;
  color: #98a2b3;
}

.reply-box {
  margin-top: 12px;
}

.reply-actions {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
