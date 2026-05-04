const { ensureUserProfile, hydrateUserScopeFromCloud } = require('./utils/userScope')

function hasLoginSession() {
  const token = String(wx.getStorageSync('authToken') || '').trim()
  const userInfo = wx.getStorageSync('userInfo') || {}
  return Boolean(token && String(userInfo.nickName || '').trim())
}

function redirectToLoginIfNeeded() {
  if (hasLoginSession()) return
  const pages = getCurrentPages()
  const current = pages[pages.length - 1]
  const route = String(current?.route || '')
  if (route === 'pages/user/account-switch') return
  wx.reLaunch({
    url: '/pages/user/account-switch?required=1'
  })
}

App({
  globalData: {
    appName: '行云赋',
    version: '1.0.0'
  },
  async onLaunch() {
    redirectToLoginIfNeeded()
    if (!hasLoginSession()) return
    await ensureUserProfile()
    await hydrateUserScopeFromCloud()
  },
  async onShow() {
    redirectToLoginIfNeeded()
  },
  onHide() {}
})

