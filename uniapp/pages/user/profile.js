const { ensureUserProfile } = require('../../utils/userScope')

Page({
  data: {
    nickName: '',
    level: 'Lv.1',
    avatar: '/images/default-avatar.png'
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    this.setData({
      nickName: userInfo.nickName || '',
      level: userInfo.level || 'Lv.1',
      avatar: userInfo.avatar || '/images/default-avatar.png'
    })
  },

  onNameChange(e) {
    this.setData({ nickName: e.detail.value })
  },

  onLevelChange(e) {
    this.setData({ level: e.detail.value })
  },

  async saveProfile() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const next = {
      ...userInfo,
      nickName: this.data.nickName || '徒步用户',
      level: this.data.level || 'Lv.1',
      avatar: this.data.avatar
    }

    wx.setStorageSync('userInfo', next)
    await ensureUserProfile()
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 600)
  }
})

