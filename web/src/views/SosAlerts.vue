<template>
  <section class="page">
    <AdminPageHeader badge="SOS 管理" title="紧急联系人与事件管理" subtitle="支持联系人 CRUD、事件处理流转、短信重发和事件删除" />

    <section class="summary-grid">
      <div class="summary-card">
        <span>紧急联系人</span>
        <strong>{{ contacts.length }}</strong>
      </div>
      <div class="summary-card danger">
        <span>处理中事件</span>
        <strong>{{ processingCount }}</strong>
      </div>
      <div class="summary-card">
        <span>已处理事件</span>
        <strong>{{ resolvedCount }}</strong>
      </div>
    </section>

    <div class="double-grid">
      <el-card shadow="never">
        <template #header>
          <div class="card-header-row">
            <span>紧急联系人</span>
            <el-button type="primary" size="small" @click="openCreateContactDialog">新增联系人</el-button>
          </div>
        </template>
        <el-table :data="contacts" stripe border>
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column prop="userName" label="用户" width="110" />
          <el-table-column prop="name" label="联系人" width="110" />
          <el-table-column prop="phone" label="手机号" min-width="140" />
          <el-table-column prop="relation" label="关系" width="100" />
          <el-table-column label="主联系人" width="90">
            <template #default="{ row }">
              <el-tag :type="row.primary ? 'success' : 'info'">{{ row.primary ? '是' : '否' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button size="small" @click="openEditContactDialog(row)">编辑</el-button>
              <el-popconfirm title="确认删除该联系人？" @confirm="removeContact(row.id)">
                <template #reference>
                  <el-button size="small" type="danger" plain>删除</el-button>
                </template>
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <div class="alert-list">
        <article v-for="alert in alerts" :key="alert.id" class="alert-card">
          <div class="alert-top">
            <div>
              <h3>{{ alert.routeName || '未命名路线' }}</h3>
              <p>{{ alert.userName || '匿名用户' }} · {{ alert.sentAt }}</p>
            </div>
            <el-tag :type="getAlertStatus(alert) === '已处理' ? 'success' : 'danger'">{{ getAlertStatus(alert) }}</el-tag>
          </div>

          <p class="alert-location">位置：{{ alert.location || '未知' }}</p>

          <div class="sms-panel">
            <div class="sms-row">
              <span>短信状态</span>
              <strong>{{ alert.smsStatus || '待发送' }}</strong>
            </div>
            <div class="sms-row">
              <span>短信通道</span>
              <strong>{{ alert.smsProvider || 'mock' }}</strong>
            </div>
            <div class="sms-row">
              <span>通知对象</span>
              <strong>{{ formatRecipients(alert.smsRecipients) }}</strong>
            </div>
            <p class="sms-message">{{ alert.smsMessage || '暂无发送说明' }}</p>
          </div>

          <div class="alert-actions">
            <el-button
              v-if="getAlertStatus(alert) !== '已处理'"
              type="success"
              round
              @click="markResolved(alert.id)"
            >
              标记已处理
            </el-button>
            <el-button v-else round @click="reopenAlert(alert.id)">重新打开</el-button>
            <el-button round @click="resendSms(alert.id)">重发短信</el-button>
            <el-popconfirm title="确认删除该事件？" @confirm="removeAlert(alert.id)">
              <template #reference>
                <el-button type="danger" plain round>删除事件</el-button>
              </template>
            </el-popconfirm>
            <el-button type="primary" round @click="router.push(`/sos-alert-detail/${alert.id}`)">详情</el-button>
          </div>
        </article>
      </div>
    </div>

    <el-dialog v-model="contactDialogVisible" :title="contactForm.id ? '编辑联系人' : '新增联系人'" width="480px">
      <el-form :model="contactForm" label-width="90px">
        <el-form-item label="用户">
          <el-input v-model="contactForm.userName" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="contactForm.name" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="contactForm.phone" />
        </el-form-item>
        <el-form-item label="关系">
          <el-input v-model="contactForm.relation" />
        </el-form-item>
        <el-form-item label="主联系人">
          <el-switch v-model="contactForm.primary" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="contactDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveContact">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import { useSosStore } from '../stores/sos'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const router = useRouter()
const sosStore = useSosStore()
const contacts = ref([])
const alerts = ref([])

const contactDialogVisible = ref(false)
const emptyContact = () => ({
  id: null,
  userName: '',
  name: '',
  phone: '',
  relation: '',
  primary: false
})
const contactForm = ref(emptyContact())

const processingCount = computed(() => alerts.value.filter((item) => getAlertStatus(item) === '处理中').length)
const resolvedCount = computed(() => alerts.value.filter((item) => getAlertStatus(item) === '已处理').length)

function normalizeAlertStatus(status) {
  const text = String(status || '').trim()
  if (text === '宸插鐞?') return '已处理'
  if (text === '澶勭悊涓?') return '处理中'
  return text || '处理中'
}

function getAlertStatus(alert) {
  return normalizeAlertStatus(alert.status)
}

function formatRecipients(list = []) {
  return Array.isArray(list) && list.length > 0 ? list.join('、') : '暂无'
}

async function loadData() {
  const [contactsRes, alertsRes] = await Promise.all([
    axios.get('http://127.0.0.1:3000/api/sos/contacts'),
    axios.get('http://127.0.0.1:3000/api/sos/alerts')
  ])
  contacts.value = contactsRes.data.contacts || []
  alerts.value = alertsRes.data.alerts || []
  await sosStore.fetchUnresolvedCount()
}

function openCreateContactDialog() {
  contactForm.value = emptyContact()
  contactDialogVisible.value = true
}

function openEditContactDialog(row) {
  contactForm.value = { ...emptyContact(), ...row }
  contactDialogVisible.value = true
}

async function saveContact() {
  const payload = { ...contactForm.value }
  if (payload.id) {
    await axios.put(`http://127.0.0.1:3000/api/sos/contacts/${payload.id}`, payload)
    ElMessage.success('联系人已更新')
  } else {
    await axios.post('http://127.0.0.1:3000/api/sos/contacts', payload)
    ElMessage.success('联系人已新增')
  }
  contactDialogVisible.value = false
  await loadData()
}

async function removeContact(id) {
  await axios.delete(`http://127.0.0.1:3000/api/sos/contacts/${id}`)
  ElMessage.success('联系人已删除')
  await loadData()
}

async function resendSms(id) {
  try {
    const response = await axios.post(`http://127.0.0.1:3000/api/sos/alerts/${id}/resend`)
    ElMessage.success(response.data.message || '短信已重发')
  } catch (error) {
    ElMessage.error('短信重发失败')
  }
  await loadData()
}

async function markResolved(id) {
  await axios.patch(`http://127.0.0.1:3000/api/sos/alerts/${id}/status`, {
    status: '已处理',
    handledBy: '后台管理员'
  })
  ElMessage.success('事件已标记为处理完成')
  await loadData()
}

async function reopenAlert(id) {
  await axios.patch(`http://127.0.0.1:3000/api/sos/alerts/${id}/status`, {
    status: '处理中',
    handledBy: '后台管理员'
  })
  ElMessage.success('事件已重新打开')
  await loadData()
}

async function removeAlert(id) {
  await axios.delete(`http://127.0.0.1:3000/api/sos/alerts/${id}`)
  ElMessage.success('事件已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped>
.page {
  padding: 24px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.summary-card {
  padding: 20px;
  border-radius: 20px;
  background: #fff;
}

.summary-card strong {
  display: block;
  margin-top: 8px;
  font-size: 28px;
}

.summary-card.danger strong {
  color: #d92d20;
}

.double-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
}

.card-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.alert-list {
  display: grid;
  gap: 14px;
}

.alert-card {
  padding: 16px;
  border-radius: 16px;
  background: #fff;
}

.alert-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.alert-top h3 {
  margin: 0 0 6px;
}

.alert-top p,
.alert-location {
  margin: 0;
  color: #667085;
}

.sms-panel {
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: #f8fafc;
}

.sms-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
}

.sms-message {
  margin: 6px 0 0;
  color: #667085;
}

.alert-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

@media (max-width: 900px) {
  .summary-grid,
  .double-grid {
    grid-template-columns: 1fr;
  }
}
</style>
