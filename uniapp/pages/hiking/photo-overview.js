Page({
  data: {
    title: '路线照片',
    images: []
  },

  onLoad(options = {}) {
    const cached = wx.getStorageSync('routePhotoGallery') || {}
    const title = decodeURIComponent(options.title || cached.title || '路线照片')
    const images = Array.isArray(cached.images) ? cached.images.filter(Boolean) : []
    this.setData({ title, images })
    wx.setNavigationBarTitle({ title })
  },

  previewImage(e) {
    const url = String(e.currentTarget.dataset.url || '')
    if (!url) return
    const urls = Array.isArray(this.data.images) ? this.data.images : []
    wx.previewImage({
      current: url,
      urls
    })
  }
})

