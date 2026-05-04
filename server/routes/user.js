const express = require('express')
const jwt = require('jsonwebtoken')
const auth = require('../middleware/auth')
const { users: fallbackUsers } = require('../data/store')
const { isMongoReady } = require('../services/mongo')
const User = require('../models/User')
const UserState = require('../models/UserState')

const router = express.Router()
const fallbackFeedbackThreads = new Map()

// 统一输出安全用户对象，避免返回密码/内部字段
function toSafeUser(user) {
  if (!user) return null
  const safe = { ...user }
  delete safe.password
  delete safe._id
  return safe
}

function normalizeUsername(value) {
  return String(value || '').trim()
}

function normalizePassword(value) {
  return String(value || '')
}

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeMessageList(input) {
  if (!Array.isArray(input)) return []
  return input
    .map((item) => ({
      id: Number(item?.id || 0) || Date.now(),
      sender: item?.sender === 'admin' ? 'admin' : 'user',
      username: normalizeUsername(item?.username),
      text: normalizeText(item?.text),
      createdAt: item?.createdAt || new Date().toISOString(),
      readByUser: item?.readByUser !== false,
      readByAdmin: item?.readByAdmin === true
    }))
    .filter((item) => item.text)
}

async function readFeedbackThread({ userId, username }) {
  const safeUsername = normalizeUsername(username)
  if (!isMongoReady()) {
    const key = safeUsername || String(userId || '')
    const messages = normalizeMessageList(fallbackFeedbackThreads.get(key) || [])
    return {
      userId: Number(userId || 0) || null,
      username: safeUsername || key || '',
      messages
    }
  }
  const state = await findUserState({ userId, username: safeUsername })
  const thread = state?.data?.feedbackThread || {}
  return {
    userId: Number(state?.userId || userId || 0) || null,
    username: normalizeUsername(state?.username || safeUsername),
    messages: normalizeMessageList(thread.messages || [])
  }
}

async function saveFeedbackThread({ userId, username, messages }) {
  const safeUsername = normalizeUsername(username)
  const normalizedMessages = normalizeMessageList(messages)
  if (!isMongoReady()) {
    const key = safeUsername || String(userId || '')
    fallbackFeedbackThreads.set(key, normalizedMessages)
    return {
      userId: Number(userId || 0) || null,
      username: safeUsername || key || '',
      messages: normalizedMessages
    }
  }
  const saved = await upsertUserState({
    userId,
    username: safeUsername,
    patchData: {
      feedbackThread: {
        messages: normalizedMessages,
        updatedAt: new Date().toISOString()
      }
    },
    merge: true
  })
  return {
    userId: Number(saved?.userId || userId || 0) || null,
    username: normalizeUsername(saved?.username || safeUsername),
    messages: normalizeMessageList(saved?.data?.feedbackThread?.messages || [])
  }
}

function buildToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '24h' }
  )
}

