const express = require('express')
const {
  getContacts,
  getContactById,
  createContact,
  updateContact,
  deleteContact,
  getAlerts,
  getAlertById,
  createAlert,
  updateAlert,
  deleteAlert
} = require('../services/dataLayer')
const { sendEmergencySms } = require('../services/sms')
const { getJson, setJson, delKeys } = require('../services/cache')
const { createFlexibleModel } = require('../models/base')
const { isMongoReady } = require('../services/mongo')
const User = require('../models/User')
const store = require('../data/store')

const router = express.Router()
const SmsLog = createFlexibleModel('SmsLog', 'smsLogs')

const STATUS_PROCESSING = '处理中'
const STATUS_RESOLVED = '已处理'

const CACHE_KEYS = {
  contacts: 'sos:contacts',
  alerts: 'sos:alerts'
}

function alertKey(id) {
  return `sos:alert:${id}`
}

function contactsCacheKey(userName) {
  return userName ? `${CACHE_KEYS.contacts}:${userName}` : CACHE_KEYS.contacts
}

function alertsCacheKey(userName) {
  return userName ? `${CACHE_KEYS.alerts}:${userName}` : CACHE_KEYS.alerts
}

function getUserNameFromReq(req) {
  const queryName = String(req.query?.userName || '').trim()
  const bodyName = String(req.body?.userName || '').trim()
  const headerName = String(req.headers?.['x-user-name'] || '').trim()
  return queryName || bodyName || headerName || ''
}

function normalizeStatus(input) {
  const text = String(input || '').trim().toLowerCase()
  if (!text) return STATUS_PROCESSING
  if (text.includes('已处理') || text.includes('resolved') || text.includes('done') || text.includes('completed')) {
    return STATUS_RESOLVED
  }
  if (text.includes('处理中') || text.includes('processing') || text.includes('pending')) {
    return STATUS_PROCESSING
  }
  return String(input || STATUS_PROCESSING)
}

function toNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function isValidLatLng(latitude, longitude) {
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
}

function buildEmergencyMessage({ latitude, longitude, message }) {
  return `【徒步救援】我在 纬度${latitude} 经度${longitude}，求救信息：${message}，请尽快联系。地图：https://maps.google.com/?q=${latitude},${longitude}`
}

async function resolveUserNameByUserId(userId) {
  const id = Number(userId)
  if (!Number.isInteger(id) || id <= 0) return null
  if (isMongoReady()) {
    const user = await User.findOne({ id }).lean()
    return user?.username || null
  }
  const user = (store.users || []).find((item) => Number(item.id) === id)
  return user?.username || null
}

async function nextSmsLogId() {
  if (isMongoReady()) {
    const latest = await SmsLog.findOne().sort({ id: -1 }).lean()
    return latest?.id ? Number(latest.id) + 1 : 1
  }
  const list = Array.isArray(store.smsLogs) ? store.smsLogs : []
  const maxId = list.reduce((acc, item) => Math.max(acc, Number(item.id) || 0), 0)
  return maxId + 1
}

function normalizeInputContacts(rawContacts) {
  const list = Array.isArray(rawContacts) ? rawContacts : []
  return list
    .map((item) => ({
      name: String(item?.name || '').trim(),
      phone: String(item?.phone || '').trim(),
      relation: String(item?.relation || '').trim(),
      isPrimary: Boolean(item?.isPrimary || item?.primary)
    }))
    .filter((item) => item.phone)
}

async function ensureContactsSyncedToBackend({ userId, userName, contacts }) {
  if (!contacts.length) return
  const all = await getContacts()
  for (const contact of contacts) {
    const found = all.find((item) => {
      const samePhone = String(item.phone || '') === contact.phone
      if (!samePhone) return false
      if (item.userId != null && userId) return Number(item.userId) === Number(userId)
      return String(item.userName || '') === String(userName || '')
    })
    if (found) {
      await updateContact(found.id, {
        ...found,
        name: contact.name || found.name || '',
        relation: contact.relation || found.relation || '',
        primary: contact.isPrimary
      })
    } else {
      await createContact({
        userId: Number(userId || 0),
        userName: userName || '',
        name: contact.name || '',
        phone: contact.phone,
        relation: contact.relation || '',
        primary: contact.isPrimary
      })
    }
  }
  await delKeys([CACHE_KEYS.contacts])
}

