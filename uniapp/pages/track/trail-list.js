const { getScopedStorage } = require('../../utils/userScope')

Page({
  data: {
    trails: [],
    totalDistance: '0.00'
  },

  onShow() {
    const trails = getScopedStorage('trails', [])
    const totalDistance = trails.reduce((sum, item) => sum + Number(item.distance || 0), 0).toFixed(2)
    this.setData({ trails, totalDistance })
  },

  openTrackCenter() {
    wx.navigateBack({
      delta: 1
    })
  }
})