// 保证系统存在默认管理员（便于首次部署和答辩演示）
async function ensureDefaultAdmin() {
  const admin = {
    id: 1,
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    status: '正常',
    region: '福建',
    level: 'Lv.99',
    avatar: ''
  }

  if (!isMongoReady()) {
    const existed = fallbackUsers.find((item) => item.username === admin.username)
    if (!existed) fallbackUsers.unshift(admin)
    await ensureUserPasswordDefaults()
    return
  }

  const existed = await User.findOne({ username: admin.username }).lean()
  if (!existed) {
    await User.create({
      ...admin,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  }
  await ensureUserPasswordDefaults()
}

async function ensureUserPasswordDefaults() {
  const defaultPassword = '123456'
  if (!isMongoReady()) {
    fallbackUsers.forEach((item) => {
      if (!String(item.password || '').trim()) item.password = defaultPassword
    })
    return
  }
  await User.updateMany(
    {
      $or: [
        { password: { $exists: false } },
        { password: null },
        { password: '' }
      ]
    },
    {
      $set: {
        password: defaultPassword,
        updatedAt: new Date().toISOString()
      }
    }
  )
}

// 用户持久化层：Mongo 可用时走数据库，不可用时回退内存
async function findUserByUsername(username) {
  if (!isMongoReady()) return fallbackUsers.find((item) => item.username === username) || null
  return User.findOne({ username }).lean()
}

async function findUserByCredentials(username, password) {
  if (!isMongoReady()) return fallbackUsers.find((item) => item.username === username && item.password === password) || null
  return User.findOne({ username, password }).lean()
}

async function nextUserId() {
  if (!isMongoReady()) {
    const maxId = fallbackUsers.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0)
    return maxId + 1
  }
  const top = await User.findOne().sort({ id: -1 }).lean()
  return Number(top?.id || 0) + 1
}

async function createUser(data) {
  if (!isMongoReady()) {
    const user = { ...data }
    fallbackUsers.push(user)
    return user
  }
  return (await User.create(data)).toObject()
}

async function listUsers() {
  if (!isMongoReady()) return fallbackUsers
  return User.find().sort({ id: 1 }).lean()
}

async function getUserById(id) {
  if (!isMongoReady()) return fallbackUsers.find((item) => item.id === id) || null
  return User.findOne({ id }).lean()
}

async function updateUserById(id, patch) {
  if (!isMongoReady()) {
    const index = fallbackUsers.findIndex((item) => item.id === id)
    if (index === -1) return null
    fallbackUsers[index] = { ...fallbackUsers[index], ...patch, id: fallbackUsers[index].id }
    return fallbackUsers[index]
  }
  return User.findOneAndUpdate(
    { id },
    { $set: { ...patch, updatedAt: new Date().toISOString() } },
    { new: true, lean: true }
  )
}

async function deleteUserById(id) {
  if (!isMongoReady()) {
    const index = fallbackUsers.findIndex((item) => Number(item.id) === Number(id))
    if (index === -1) return null
    const [removed] = fallbackUsers.splice(index, 1)
    return removed
  }
  return User.findOneAndDelete({ id: Number(id) }).lean()
}

async function deleteUserStateByUser({ userId, username }) {
  if (!isMongoReady()) return
  if (Number(userId || 0) > 0) {
    await UserState.deleteMany({ userId: Number(userId) })
  }
  if (username) {
    await UserState.deleteMany({ username })
  }
}

// 用户私有状态持久化（收藏/记录/装备/SOS 等聚合状态）
async function nextUserStateId() {
  const top = await UserState.findOne().sort({ id: -1 }).lean()
  return Number(top?.id || 0) + 1
}

async function findUserState({ userId, username }) {
  if (!isMongoReady()) return null
  if (Number(userId || 0) > 0) return UserState.findOne({ userId: Number(userId) }).lean()
  if (username) return UserState.findOne({ username }).lean()
  return null
}

async function upsertUserState({ userId, username, patchData, merge = true }) {
  if (!isMongoReady()) {
    return {
      userId: Number(userId || 0) || null,
      username: username || '',
      data: patchData || {},
      updatedAt: new Date().toISOString()
    }
  }

  const now = new Date().toISOString()
  const existing = await findUserState({ userId, username })
  const nextData = merge ? { ...(existing?.data || {}), ...(patchData || {}) } : { ...(patchData || {}) }
  const condition = Number(userId || 0) > 0 ? { userId: Number(userId) } : { username }

  return UserState.findOneAndUpdate(
    condition,
    {
      $set: {
        userId: Number(userId || existing?.userId || 0) || null,
        username: username || existing?.username || '',
        data: nextData,
        updatedAt: now
      },
      $setOnInsert: {
        id: await nextUserStateId(),
        createdAt: now
      }
    },
    { upsert: true, new: true, lean: true }
  )
}

// 注册：创建普通用户账号
router.post('/register', async (req, res) => {
  await ensureDefaultAdmin()
  const username = normalizeUsername(req.body?.username)
  const password = normalizePassword(req.body?.password)
  const role = String(req.body?.role || 'user').trim() || 'user'

  if (!username || !password) return res.status(400).json({ status: 'error', message: '用户名和密码不能为空' })

  const existed = await findUserByUsername(username)
  if (existed) return res.status(400).json({ status: 'error', message: '用户名已存在' })

  const user = await createUser({
    id: await nextUserId(),
    username,
    password,
    role,
    status: '正常',
    region: String(req.body?.region || '福建').trim() || '福建',
    level: String(req.body?.level || 'Lv.1').trim() || 'Lv.1',
    avatar: String(req.body?.avatar || '').trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })

  return res.status(201).json({ status: 'ok', user: toSafeUser(user) })
})

// 登录：支持 adminOnly 校验，用于后台管理端登录
router.post('/login', async (req, res) => {
  await ensureDefaultAdmin()
  const username = normalizeUsername(req.body?.username)
  const password = normalizePassword(req.body?.password)
  const adminOnly = String(req.body?.adminOnly || '') === 'true' || req.body?.adminOnly === true

  if (!username || !password) return res.status(400).json({ status: 'error', message: '用户名和密码不能为空' })

  const user = await findUserByCredentials(username, password)
  if (!user) return res.status(401).json({ status: 'error', message: '用户名或密码错误' })
  if (adminOnly && user.role !== 'admin') return res.status(403).json({ status: 'error', message: '当前账号不是管理员' })
  if (String(user.status || '') === '已停用') return res.status(403).json({ status: 'error', message: '账号已停用，请联系管理员' })

  return res.json({ status: 'ok', token: buildToken(user), user: toSafeUser(user) })
})

// 小程序公开账号列表：用于“账号切换/登录”页面展示，不返回密码
router.get('/public-accounts', async (_req, res) => {
  await ensureDefaultAdmin()
  const users = await listUsers()
  const accounts = users.map((item) => ({
    id: Number(item.id || 0) || 0,
    username: normalizeUsername(item.username),
    region: normalizeText(item.region || '未知地区'),
    role: normalizeText(item.role || 'user'),
    status: normalizeText(item.status || '正常')
  }))
  return res.json({ status: 'ok', accounts })
})

// 小程序快捷账号删除（演示用途）：删除普通账号并清理用户私有状态
router.delete('/public-accounts/:id', async (req, res) => {
  await ensureDefaultAdmin()
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: '无效账号 ID' })

  const target = await getUserById(id)
  if (!target) return res.status(404).json({ status: 'error', message: '用户不存在' })
  if (String(target.role || '').toLowerCase() === 'admin') {
    return res.status(403).json({ status: 'error', message: '管理员账号不允许删除' })
  }

  await deleteUserById(id)
  await deleteUserStateByUser({ userId: target.id, username: target.username })
  fallbackFeedbackThreads.delete(String(target.username || ''))
  fallbackFeedbackThreads.delete(String(target.id || ''))

  return res.json({ status: 'ok', message: '账号已删除' })
})

