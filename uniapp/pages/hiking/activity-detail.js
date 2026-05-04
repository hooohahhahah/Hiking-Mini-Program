const { request } = require('../../utils/api')

function normalizeReviewStatus(value) {
  const text = String(value || '').trim()
  const lower = text.toLowerCase()
  if (!text) return '已通过'
  if (['已通过', 'approved', 'pass', 'passed'].includes(text) || ['approved', 'pass', 'passed'].includes(lower)) {
    return '已通过'
  }
  if (['待审核', 'pending', 'reviewing'].includes(text) || ['pending', 'reviewing'].includes(lower)) return '待审核'
  if (['已驳回', 'rejected', 'reject'].includes(text) || ['rejected', 'reject'].includes(lower)) return '已驳回'
  return text
}

function isPublicActivity(item) {
  const review = normalizeReviewStatus(item.reviewStatus)
  const source = String(item.source || '').trim().toLowerCase()
  if (source === 'user') return review === '已通过'
  return true
}

function normalizeActivity(item) {
  return {
    id: Number(item.id || 0),
    title: item.title || '活动详情',
    city: item.city || '未填写',
    date: item.date || '待定',
    seats: Number(item.seats || 0),
    fee: Number(item.fee || 0),
    status: item.status || '报名中',
    author: item.author || '官方发布',
    routeId: Number(item.routeId || 0) || null,
    description: item.description || '暂无活动说明'
  }
}

Page({
  data: {
    loading: true,
    bannerId: 0,
    activityId: 0,
    routeId: 0,
    activity: null,
    route: null,
    recommendations: []
  },

  async onLoad(options) {
    const bannerId = Number(options.bannerId || 0)
    const activityId = Number(options.activityId || 0)
    const routeId = Number(options.routeId || 0)
    this.setData({ bannerId, activityId, routeId })
    await this.loadDetail()
  },

  async loadDetail() {
    this.setData({ loading: true })
    try {
      const response = await request({ url: '/api/hiking/activities' })
      const all = Array.isArray(response?.activities) ? response.activities : []
      const list = all.filter(isPublicActivity).map(normalizeActivity)

      if (!list.length) {
        this.setData({ loading: false, activity: null, recommendations: [] })
        return
      }

      let current = null
      if (this.data.activityId) {
        current = list.find((i) => i.id === this.data.activityId) || null
      }
      if (!current && this.data.routeId) {
        current = list.find((i) => Number(i.routeId || 0) === this.data.routeId) || null
      }
      if (!current) current = list[0]

      const recommendations = list.filter((i) => i.id !== current.id).slice(0, 3)
      this.setData({
        activity: current,
        recommendations,
        routeId: this.data.routeId || Number(current.routeId || 0) || 0
      })

      if (current.routeId) {
        await this.loadRoute(current.routeId)
      }
    } catch (error) {
      console.error('[hiking/activity-detail] loadDetail failed', error)
      wx.showToast({ title: '活动加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  async loadRoute(routeId) {
    try {
      const response = await request({ url: `/api/hiking/routes/${routeId}` })
      if (response?.route) {
        this.setData({
          route: {
            id: Number(response.route.id || 0),
            name: response.route.name || `路线 ${routeId}`,
            city: response.route.city || '',
            region: response.route.region || '',
            distanceKm: response.route.distanceKm ?? 0,
            ascentM: response.route.ascentM ?? 0
          }
        })
      }
    } catch (error) {
      console.error('[hiking/activity-detail] loadRoute failed', { routeId, error })
    }
  },

  openRouteDetail() {
    const id = Number(this.data.route?.id || this.data.routeId || 0)
    if (!id) {
      wx.showToast({ title: '暂无关联路线', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/hiking/route-detail?id=${id}`
    })
  },

  joinActivity() {
    const title = this.data.activity?.title || '当前活动'
    wx.showToast({
      title: `已报名：${title}`,
      icon: 'success'
    })
  },

  openRecommendation(e) {
    const id = Number(e.currentTarget.dataset.id || 0)
    if (!id) return
    wx.redirectTo({
      url: `/pages/hiking/activity-detail?activityId=${id}`
    })
  }
})
