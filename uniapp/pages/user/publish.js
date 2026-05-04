const { request, getApiBaseUrl } = require('../../utils/api')
const { getScopedStorage } = require('../../utils/userScope')

function defaultRouteForm(author, userId = 0) {
  return {
    name: '',
    city: '',
    region: '',
    difficulty: '中等',
    distanceKm: '',
    ascentM: '',
    durationHours: '',
    maxAltitudeM: '',
    tags: '',
    description: '',
    imageList: [],
    trackFormat: '',
    trackContent: '',
    trackFileName: '',
    coverColor: 'linear-gradient(135deg,#8ba0b5 0%,#4d6378 50%,#d9e3ec 100%)',
    author,
    userId
  }
}

function defaultActivityForm(author, userId = 0) {
  return {
    title: '',
    routeId: '',
    city: '',
    date: '',
    seats: '20',
    fee: '0',
    author,
    userId
  }
}

function normalizeTrailPoint(point) {
  return {
    latitude: Number(point?.latitude),
    longitude: Number(point?.longitude),
    altitude: Number(point?.altitude)
  }
}

function detectTrackFormatByName(name) {
  const lower = String(name || '').toLowerCase()
  if (lower.endsWith('.gpx')) return 'gpx'
  if (lower.endsWith('.kml')) return 'kml'
  if (lower.endsWith('.geojson') || lower.endsWith('.json')) return 'geojson'
  return 'text'
}