// 当前登录用户信息
router.get('/me', auth, async (req, res) => {
  const user = await getUserById(Number(req.user.id))
  if (!user) return res.status(404).json({ status: 'error', message: '未找到用户' })
  return res.json({ status: 'ok', user: toSafeUser(user) })
})

// 获取用户私有状态（小程序接口优先的数据入口）
router.get('/state/get', async (req, res) => {
  const userId = Number(req.query?.userId || 0) || null
  const username = normalizeUsername(req.query?.username)
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })
  const state = await findUserState({ userId, username })
  return res.json({ success: true, state: state || null, data: state?.data || {} })
})

// 保存用户私有状态（支持 merge 增量覆盖）
router.put('/state/save', async (req, res) => {
  const userId = Number(req.body?.userId || 0) || null
  const username = normalizeUsername(req.body?.username)
  const merge = req.body?.merge !== false
  const patchData = req.body?.data && typeof req.body.data === 'object' ? req.body.data : {}
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })
  const saved = await upsertUserState({ userId, username, patchData, merge })
  return res.json({ success: true, state: saved, data: saved?.data || {} })
})

// 用户反馈会话：用户读取自己的历史消息（管理员回复也在同一会话）
router.get('/feedback/thread', async (req, res) => {
  const userId = Number(req.query?.userId || 0) || null
  const username = normalizeUsername(req.query?.username)
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })

  const thread = await readFeedbackThread({ userId, username })
  const nextMessages = thread.messages.map((msg) => (msg.sender === 'admin' ? { ...msg, readByUser: true } : msg))
  const changed = nextMessages.some((msg, idx) => msg.readByUser !== thread.messages[idx]?.readByUser)
  const saved = changed
    ? await saveFeedbackThread({ userId: thread.userId || userId, username: thread.username || username, messages: nextMessages })
    : thread

  return res.json({
    success: true,
    thread: {
      userId: saved.userId,
      username: saved.username,
      unreadForUser: saved.messages.filter((msg) => msg.sender === 'admin' && !msg.readByUser).length,
      unreadForAdmin: saved.messages.filter((msg) => msg.sender === 'user' && !msg.readByAdmin).length,
      messages: saved.messages
    }
  })
})