async function createSmsLogsForEvent({ eventId, userId, recipients, smsResult, content }) {
  const now = new Date().toLocaleString('zh-CN', { hour12: false })
  let id = await nextSmsLogId()
  const docs = recipients.map((contact) => ({
    id: id++,
    eventId: Number(eventId),
    userId: Number(userId || 0),
    phone: contact.phone,
    relation: contact.relation || '',
    isPrimary: Boolean(contact.primary || contact.isPrimary),
    provider: smsResult.provider || 'mock',
    status: smsResult.success ? 'success' : 'failed',
    code: smsResult.code || '',
    message: smsResult.message || '',
    content,
    createTime: now
  }))
  if (isMongoReady()) {
    if (docs.length) await SmsLog.insertMany(docs)
  } else {
    if (!Array.isArray(store.smsLogs)) store.smsLogs = []
    store.smsLogs.unshift(...docs)
  }
}

async function sendAndLogSms({ alert, userId, recipients, smsText }) {
  const smsResult = await sendEmergencySms({
    phoneNumbers: recipients.map((item) => item.phone),
    templateParams: {
      user: alert.userName || '',
      location: alert.location || '',
      message: smsText
    }
  })

  await createSmsLogsForEvent({
    eventId: alert.id,
    userId,
    recipients,
    smsResult,
    content: smsText
  })

  const patch = {
    smsProvider: smsResult.provider || 'mock',
    smsStatus: smsResult.success ? '发送成功' : '发送失败',
    smsMessage: smsResult.message || '',
    smsRecipients: recipients.map((item) => item.phone),
    lastSmsSentAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    smsCode: smsResult.code || ''
  }
  const updated = await updateAlert(alert.id, patch)
  return { smsResult, updated: updated || { ...alert, ...patch } }
}

// 紧急联系人 CRUD
router.get('/contacts', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const key = contactsCacheKey(userName)
  const cached = userName ? null : await getJson(key)
  if (cached) return res.json({ success: true, contacts: cached })

  const contacts = await getContacts()
  const filtered = userName ? contacts.filter((item) => String(item.userName || '') === userName) : contacts
  if (!userName) await setJson(key, filtered, 60)
  res.json({ success: true, contacts: filtered })
})

router.post('/contacts', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const contact = await createContact({
    ...req.body,
    userName: req.body?.userName || userName || 'zeef'
  })
  await delKeys([CACHE_KEYS.contacts])
  res.status(201).json({ success: true, contact })
})

