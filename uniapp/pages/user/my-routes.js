const { request } = require('../../utils/api')

function getCurrentUserName() {
  const userInfo = wx.getStorageSync('userInfo') || {}
  return String(userInfo.nickName || 'zeef').trim()
}

function getCurrentUserId() {
  const userInfo = wx.getStorageSync('userInfo') || {}
  return Number(userInfo.id || 0)
}

function normalizeStatus(value) {
  const text = String(value || '').trim()
  if (['已发布', '宸插彂甯?'].includes(text)) return '已发布'
  return '草稿'
}

function normalizeReviewStatus(value) {
  const text = String(value || '').trim()
  if (['待审核', '寰呭鏍?'].includes(text)) return '待审核'
  if (['已通过', '宸查€氳繃'].includes(text)) return '已通过'
  if (['已驳回'].includes(text)) return '已驳回'
  return '待审核'
}

function normalizeRoute(route) {
  return {
    id: route.id,
    name: route.name || '未命名路线',
    city: route.city || '',
    region: route.region || '',
    difficulty: route.difficulty || '中等',
    distanceKm: Number(route.distanceKm || 0),
    ascentM: Number(route.ascentM || 0),
    description: route.description || '',
    status: normalizeStatus(route.status),
    reviewStatus: normalizeReviewStatus(route.reviewStatus),
    createdAt: route.createdAt || ''
  }
}

Page({
  data: {
    loading: false,
    routes: []
  },

  onLoad() {
    wx.setNavigationBarTitle({ title: '我的路线投稿' })
  },

  onShow() {
    this.fetchMyRoutes()
  },

  async fetchMyRoutes() {
    const author = getCurrentUserName()
    const userId = getCurrentUserId()
    const query = userId > 0 ? `userId=${userId}` : `author=${encodeURIComponent(author)}`
    this.setData({ loading: true })
    try {
      const response = await request({
        url: `/api/hiking/routes?${query}&source=user`
      })
      const list = Array.isArray(response?.routes) ? response.routes : []
      this.setData({ routes: list.map(normalizeRoute) })
    } catch (error) {
      this.setData({ routes: [] })
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/user/publish' })
  },

  goDetail(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (!id) return
    wx.navigateTo({ url: `/pages/hiking/route-detail?id=${id}` })
  }
})