// 用户发送反馈消息
router.post('/feedback/send', async (req, res) => {
  const userId = Number(req.body?.userId || 0) || null
  const username = normalizeUsername(req.body?.username)
  const text = normalizeText(req.body?.text)
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })
  if (!text) return res.status(400).json({ success: false, message: '反馈内容不能为空' })

  const thread = await readFeedbackThread({ userId, username })
  const nextMessages = [
    ...thread.messages,
    {
      id: Date.now(),
      sender: 'user',
      username: thread.username || username,
      text,
      createdAt: new Date().toISOString(),
      readByUser: true,
      readByAdmin: false
    }
  ]
  const saved = await saveFeedbackThread({
    userId: thread.userId || userId,
    username: thread.username || username,
    messages: nextMessages
  })
  return res.json({ success: true, thread: saved })
})

// 管理端：反馈会话列表（按最后更新时间倒序）
router.get('/feedback/admin/list', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: '没有权限访问' })

  if (!isMongoReady()) {
    const list = Array.from(fallbackFeedbackThreads.entries()).map(([key, messages]) => {
      const normalized = normalizeMessageList(messages)
      const last = normalized[normalized.length - 1] || null
      return {
        threadKey: key,
        username: key,
        userId: null,
        total: normalized.length,
        unreadForAdmin: normalized.filter((msg) => msg.sender === 'user' && !msg.readByAdmin).length,
        lastMessage: last?.text || '',
        lastAt: last?.createdAt || ''
      }
    })
    list.sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)))
    return res.json({ success: true, list })
  }

  const docs = await UserState.find({ 'data.feedbackThread.messages.0': { $exists: true } }, { userId: 1, username: 1, data: 1 })
    .sort({ updatedAt: -1 })
    .lean()

  const list = docs.map((doc) => {
    const messages = normalizeMessageList(doc?.data?.feedbackThread?.messages || [])
    const last = messages[messages.length - 1] || null
    return {
      threadKey: `${doc?.userId || ''}|${doc?.username || ''}`,
      username: doc?.username || '',
      userId: Number(doc?.userId || 0) || null,
      total: messages.length,
      unreadForAdmin: messages.filter((msg) => msg.sender === 'user' && !msg.readByAdmin).length,
      lastMessage: last?.text || '',
      lastAt: last?.createdAt || ''
    }
  })

  return res.json({ success: true, list })
})

// 管理端：读取指定用户反馈会话历史（并标记用户消息已读）
router.get('/feedback/admin/thread', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: '没有权限访问' })
  const userId = Number(req.query?.userId || 0) || null
  const username = normalizeUsername(req.query?.username)
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })

  const thread = await readFeedbackThread({ userId, username })
  const nextMessages = thread.messages.map((msg) => (msg.sender === 'user' ? { ...msg, readByAdmin: true } : msg))
  const changed = nextMessages.some((msg, idx) => msg.readByAdmin !== thread.messages[idx]?.readByAdmin)
  const saved = changed
    ? await saveFeedbackThread({ userId: thread.userId || userId, username: thread.username || username, messages: nextMessages })
    : thread

  return res.json({ success: true, thread: saved })
})

