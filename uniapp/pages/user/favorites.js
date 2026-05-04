const { getScopedStorage } = require('../../utils/userScope')

Page({
  data: {
    title: '我的收藏',
    items: []
  },

  onShow() {
    this.setData({
      items: getScopedStorage('favorites', [])
    })
  },

  openRoute(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/hiking/route-detail?id=${id}`
    })
  }
})
