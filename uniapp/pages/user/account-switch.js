const { request } = require('../../utils/api')
const { ensureUserProfile, hydrateUserScopeFromCloud } = require('../../utils/userScope')

function normalizeAccounts(list) {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    id: Number(item?.id || 0) || 0,
    username: String(item?.username || '').trim(),
    region: String(item?.region || '未知地区').trim() || '未知地区'
  })).filter((item) => item.username)
}

Page({
  data: {
    requiredLogin: false,
    activeTab: 'login',
    currentUser: '',
    accounts: [],
    form: {
      username: '',
      password: '',
      region: '福建'
    },
    loading: false
  },

  onLoad(options) {
    wx.setNavigationBarTitle({ title: '账号登录' })
    this.setData({
      requiredLogin: String(options?.required || '') === '1'
    })
  },

  onShow() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    this.setData({
      currentUser: String(userInfo.nickName || '').trim()
    })
    this.loadPublicAccounts()
  },

  async loadPublicAccounts() {
    try {
      const res = await request({ url: '/api/user/public-accounts' })
      this.setData({
        accounts: normalizeAccounts(res?.accounts || [])
      })
    } catch (error) {
      console.warn('[account-switch] loadPublicAccounts failed:', error)
    }
  },

  switchTab(e) {
    const tab = String(e.currentTarget.dataset.tab || 'login')
    if (tab !== 'login' && tab !== 'register') return
    this.setData({ activeTab: tab })
  },

  chooseAccount(e) {
    const username = String(e.currentTarget.dataset.username || '').trim()
    if (!username) return
    this.setData({
      'form.username': username,
      activeTab: 'login'
    })
  },

  removeAccount(e) {
    const id = Number(e.currentTarget.dataset.id || 0)
    const username = String(e.currentTarget.dataset.username || '').trim()
    if (!id || !username) return
    wx.showModal({
      title: '删除账号',
      content: `确认删除账号 ${username} 吗？`,
      confirmColor: '#d92d20',
      success: async (res) => {
        if (!res.confirm) return
        try {
          const result = await request({ url: `/api/user/public-accounts/${id}`, method: 'DELETE' })
          if (result?.status !== 'ok') throw new Error(result?.message || 'DELETE_FAILED')
          const currentUser = String(this.data.currentUser || '').trim()
          if (currentUser && currentUser === username) {
            wx.removeStorageSync('authToken')
            wx.removeStorageSync('userInfo')
            this.setData({ currentUser: '', requiredLogin: true })
          }
          if (String(this.data.form.username || '').trim() === username) {
            this.setData({ 'form.username': '' })
          }
          wx.showToast({ title: '账号已删除', icon: 'success' })
          await this.loadPublicAccounts()
        } catch (error) {
          wx.showToast({ title: error?.message || '删除失败', icon: 'none' })
        }
      }
    })
  },

  onInputUsername(e) {
    this.setData({ 'form.username': e.detail.value })
  },

  onInputPassword(e) {
    this.setData({ 'form.password': e.detail.value })
  },

  onInputRegion(e) {
    this.setData({ 'form.region': e.detail.value })
  },

  async submit() {
    if (this.data.loading) return
    const activeTab = this.data.activeTab
    const username = String(this.data.form.username || '').trim()
    const password = String(this.data.form.password || '').trim()
    const region = String(this.data.form.region || '福建').trim() || '福建'

    if (!username || !password) {
      wx.showToast({ title: '请输入用户名和密码', icon: 'none' })
      return
    }

    this.setData({ loading: true })
    try {
      if (activeTab === 'register') {
        await request({
          url: '/api/user/register',
          method: 'POST',
          data: { username, password, role: 'user', region }
        })
      }

      const loginRes = await request({
        url: '/api/user/login',
        method: 'POST',
        data: { username, password }
      })

      if (loginRes?.status !== 'ok' || !loginRes?.token || !loginRes?.user) {
        throw new Error('LOGIN_FAILED')
      }

      const user = loginRes.user
      const nextUserInfo = {
        id: Number(user.id || 0) || 0,
        nickName: String(user.username || username),
        region: String(user.region || region),
        level: String(user.level || 'Lv.1'),
        avatar: String(user.avatar || '')
      }

      wx.setStorageSync('authToken', loginRes.token)
      wx.setStorageSync('userInfo', nextUserInfo)
      wx.setStorageSync('lastLoginUsername', nextUserInfo.nickName)

      await ensureUserProfile()
      await hydrateUserScopeFromCloud()

      wx.showToast({ title: activeTab === 'register' ? '注册并登录成功' : '登录成功', icon: 'success' })
      setTimeout(() => {
        wx.switchTab({ url: '/pages/hiking/index' })
      }, 260)
    } catch (error) {
      wx.showToast({
        title: activeTab === 'register' ? '注册失败或账号已存在' : '登录失败，请检查账号密码',
        icon: 'none'
      })
      console.warn('[account-switch] submit failed:', error)
    } finally {
      this.setData({ loading: false })
    }
  },

  logoutCurrent() {
    wx.removeStorageSync('authToken')
    wx.showToast({ title: '已退出登录', icon: 'none' })
    this.setData({
      requiredLogin: true,
      currentUser: ''
    })
  }
})