// 管理端：回复用户反馈
router.post('/feedback/admin/reply', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: '没有权限访问' })
  const userId = Number(req.body?.userId || 0) || null
  const username = normalizeUsername(req.body?.username)
  const text = normalizeText(req.body?.text)
  if (!userId && !username) return res.status(400).json({ success: false, message: '缺少 userId 或 username' })
  if (!text) return res.status(400).json({ success: false, message: '回复内容不能为空' })

  const thread = await readFeedbackThread({ userId, username })
  const nextMessages = [
    ...thread.messages,
    {
      id: Date.now(),
      sender: 'admin',
      username: req.user.username || 'admin',
      text,
      createdAt: new Date().toISOString(),
      readByUser: false,
      readByAdmin: true
    }
  ]
  const saved = await saveFeedbackThread({
    userId: thread.userId || userId,
    username: thread.username || username,
    messages: nextMessages
  })
  return res.json({ success: true, thread: saved })
})

// 小程序“游客/本地用户”上报：自动注册或更新资料
router.post('/upsert-profile', async (req, res) => {
  await ensureDefaultAdmin()
  const username = normalizeUsername(req.body?.username || req.body?.nickName)
  if (!username) return res.status(400).json({ status: 'error', message: '缺少用户名' })

  const existed = await findUserByUsername(username)
  const profilePatch = {
    region: String(req.body?.region || '福建').trim() || '福建',
    level: String(req.body?.level || 'Lv.1').trim() || 'Lv.1',
    avatar: String(req.body?.avatar || '').trim()
  }

  let user = existed
  if (!existed) {
    user = await createUser({
      id: await nextUserId(),
      username,
      password: String(req.body?.password || '123456'),
      role: 'user',
      status: '正常',
      ...profilePatch,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })
  } else {
    user = await updateUserById(existed.id, profilePatch)
  }

  return res.json({ status: 'ok', user: toSafeUser(user) })
})

// 管理端：用户列表
router.get('/', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: '没有权限访问' })
  const users = await listUsers()
  return res.json({ status: 'ok', users: users.map(toSafeUser) })
})

// 管理端：单个用户详情
router.get('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: '没有权限访问' })
  const user = await getUserById(Number(req.params.id))
  if (!user) return res.status(404).json({ status: 'error', message: '未找到用户' })
  return res.json({ status: 'ok', user: toSafeUser(user) })
})

// 管理端：更新用户资料/状态
router.put('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: '没有权限访问' })
  const id = Number(req.params.id)
  const existed = await getUserById(id)
  if (!existed) return res.status(404).json({ status: 'error', message: '未找到用户' })

  const patch = { ...req.body, id: existed.id }
  if (!req.body?.password) delete patch.password
  const updated = await updateUserById(id, patch)
  return res.json({ status: 'ok', user: toSafeUser(updated) })
})

// 管理端：删除用户（仅管理员，且不允许删除管理员账号）
router.delete('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ status: 'error', message: '没有权限访问' })
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: '无效用户 ID' })

  const target = await getUserById(id)
  if (!target) return res.status(404).json({ status: 'error', message: '未找到用户' })
  if (String(target.role || '').toLowerCase() === 'admin') {
    return res.status(403).json({ status: 'error', message: '管理员账号不允许删除' })
  }

  await deleteUserById(id)
  await deleteUserStateByUser({ userId: target.id, username: target.username })
  fallbackFeedbackThreads.delete(String(target.username || ''))
  fallbackFeedbackThreads.delete(String(target.id || ''))

  return res.json({ status: 'ok', message: '用户已删除', user: toSafeUser(target) })
})

module.exports = router