Page({
  data: {
    activeTab: 'route',
    tabs: [
      { key: 'route', label: '发布路线' },
      { key: 'activity', label: '发布活动' }
    ],
    routeSourceMode: 'manual',
    routeForm: defaultRouteForm('zeef'),
    activityForm: defaultActivityForm('zeef'),
    localTrails: [],
    selectedTrailId: 0,
    selectedTrailSummary: null,
    myRoutes: [],
    myActivities: []
  },

  onLoad() {
    wx.setNavigationBarTitle({ title: '发布分享中心' })
    this.initAuthor()
    this.loadLocalTrails()
    this.loadMySubmissions()
  },

  onShow() {
    this.initAuthor()
    this.loadLocalTrails()
    this.loadMySubmissions()
  },

  initAuthor() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const author = userInfo.nickName || 'zeef'
    const userId = Number(userInfo.id || 0)
    this.setData({
      routeForm: { ...this.data.routeForm, author, userId },
      activityForm: { ...this.data.activityForm, author, userId }
    })
  },

  loadLocalTrails() {
    const trails = getScopedStorage('trails', [])
    this.setData({
      localTrails: trails
    })
    if (!trails.length) {
      this.setData({
        selectedTrailId: 0,
        selectedTrailSummary: null
      })
      return
    }
    if (!this.data.selectedTrailId) {
      this.selectTrailById(Number(trails[0].id))
    }
  },

  switchTab(e) {
    this.setData({
      activeTab: e.currentTarget.dataset.tab
    })
  },

  switchRouteSource(e) {
    const mode = String(e.currentTarget.dataset.mode || 'manual')
    this.setData({ routeSourceMode: mode })
  },

  onRouteInput(e) {
    const key = e.currentTarget.dataset.key
    this.setData({
      [`routeForm.${key}`]: e.detail.value
    })
  },

  chooseRouteImages() {
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const files = Array.isArray(res.tempFiles) ? res.tempFiles : []
        if (!files.length) return
        wx.showLoading({ title: '上传中...' })
        const uploaded = []
        for (const file of files) {
          const url = await this.uploadRouteImage(file.tempFilePath)
          if (url) uploaded.push(url)
        }
        wx.hideLoading()
        const current = Array.isArray(this.data.routeForm.imageList) ? this.data.routeForm.imageList : []
        const merged = [...current, ...uploaded].slice(0, 9)
        this.setData({
          'routeForm.imageList': merged
        })
        if (uploaded.length) wx.showToast({ title: `已上传${uploaded.length}张`, icon: 'none' })
      },
      fail: () => wx.showToast({ title: '选择图片失败', icon: 'none' })
    })
  },

  uploadRouteImage(filePath) {
    const baseUrl = getApiBaseUrl()
    return new Promise((resolve) => {
      wx.uploadFile({
        url: `${baseUrl}/api/upload/image?bizType=user-route`,
        filePath,
        name: 'file',
        success: (res) => {
          try {
            const data = JSON.parse(res.data || '{}')
            resolve(String(data?.file?.url || ''))
          } catch (error) {
            resolve('')
          }
        },
        fail: () => resolve('')
      })
    })
  },

  removeRouteImage(e) {
    const index = Number(e.currentTarget.dataset.index || -1)
    const list = Array.isArray(this.data.routeForm.imageList) ? this.data.routeForm.imageList.slice() : []
    if (index < 0 || index >= list.length) return
    list.splice(index, 1)
    this.setData({
      'routeForm.imageList': list
    })
  },

  chooseRouteTrackFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['gpx', 'kml', 'geojson', 'json', 'txt'],
      success: (res) => {
        const file = Array.isArray(res.tempFiles) ? res.tempFiles[0] : null
        const filePath = file?.path || file?.tempFilePath || ''
        const fileName = String(file?.name || filePath.split('/').pop() || 'track')
        if (!filePath) {
          wx.showToast({ title: '文件读取失败', icon: 'none' })
          return
        }
        const fs = wx.getFileSystemManager()
        fs.readFile({
          filePath,
          encoding: 'utf8',
          success: (result) => {
            const content = String(result?.data || '')
            if (!content.trim()) {
              wx.showToast({ title: '轨迹文件为空', icon: 'none' })
              return
            }
            this.setData({
              'routeForm.trackFormat': detectTrackFormatByName(fileName),
              'routeForm.trackContent': content,
              'routeForm.trackFileName': fileName
            })
            wx.showToast({ title: '轨迹已载入', icon: 'success' })
          },
          fail: () => wx.showToast({ title: '读取轨迹失败', icon: 'none' })
        })
      },
      fail: () => wx.showToast({ title: '未选择轨迹文件', icon: 'none' })
    })
  },

  onActivityInput(e) {
    const key = e.currentTarget.dataset.key
    this.setData({
      [`activityForm.${key}`]: e.detail.value
    })
  },

  pickTrail(e) {
    const id = Number(e.currentTarget.dataset.id || 0)
    this.selectTrailById(id)
  },

  selectTrailById(id) {
    const selected = (this.data.localTrails || []).find((item) => Number(item.id) === Number(id))
    if (!selected) return
    this.setData({
      selectedTrailId: Number(selected.id),
      selectedTrailSummary: selected
    })

    const regionText = String(selected.routeName || selected.name || '').trim()
    if (!String(this.data.routeForm.name || '').trim()) {
      this.setData({
        'routeForm.name': String(selected.routeName || `${selected.name || '我的轨迹'} 路线`),
        'routeForm.region': regionText
      })
    }
  },

  buildRoutePayload() {
    const form = this.data.routeForm
    const mode = this.data.routeSourceMode
    const basePayload = {
      name: String(form.name || '').trim(),
      city: String(form.city || '').trim(),
      region: String(form.region || '').trim(),
      difficulty: form.difficulty || '中等',
      distanceKm: Number(form.distanceKm || 0),
      ascentM: Number(form.ascentM || 0),
      durationHours: Number(form.durationHours || 0),
      maxAltitudeM: Number(form.maxAltitudeM || 0),
      tags: String(form.tags || '')
        .split(/[，,]/)
        .map((x) => x.trim())
        .filter(Boolean),
      description: String(form.description || '').trim(),
      galleryImages: Array.isArray(form.imageList) ? form.imageList.filter(Boolean) : [],
      coverColor: form.coverColor,
      status: '草稿',
      source: 'user',
      reviewStatus: '待审核',
      author: form.author,
      userId: Number(form.userId || 0)
    }
    if (mode !== 'trail') {
      return basePayload
    }

    const trail = this.data.selectedTrailSummary
    if (!trail || !Array.isArray(trail.points) || trail.points.length < 2) {
      return null
    }

    const distanceKm = Number(basePayload.distanceKm || trail.distance || 0)
    const ascentM = Number(basePayload.ascentM || trail.ascent || 0)
    const durationHours =
      Number(basePayload.durationHours) > 0 ? Number(basePayload.durationHours) : Number(this.durationToHours(trail.duration))
    const trackPoints = trail.points
      .map(normalizeTrailPoint)
      .filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))

    return {
      ...basePayload,
      name: basePayload.name || String(trail.routeName || `${trail.name || '我的轨迹'} 路线`),
      distanceKm,
      ascentM,
      durationHours: Number(durationHours.toFixed(2)),
      maxAltitudeM: Number(basePayload.maxAltitudeM || 0),
      description: basePayload.description || `来自我的记录轨迹：${trail.name || '未命名轨迹'}`,
      coverImage: basePayload.galleryImages[0] || '',
      trackSource: 'user_trail',
      trackFormat: 'record',
      trackVersion: 1,
      waypoints: trackPoints.length,
      trackPoints
    }
  },

  durationToHours(durationText) {
    const text = String(durationText || '')
    const match = text.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/)
    if (!match) return 0
    const h = Number(match[1] || 0)
    const m = Number(match[2] || 0)
    const s = Number(match[3] || 0)
    return h + m / 60 + s / 3600
  },

  async submitRoute() {
    const payload = this.buildRoutePayload()
    const manualTrackImport =
      this.data.routeSourceMode !== 'trail' && String(this.data.routeForm.trackContent || '').trim()
        ? {
            format: this.data.routeForm.trackFormat || 'text',
            sourceName: 'user_publish',
            content: String(this.data.routeForm.trackContent || '')
          }
        : null
    if (!payload) {
      wx.showToast({ title: '请先选择有效轨迹', icon: 'none' })
      return
    }
    if (!String(payload.name || '').trim()) {
      wx.showToast({ title: '请填写路线名称', icon: 'none' })
      return
    }
    if (!payload.coverImage && Array.isArray(payload.galleryImages) && payload.galleryImages.length) {
      payload.coverImage = payload.galleryImages[0]
    }

    try {
      const createdRes = await request({
        url: '/api/hiking/routes',
        method: 'POST',
        data: payload
      })
      wx.showToast({ title: '路线提交成功', icon: 'success' })
      const createdRoute = createdRes?.route || null
      let trackImportFailed = false
      if (manualTrackImport && Number(createdRoute?.id || 0) > 0) {
        try {
          await request({
            url: `/api/hiking/routes/${createdRoute.id}/track-import`,
            method: 'POST',
            data: manualTrackImport
          })
        } catch (error) {
          trackImportFailed = true
        }
      }
      if (trackImportFailed) {
        wx.showToast({ title: '路线已提交，轨迹导入失败', icon: 'none' })
      }
      this.setData({
        routeForm: defaultRouteForm(payload.author, payload.userId)
      })
      this.loadMySubmissions()
    } catch (error) {
      wx.showToast({ title: '提交失败', icon: 'none' })
    }
  },

  async submitActivity() {
    const form = this.data.activityForm
    if (!String(form.title || '').trim()) {
      wx.showToast({ title: '请填写活动标题', icon: 'none' })
      return
    }
    try {
      await request({
        url: '/api/hiking/activities',
        method: 'POST',
        data: {
          title: String(form.title || '').trim(),
          routeId: Number(form.routeId || 0),
          city: String(form.city || '').trim(),
          date: String(form.date || '').trim(),
          seats: Number(form.seats || 0),
          booked: 0,
          fee: Number(form.fee || 0),
          status: '待发布',
          source: 'user',
          reviewStatus: '待审核',
          author: form.author,
          userId: Number(form.userId || 0)
        }
      })
      wx.showToast({ title: '活动提交成功', icon: 'success' })
      this.setData({
        activityForm: defaultActivityForm(form.author, Number(form.userId || 0))
      })
      this.loadMySubmissions()
    } catch (error) {
      wx.showToast({ title: '提交失败', icon: 'none' })
    }
  },

  async loadMySubmissions() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    const author = userInfo.nickName || 'zeef'
    const userId = Number(userInfo.id || 0)
    const query = userId > 0 ? `userId=${userId}` : `author=${encodeURIComponent(author)}`
    try {
      const [routeRes, activityRes] = await Promise.all([
        request({ url: `/api/hiking/routes?${query}&source=user` }),
        request({ url: `/api/hiking/activities?${query}&source=user` })
      ])
      const routeList = routeRes?.routes || []
      const activityList = activityRes?.activities || []
      this.setData({
        myRoutes: routeList,
        myActivities: activityList
      })
    } catch (error) {
      this.setData({
        myRoutes: [],
        myActivities: []
      })
    }
  }
})