router.get('/contacts/:id', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const contact = await getContactById(Number(req.params.id))
  if (!contact || (userName && String(contact.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到紧急联系人' })
  }
  res.json({ success: true, contact })
})

router.put('/contacts/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const existing = await getContactById(id)
  if (!existing || (userName && String(existing.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到紧急联系人' })
  }
  const contact = await updateContact(id, { ...req.body, userName: existing.userName || userName || 'zeef' })
  await delKeys([CACHE_KEYS.contacts])
  res.json({ success: true, contact })
})

router.delete('/contacts/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const existing = await getContactById(id)
  if (!existing || (userName && String(existing.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到紧急联系人' })
  }
  const contact = await deleteContact(id)
  await delKeys([CACHE_KEYS.contacts])
  res.json({ success: true, contact })
})

// SOS 事件
router.get('/alerts', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const key = alertsCacheKey(userName)
  const cached = userName ? null : await getJson(key)
  if (cached) return res.json({ success: true, alerts: cached })

  const alerts = await getAlerts()
  const filtered = userName ? alerts.filter((item) => String(item.userName || '') === userName) : alerts
  if (!userName) await setJson(key, filtered, 30)
  res.json({ success: true, alerts: filtered })
})

router.get('/unresolved-count', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const alerts = await getAlerts()
  const filtered = userName ? alerts.filter((item) => String(item.userName || '') === userName) : alerts
  const count = filtered.filter((item) => normalizeStatus(item.status) !== STATUS_RESOLVED).length
  res.json({ count })
})

router.get('/alerts/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const key = alertKey(id)
  const cached = await getJson(key)
  if (cached) {
    if (userName && String(cached.userName || '') !== userName) {
      return res.status(404).json({ success: false, message: '未找到 SOS 事件' })
    }
    return res.json({ success: true, alert: cached })
  }

  const alert = await getAlertById(id)
  if (!alert || (userName && String(alert.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到 SOS 事件' })
  }
  await setJson(key, alert, 30)
  res.json({ success: true, alert })
})

// 标准创建接口
router.post('/create', async (req, res) => {
  try {
    const userId = toNumber(req.body?.userId)
    const latitude = toNumber(req.body?.latitude)
    const longitude = toNumber(req.body?.longitude)
    const message = String(req.body?.message || '').trim()
    const bodyUserName = String(req.body?.userName || '').trim()

    if (!userId || !message || latitude === null || longitude === null) {
      return res.status(400).json({ code: 1, message: '参数不完整：需要 userId、latitude、longitude、message' })
    }
    if (!isValidLatLng(latitude, longitude)) {
      return res.status(400).json({ code: 1, message: '经纬度超出有效范围' })
    }

    const userName = (await resolveUserNameByUserId(userId)) || bodyUserName || getUserNameFromReq(req) || `user_${userId}`
    const createTime = new Date().toLocaleString('zh-CN', { hour12: false })
    const location = `${latitude},${longitude}`

    const alert = await createAlert({
      userId: Number(userId),
      userName,
      latitude,
      longitude,
      location,
      message,
      status: STATUS_PROCESSING,
      sentAt: createTime,
      createTime,
      smsStatus: '待发送',
      smsProvider: (process.env.SMS_PROVIDER || 'mock').toLowerCase(),
      smsMessage: '等待发送',
      smsRecipients: [],
      lastSmsSentAt: ''
    })

    const inputContacts = normalizeInputContacts(req.body?.contacts)
    if (inputContacts.length > 0) {
      await ensureContactsSyncedToBackend({ userId, userName, contacts: inputContacts })
    }

    const allContacts = await getContacts()
    let recipients = allContacts.filter((item) => {
      if (item.userId != null && userId) return Number(item.userId) === Number(userId)
      return String(item.userName || '') === userName
    })
    if (recipients.length === 0 && inputContacts.length > 0) {
      recipients = inputContacts.map((item) => ({
        phone: item.phone,
        relation: item.relation || '',
        primary: item.isPrimary
      }))
    }

    const smsText = buildEmergencyMessage({ latitude, longitude, message })
    const { smsResult } = await sendAndLogSms({
      alert,
      userId: Number(userId),
      recipients,
      smsText
    })

    await delKeys([CACHE_KEYS.alerts, alertKey(alert.id)])
    return res.status(201).json({
      code: 0,
      eventId: alert.id,
      sms: {
        success: smsResult.success,
        provider: smsResult.provider,
        code: smsResult.code,
        message: smsResult.message,
        recipientCount: recipients.length
      }
    })
  } catch (error) {
    return res.status(500).json({ code: 1, message: `创建 SOS 失败: ${error.message}` })
  }
})

// 兼容旧接口
router.post('/send', async (req, res) => {
  try {
    const body = req.body || {}
    const userName = getUserNameFromReq(req) || String(body.userName || '').trim() || 'zeef'
    const latitude = toNumber(body.latitude) ?? toNumber(body.lat)
    const longitude = toNumber(body.longitude) ?? toNumber(body.lng)
    const message = String(body.message || '').trim() || 'SOS 求救'
    const createTime = new Date().toLocaleString('zh-CN', { hour12: false })
    const location = body.location || (latitude !== null && longitude !== null ? `${latitude},${longitude}` : '位置未知')

    const alert = await createAlert({
      status: STATUS_PROCESSING,
      sentAt: createTime,
      createTime,
      smsStatus: '待发送',
      smsProvider: (process.env.SMS_PROVIDER || 'mock').toLowerCase(),
      smsMessage: '等待发送',
      smsRecipients: [],
      lastSmsSentAt: '',
      ...body,
      userName,
      latitude,
      longitude,
      location,
      message
    })

    const contacts = await getContacts()
    const recipients = contacts.filter((item) => String(item.userName || '') === userName)
    const smsText =
      latitude !== null && longitude !== null
        ? buildEmergencyMessage({ latitude, longitude, message })
        : `【徒步救援】求救信息：${message}，位置：${location}`

    const { smsResult, updated } = await sendAndLogSms({
      alert,
      userId: Number(body.userId || 0),
      recipients,
      smsText
    })

    await delKeys([CACHE_KEYS.alerts, alertKey(alert.id)])
    return res.status(201).json({
      success: true,
      message: smsResult.success ? 'SOS 已发送并完成短信通知' : 'SOS 已记录，但短信发送失败',
      alert: updated,
      smsResult
    })
  } catch (error) {
    return res.status(500).json({ success: false, message: `SOS 发送失败: ${error.message}` })
  }
})

router.post('/alerts/:id/resend', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const alert = await getAlertById(id)
  if (!alert || (userName && String(alert.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到 SOS 事件' })
  }

  const contacts = await getContacts()
  const recipients = contacts.filter((item) => !alert.userName || item.userName === alert.userName)
  const latitude = toNumber(alert.latitude)
  const longitude = toNumber(alert.longitude)
  const smsText =
    latitude !== null && longitude !== null
      ? buildEmergencyMessage({ latitude, longitude, message: alert.message || 'SOS 求助' })
      : `【徒步救援】求救信息：${alert.message || 'SOS 求助'}，位置：${alert.location || '位置未知'}`

  const { smsResult, updated } = await sendAndLogSms({
    alert,
    userId: Number(alert.userId || 0),
    recipients,
    smsText
  })

  await delKeys([CACHE_KEYS.alerts, alertKey(id)])
  res.json({
    success: smsResult.success,
    message: smsResult.success ? '短信已重发' : '短信重发失败',
    alert: updated,
    smsResult
  })
})

router.patch('/alerts/:id/status', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const alert = await getAlertById(id)
  if (!alert || (userName && String(alert.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到 SOS 事件' })
  }
  if (!req.body?.status) {
    return res.status(400).json({ success: false, message: '缺少状态值' })
  }

  const targetStatus = normalizeStatus(req.body.status)
  const updated = await updateAlert(id, {
    status: targetStatus,
    handledAt: targetStatus === STATUS_RESOLVED ? new Date().toLocaleString('zh-CN', { hour12: false }) : '',
    handledBy: req.body.handledBy || '后台管理员',
    handleNote: req.body.handleNote || ''
  })

  await delKeys([CACHE_KEYS.alerts, alertKey(id)])
  res.json({
    success: true,
    message: targetStatus === STATUS_RESOLVED ? '事件已标记为已处理' : '事件已重新打开',
    alert: updated
  })
})

router.delete('/alerts/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const alert = await getAlertById(id)
  if (!alert || (userName && String(alert.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到 SOS 事件' })
  }
  const removed = await deleteAlert(id)
  await delKeys([CACHE_KEYS.alerts, alertKey(id)])
  res.json({ success: true, alert: removed })
})

module.exports = router
