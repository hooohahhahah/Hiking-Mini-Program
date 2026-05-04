const { getScopedStorage, hydrateUserScopeFromCloud } = require('../../utils/userScope')

Page({
  data: {
    // 用户基础信息与统计面板
    userInfo: {
      nickName: 'zeef',
      avatar: '',
      region: '福建',
      level: 'Lv.1'
    },
    avatarText: 'Z',
    stats: {
      routes: 0,
      records: 0,
      downloads: 0,
      distance: 0,
      ascent: 0,
      maxDistance: 0,
      maxAltitude: 0,
      bestPace: "0'00\"",
      calories: 0
    },
    profileTabs: ['我的路线', '我的记录', '我的下载'],
    activeTab: '我的路线'
  },

  // 每次进入页面优先从云端同步用户私有数据，再刷新 UI
  async onLoad() {
    await hydrateUserScopeFromCloud()
    this.loadUserInfo()
    this.loadStats()
  },

  async onShow() {
    await hydrateUserScopeFromCloud()
    this.loadUserInfo()
    this.loadStats()
  },

  // 读取当前账号资料（昵称/头像/地区）
  loadUserInfo() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    this.setData({
      userInfo: {
        nickName: userInfo.nickName || 'zeef',
        avatar: userInfo.avatar || '',
        region: userInfo.region || '福建',
        level: userInfo.level || 'Lv.1'
      },
      avatarText: (userInfo.nickName || 'zeef').slice(0, 1).toUpperCase()
    })
  },

  // 统计当前账号私有数据：我的路线/记录/下载/收藏等
  loadStats() {
    const downloads = (getScopedStorage('importedTracks', []) || []).filter((item) => item.offlineDownloaded)
    const trails = getScopedStorage('trails', [])
    const routes = getScopedStorage('myRoutes', [])
    const totalDistance = Number(getScopedStorage('totalDistance', 0) || 0)

    const stats = {
      routes: routes.length,
      records: trails.length,
      downloads: downloads.length,
      distance: totalDistance,
      ascent: trails.length > 0 ? 632 : 0,
      maxDistance: trails.length > 0 ? Number(trails[0].distance || 0) : 0,
      maxAltitude: trails.length > 0 ? 3682 : 0,
      bestPace: trails.length > 0 ? "8'12\"" : "0'00\"",
      calories: trails.length > 0 ? 860 : 0
    }

    this.setData({
      stats
    })
  },

  // 标签页切换与功能入口跳转
  switchTab(e) {
    this.setData({
      activeTab: e.currentTarget.dataset.tab
    })
  },

  editProfile() {
    wx.navigateTo({
      url: '/pages/user/profile'
    })
  },

  openCurrentTab() {
    const tab = this.data.activeTab
    if (tab === '我的路线') {
      wx.navigateTo({ url: '/pages/user/my-routes' })
    } else if (tab === '我的记录') {
      wx.navigateTo({ url: '/pages/track/trail-list' })
    } else if (tab === '我的下载') {
      wx.navigateTo({ url: '/pages/user/orders' })
    }
  },

  goToSettings() {
    wx.navigateTo({
      url: '/pages/user/settings'
    })
  },

  goToPublish() {
    wx.navigateTo({
      url: '/pages/user/publish'
    })
  },

  goToPreferences() {
    wx.navigateTo({
      url: '/pages/user/preferences'
    })
  },

  goToFeedback() {
    wx.navigateTo({
      url: '/pages/user/feedback'
    })
  },

  goToAbout() {
    wx.navigateTo({
      url: '/pages/user/about'
    })
  }
})
