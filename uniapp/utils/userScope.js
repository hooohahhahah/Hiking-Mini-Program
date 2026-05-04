const { getApiBaseUrl } = require('./api')

// 需要“本地 + 云端”双写同步的用户私有键
const SYNC_KEYS = [
  'favorites',
  'importedTracks',
  'trails',
  'totalDistance',
  'myRoutes',
  'routeOfflinePackages',
  'emergencyContacts',
  'sosRecords',
  'equipments',
  'packRecords',
  'downloadedRoutes',
  'registrations'
]

const pendingMap = {}
const timerMap = {}

// 当前小程序用户上下文（按 nickName + userId 作用域隔离）
function getCurrentUser() {
  const userInfo = wx.getStorageSync('userInfo') || {}
  const username = String(userInfo.nickName || '').trim() || 'zeef'
  const userId = Number(userInfo.id || 0) || 0
  return { userId, username }
}

function getCurrentUserName() {
  return getCurrentUser().username
}

// 用户分区 key，避免多账号之间数据串线
function scopedKeyFor(baseKey, username) {
  return `${baseKey}:${username}`
}

function scopedKey(baseKey) {
  return scopedKeyFor(baseKey, getCurrentUserName())
}

// 本地读取：页面首屏快速可用
function getScopedStorage(baseKey, fallbackValue) {
  const key = scopedKey(baseKey)
  const value = wx.getStorageSync(key)
  if (value === '' || value === undefined || value === null) return fallbackValue
  return value
}

// 统一云端请求封装（用于用户状态同步）
function requestCloud({ url, method = 'GET', data = {} }) {
  const fullUrl = `${getApiBaseUrl()}${url}`
  return new Promise((resolve, reject) => {
    wx.request({
      url: fullUrl,
      method,
      data,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(res.data || {})
        reject(new Error(`HTTP_${res.statusCode}`))
      },
      fail: reject
    })
  })
}

// 确保用户资料落库（首次启动/切号后自动补齐 userId）
async function ensureUserProfile() {
  const userInfo = wx.getStorageSync('userInfo') || {}
  const username = String(userInfo.nickName || '').trim() || 'zeef'
  const region = String(userInfo.region || '福建').trim() || '福建'
  const level = String(userInfo.level || 'Lv.1').trim() || 'Lv.1'
  const avatar = String(userInfo.avatar || '').trim()
  try {
    const res = await requestCloud({
      url: '/api/user/upsert-profile',
      method: 'POST',
      data: { username, region, level, avatar }
    })
    if (res?.status === 'ok' && res?.user) {
      wx.setStorageSync('userInfo', {
        ...userInfo,
        id: res.user.id,
        nickName: res.user.username || username,
        region: res.user.region || region,
        level: res.user.level || level,
        avatar: res.user.avatar || avatar
      })
    }
  } catch (error) {
    console.warn('[userScope] ensureUserProfile failed:', error.message || error)
  }
}

// 批量刷盘：将待同步状态写入后端 user_state
function flushSync(username) {
  const patchData = pendingMap[username]
  if (!patchData || typeof patchData !== 'object' || !Object.keys(patchData).length) return
  delete pendingMap[username]

  const userInfo = wx.getStorageSync('userInfo') || {}
  const userId = Number(userInfo.id || 0) || 0
  requestCloud({
    url: '/api/user/state/save',
    method: 'PUT',
    data: {
      userId: userId || null,
      username,
      merge: true,
      data: patchData
    }
  }).catch((error) => {
    console.warn('[userScope] flushSync failed:', error.message || error)
    pendingMap[username] = { ...(pendingMap[username] || {}), ...patchData }
  })
}

// 防抖同步：短时间内多次写本地只触发一次网络请求
function scheduleSync(baseKey, value) {
  const username = getCurrentUserName()
  pendingMap[username] = pendingMap[username] || {}
  pendingMap[username][baseKey] = value

  if (timerMap[username]) clearTimeout(timerMap[username])
  timerMap[username] = setTimeout(() => {
    flushSync(username)
    timerMap[username] = null
  }, 500)
}

// 对外写接口：先写本地，再异步同步后端
function setScopedStorage(baseKey, value) {
  wx.setStorageSync(scopedKey(baseKey), value)
  scheduleSync(baseKey, value)
}

// 启动/页面展示时回拉云端状态，覆盖本地缓存
async function hydrateUserScopeFromCloud(keys = SYNC_KEYS) {
  const userInfo = wx.getStorageSync('userInfo') || {}
  const username = String(userInfo.nickName || '').trim() || 'zeef'
  const userId = Number(userInfo.id || 0) || 0

  try {
    const res = await requestCloud({
      url: `/api/user/state/get?username=${encodeURIComponent(username)}${userId ? `&userId=${userId}` : ''}`
    })
    const cloudData = res?.data && typeof res.data === 'object' ? res.data : {}
    keys.forEach((baseKey) => {
      if (Object.prototype.hasOwnProperty.call(cloudData, baseKey)) {
        wx.setStorageSync(scopedKeyFor(baseKey, username), cloudData[baseKey])
      }
    })
  } catch (error) {
    console.warn('[userScope] hydrateUserScopeFromCloud failed:', error.message || error)
  }
}

module.exports = {
  getCurrentUser,
  getCurrentUserName,
  scopedKey,
  getScopedStorage,
  setScopedStorage,
  ensureUserProfile,
  hydrateUserScopeFromCloud
}
