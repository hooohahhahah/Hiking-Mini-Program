Page({
  data: {
    title: '设置',
    currentUser: '未登录',
    items: [
      { id: 1, label: '消息通知', desc: '活动提醒、下载完成和系统通知', enabled: true },
      { id: 2, label: '定位权限', desc: '用于轨迹记录、导航和一键求助', enabled: true },
      { id: 3, label: '离线地图自动更新', desc: '离线地图有新版本时自动提醒', enabled: false },
      { id: 4, label: '隐私数据展示', desc: '显示我的统计、收藏和下载数据', enabled: true }
    ]
  },

  onShow() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    this.setData({
      currentUser: String(userInfo.nickName || '未登录')
    })
  },

  toggleSetting(e) {
    const id = Number(e.currentTarget.dataset.id)
    const items = this.data.items.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    this.setData({ items })
  },

  goAccountSwitch() {
    wx.navigateTo({
      url: '/pages/user/account-switch'
    })
  }
})

