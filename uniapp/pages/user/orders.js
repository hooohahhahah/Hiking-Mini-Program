const { getScopedStorage } = require('../../utils/userScope')

Page({
  data: {
    title: '我的下载',
    items: []
  },

  onShow() {
    const items = (getScopedStorage('downloadedRoutes', []) || []).map((item) => ({
      ...item,
      downloadedAt: item.downloadedAt || new Date().toLocaleString()
    }))
    this.setData({
      items
    })
  },

  openTrackCenter() {
    wx.navigateTo({
      url: '/pages/track/index'
    })
  }
})
