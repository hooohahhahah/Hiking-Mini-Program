const { request, getApiBaseUrl } = require('../../utils/api')
const { getScopedStorage, setScopedStorage } = require('../../utils/userScope')

const FALLBACK_DETAIL = {
  id: 1,
  title: '丽江干河坝-山脊线',
  location: '丽江 玉龙纳西族自治县',
  author: '徒步项目组',
  publishDate: '2026-03-01',
  routeCode: 'R1',
  galleryCount: 24,
  coverImage: '',
  coverColor: 'linear-gradient(180deg,#4b6b88 0%,#7393b3 48%,#9eb4c7 100%)',
  coverStyle: 'background: linear-gradient(180deg,#4b6b88 0%,#7393b3 48%,#9eb4c7 100%);',
  distance: '15.9',
  ascent: '1095',
  maxAltitude: '3682',
  duration: '7.3',
  difficulty: '挑战',
  rating: '--',
  tags: ['风景好', '进阶挑战', '一日徒步'],
  overview: '高海拔进阶路线，前段持续爬升，后段视野开阔，适合有徒步经验的用户。',
  roadbook: ['建议清晨出发', '中段岔路较多，建议开启轨迹导航', '天气突变时应及时下撤'],
  transport: '建议自驾或拼车到起点，返程可在景区出口打车。',
  guideTip: '普通用户可沿轨迹前进，岔路处优先查看离线地图。',
  equipment: '建议20L背包、保暖层、防风层、头灯和急救包。',
  food: '建议2-3L饮水和高热量补给。',
  waypoints: [
    { distance: '0km', time: '0min', name: '路线起点', type: 'S' },
    { distance: '8km', time: '4h', name: '中途点', type: 'M' },
    { distance: '15.9km', time: '7h', name: '路线终点', type: 'G' }
  ],
  mapLabel: '24个标记',
  previewLatitude: 30.251,
  previewLongitude: 120.124,
  previewPolyline: [
    {
      points: [
        { latitude: 30.245, longitude: 120.112 },
        { latitude: 30.249, longitude: 120.118 },
        { latitude: 30.254, longitude: 120.125 },
        { latitude: 30.258, longitude: 120.132 }
      ],
      color: '#10b981',
      width: 6
    }
  ]
}

function normalizeDifficulty(value) {
  const text = String(value || '').trim()
  if (['新手', '轻松'].includes(text)) return '新手'
  if (['中等', '标准'].includes(text)) return '中等'
  if (text === '困难') return '困难'
  if (text === '挑战') return '挑战'
  return '中等'
}

function normalizeStatus(value) {
  const text = String(value || '').trim()
  const lower = text.toLowerCase()
  if (!text) return '\u8349\u7a3f'
  if (text === '\u5df2\u53d1\u5e03') return '\u5df2\u53d1\u5e03'
  if (text === '\u8349\u7a3f') return '\u8349\u7a3f'
  if (['published', 'online', 'on'].includes(lower)) return '\u5df2\u53d1\u5e03'
  if (['draft', 'offline', 'off'].includes(lower)) return '\u8349\u7a3f'
  if (text.includes('\u5df2') && text.includes('\u53d1')) return '\u5df2\u53d1\u5e03'
  return '\u8349\u7a3f'
}

function toAbsoluteUrl(url) {
  const text = String(url || '').trim()
  if (!text) return ''
  if (/^https?:\/\//i.test(text)) return text
  if (!text.startsWith('/')) return text
  return `${getApiBaseUrl()}${text}`
}

function buildCoverStyle(route) {
  const image = toAbsoluteUrl(route.coverImage)
  if (image) {
    return `background-image: linear-gradient(180deg, rgba(15,23,42,0.18), rgba(15,23,42,0.45)), url(${image}); background-size: cover; background-position: center;`
  }
  const color = route.coverColor || FALLBACK_DETAIL.coverColor
  return `background: ${color};`
}

function normalizeTrackPoints(route) {
  const points = Array.isArray(route.trackPoints)
    ? route.trackPoints
        .map((p) => {
          const rawLat = Number(p?.latitude ?? p?.lat ?? p?.Latitude)
          const rawLng = Number(p?.longitude ?? p?.lng ?? p?.lon ?? p?.Longitude)
          const rawAlt = Number(p?.altitude ?? p?.alt ?? p?.Altitude)
          if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) return null
          let latitude = rawLat
          let longitude = rawLng
          if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
            latitude = rawLng
            longitude = rawLat
          }
          if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
          return {
            latitude,
            longitude,
            altitude: Number.isFinite(rawAlt) ? rawAlt : undefined
          }
        })
        .filter(Boolean)
    : []
  if (points.length >= 2) return points
  return FALLBACK_DETAIL.previewPolyline[0].points
}

function downsamplePoints(points, maxPoints = 6000) {
  const list = Array.isArray(points) ? points : []
  if (list.length <= maxPoints) return list
  const step = Math.ceil(list.length / maxPoints)
  const sampled = []
  for (let i = 0; i < list.length; i += step) sampled.push(list[i])
  const tail = list[list.length - 1]
  const last = sampled[sampled.length - 1]
  if (!last || last.latitude !== tail.latitude || last.longitude !== tail.longitude) {
    sampled.push(tail)
  }
  return sampled
}

function buildPreviewMarkers(points, idBase) {
  const safePoints = Array.isArray(points) ? points : []
  if (safePoints.length < 2) return []

  const markers = []
  const maxMidMarkers = 14
  const step = Math.max(1, Math.floor((safePoints.length - 2) / maxMidMarkers))

  const start = safePoints[0]
  const end = safePoints[safePoints.length - 1]
  markers.push({
    id: idBase * 10000 + 1,
    latitude: start.latitude,
    longitude: start.longitude,
    width: 16,
    height: 16,
    callout: {
      content: '起',
      color: '#14532d',
      fontSize: 11,
      borderRadius: 10,
      padding: 4,
      bgColor: '#dcfce7',
      display: 'BYCLICK'
    }
  })

  for (let i = 1; i < safePoints.length - 1; i += step) {
    const p = safePoints[i]
    markers.push({
      id: idBase * 10000 + i + 10,
      latitude: p.latitude,
      longitude: p.longitude,
      width: 10,
      height: 10,
      alpha: 0.9
    })
    if (markers.length >= maxMidMarkers + 1) break
  }

  markers.push({
    id: idBase * 10000 + 9999,
    latitude: end.latitude,
    longitude: end.longitude,
    width: 16,
    height: 16,
    callout: {
      content: '终',
      color: '#7f1d1d',
      fontSize: 11,
      borderRadius: 10,
      padding: 4,
      bgColor: '#fee2e2',
      display: 'BYCLICK'
    }
  })

  return markers
}

function haversineDistance(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(Number(b.latitude) - Number(a.latitude))
  const dLng = toRad(Number(b.longitude) - Number(a.longitude))
  const lat1 = toRad(Number(a.latitude))
  const lat2 = toRad(Number(b.latitude))
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

function buildElevationProfile(trackPoints) {
  const points = Array.isArray(trackPoints) ? trackPoints : []
  const hasAltCount = points.filter((p) => Number.isFinite(Number(p.altitude))).length
  if (hasAltCount < 2) {
    return { hasAltitude: false, minAltitude: 0, maxAltitude: 0, gainAltitude: 0, series: [] }
  }

  const series = []
  let distance = 0
  let gain = 0
  let prevAlt = Number(points[0].altitude)
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]
    if (i > 0) distance += haversineDistance(points[i - 1], p)
    const alt = Number(p.altitude)
    if (!Number.isFinite(alt)) continue
    if (Number.isFinite(prevAlt) && alt > prevAlt) gain += alt - prevAlt
    prevAlt = alt
    series.push({ distanceM: distance, altitude: alt })
  }

  if (series.length < 2) {
    return { hasAltitude: false, minAltitude: 0, maxAltitude: 0, gainAltitude: 0, series: [] }
  }

  const minAltitude = Math.min(...series.map((i) => i.altitude))
  const maxAltitude = Math.max(...series.map((i) => i.altitude))
  const maxPoints = 120
  const sampled =
    series.length > maxPoints
      ? series.filter((_, idx) => idx % Math.ceil(series.length / maxPoints) === 0 || idx === series.length - 1)
      : series

  return {
    hasAltitude: true,
    minAltitude: Number(minAltitude.toFixed(0)),
    maxAltitude: Number(maxAltitude.toFixed(0)),
    gainAltitude: Number(gain.toFixed(0)),
    series: sampled
  }
}

function normalizeDetail(route) {
  const distanceKm = route.distanceKm ?? 0
  const ascentM = route.ascentM ?? 0
  const maxAltitudeM = route.maxAltitudeM ?? 0
  const durationHours = route.durationHours ?? 0
  const city = route.city || ''
  const region = route.region || ''
  const location = `${city} ${region}`.trim() || '未知区域'
  const tags = Array.isArray(route.tags) && route.tags.length ? route.tags : ['徒步路线']
  const waypointsCount = Number(route.waypoints || 0)
  const score = Number(route.score ?? route.rating)
  const rating = Number.isFinite(score) && score > 0 ? score.toFixed(1) : '--'
  const routeName = route.name || '未命名路线'
  const description = route.description || '暂无路线介绍'
  const difficulty = normalizeDifficulty(route.difficulty)
  const rawTrackPoints = normalizeTrackPoints(route)
  const trackPoints = downsamplePoints(rawTrackPoints, 6000)
  const rawWaypointItems = Array.isArray(route.waypointItems) ? route.waypointItems : []
  const waypointItems = rawWaypointItems
    .map((item, index) => {
      const latitude = Number(item?.latitude)
      const longitude = Number(item?.longitude)
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
      return {
        id: Number(item?.id || index + 1),
        name: String(item?.name || `标注点 ${index + 1}`),
        latitude,
        longitude,
        altitude: Number.isFinite(Number(item?.altitude)) ? Number(item.altitude) : null,
        photoUrl: toAbsoluteUrl(item?.photoUrl),
        description: String(item?.description || ''),
        nearestTrackIndex: Number(item?.nearestTrackIndex || 0),
        distanceFromStartKm: Number(item?.distanceFromStartKm || 0),
        distanceToEndKm: Number(item?.distanceToEndKm || 0),
        progressPercent: Number(item?.progressPercent || 0),
        remainingPercent: Number(item?.remainingPercent || 0)
      }
    })
    .filter(Boolean)
  const center = trackPoints[Math.floor(trackPoints.length / 2)]
  const previewMarkers = buildPreviewMarkers(trackPoints, Number(route.id || 1))
  const galleryImages = (Array.isArray(route.galleryImages) ? route.galleryImages : [])
    .map((item) => toAbsoluteUrl(item))
    .filter(Boolean)
  const coverImage = toAbsoluteUrl(route.coverImage)
  if (coverImage && !galleryImages.includes(coverImage)) {
    galleryImages.unshift(coverImage)
  }

  return {
    id: route.id,
    title: routeName,
    location,
    author: route.author || 'Admin',
    publishDate: route.publishDate || new Date().toISOString().slice(0, 10),
    routeCode: route.routeCode || `R${route.id}`,
    galleryCount: galleryImages.length || waypointsCount || 12,
    coverImage,
    galleryImages: galleryImages.length ? galleryImages : (coverImage ? [coverImage] : []),
    coverColor: route.coverColor || FALLBACK_DETAIL.coverColor,
    coverStyle: buildCoverStyle(route),
    distance: String(distanceKm),
    ascent: String(ascentM),
    maxAltitude: String(maxAltitudeM),
    duration: String(durationHours),
    difficulty,
    rating: String(rating),
    tags,
    overview: description,
    roadbook: ['建议提前下载离线地图', '起步阶段保持稳定配速', '天气变化时优先保障安全'],
    transport: '建议提前规划起终点交通接驳。',
    guideTip: '优先按轨迹导航，复杂路段注意检查定位。',
    equipment: '建议准备徒步鞋、冲锋层、保暖层、头灯和急救包。',
    food: '请根据里程准备饮水与高热量补给。',
    waypoints: [
      { distance: '0km', time: '0min', name: '路线起点', type: 'S' },
      { distance: `${Math.max(1, Number((distanceKm / 2).toFixed(1)))}km`, time: '--', name: '中途点', type: 'M' },
      { distance: `${distanceKm}km`, time: '--', name: '路线终点', type: 'G' }
    ],
    mapLabel: `${waypointsCount || 12}个标记`,
    waypointItems,
    trackPoints,
    elevationProfile: buildElevationProfile(trackPoints),
    trackFormat: route.trackFormat || 'text',
    trackVersion: Number(route.trackVersion || 0),
    trackImportedAt: route.trackImportedAt || '',
    previewLatitude: center.latitude,
    previewLongitude: center.longitude,
    previewPolyline: [
      {
        points: trackPoints,
        color: '#10b981',
        width: 6,
        arrowLine: true
      }
    ],
    previewMarkers
  }
}

Page({
  data: {
    route: null,
    routeRequestId: 0,
    isFavorite: false,
    isDownloaded: false,
    elevationCanvasWidth: 320,
    elevationCanvasHeight: 180
  },

  async onLoad(options) {
    const id = Number(options.id || 1)
    this.setData({ routeRequestId: id })
    const route = await this.loadRoute(id)
    const favorites = getScopedStorage('favorites', [])
    const routeOfflinePackages = getScopedStorage('routeOfflinePackages', {})
    const localPackage = routeOfflinePackages[String(route.id)]

    this.setData(
      {
        route,
        isFavorite: favorites.some((item) => item.id === route.id),
        isDownloaded: !!localPackage
      },
      () => {
        this.initElevationCanvas()
        this.drawElevationProfile()
      }
    )

    wx.setNavigationBarTitle({
      title: '路线详情'
    })
  },

  async loadRoute(id) {
    try {
      const response = await request({
        url: `/api/hiking/routes/${id}`
      })
      if (response?.route) {
        if (normalizeStatus(response.route.status) !== '\u5df2\u53d1\u5e03') {
          wx.showToast({
            title: '该路线暂未发布',
            icon: 'none'
          })
          return { ...FALLBACK_DETAIL, id }
        }
        return normalizeDetail(response.route)
      }
      return { ...FALLBACK_DETAIL, id }
    } catch (error) {
      console.error('[hiking/route-detail] loadRoute failed', { id, error })
      return { ...FALLBACK_DETAIL, id }
    }
  },

  toggleFavorite() {
    const favorites = getScopedStorage('favorites', [])
    const exists = favorites.some((item) => item.id === this.data.route.id)
    const nextFavorites = exists
      ? favorites.filter((item) => item.id !== this.data.route.id)
      : [this.data.route, ...favorites]

    setScopedStorage('favorites', nextFavorites)
    this.setData({ isFavorite: !exists })
    wx.showToast({
      title: exists ? '已取消收藏' : '已加入收藏',
      icon: 'success'
    })
  },

  downloadRoute() {
    const route = this.data.route || {}
    const routeId = String(route.id || '')
    if (!routeId) return

    const routeOfflinePackages = getScopedStorage('routeOfflinePackages', {})
    const existing = routeOfflinePackages[routeId]
    const incomingVersion = Number(route.trackVersion || 0)
    const existingVersion = Number(existing?.trackVersion || 0)
    const shouldOverwrite = !!existing && incomingVersion > existingVersion

    routeOfflinePackages[routeId] = {
      routeId: Number(route.id),
      routeName: route.title,
      region: route.location,
      difficulty: route.difficulty,
      distance: route.distance,
      ascent: Number(route.ascent || 0),
      trackFormat: route.trackFormat || 'text',
      trackVersion: incomingVersion,
      trackImportedAt: route.trackImportedAt || '',
      downloadedAt: new Date().toLocaleString(),
      points: Array.isArray(route.trackPoints) ? route.trackPoints : [],
      waypointItems: Array.isArray(route.waypointItems) ? route.waypointItems : []
    }
    setScopedStorage('routeOfflinePackages', routeOfflinePackages)

    const downloads = getScopedStorage('downloadedRoutes', [])
    const deduped = downloads.filter((item) => Number(item.id) !== Number(route.id))
    deduped.unshift({
      id: route.id,
      title: route.title,
      trackVersion: incomingVersion,
      downloadedAt: routeOfflinePackages[routeId].downloadedAt
    })
    setScopedStorage('downloadedRoutes', deduped)

    this.setData({ isDownloaded: true })
    wx.showToast({ title: shouldOverwrite ? '离线包已覆盖更新' : '离线包已下载', icon: 'success' })
  },

  startNavigation() {
    const route = this.data.route || {}
    const routeId = Number(route.id || this.data.routeRequestId || 0)
    if (!routeId) {
      wx.showToast({ title: '路线ID异常，请返回重试', icon: 'none' })
      return
    }
    wx.setStorageSync('trackRouteIntent', {
      routeId,
      routeName: route.title || '',
      region: route.location || '',
      distance: route.distance || 0,
      ascent: route.ascent || 0,
      duration: route.duration || 0,
      maxAltitude: route.maxAltitude || 0,
      trackVersion: route.trackVersion || 0,
      trackFormat: route.trackFormat || 'text',
      trackPoints: Array.isArray(route.trackPoints) ? route.trackPoints : [],
      waypointItems: Array.isArray(route.waypointItems) ? route.waypointItems : [],
      autoNavigate: 1
    })
    wx.switchTab({
      url: '/pages/track/index'
    })
  },

  openPhotoOverview() {
    const route = this.data.route || {}
    const images = Array.isArray(route.galleryImages) ? route.galleryImages : []
    if (!images.length) {
      wx.showToast({
        title: '当前路线暂无照片',
        icon: 'none'
      })
      return
    }
    wx.setStorageSync('routePhotoGallery', {
      title: route.title || '路线照片',
      images
    })
    wx.navigateTo({
      url: `/pages/hiking/photo-overview?title=${encodeURIComponent(route.title || '路线照片')}`
    })
  },

  navigateToStart() {
    wx.showToast({
      title: '已打开起点导航入口',
      icon: 'none'
    })
  },

  initElevationCanvas() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const width = Math.max(260, Number(info.windowWidth || 375) - 56)
    this.setData({ elevationCanvasWidth: width })
  },

  drawElevationProfile() {
    const profile = this.data.route?.elevationProfile
    if (!profile?.hasAltitude || !Array.isArray(profile.series) || profile.series.length < 2) return

    const width = Number(this.data.elevationCanvasWidth || 320)
    const height = Number(this.data.elevationCanvasHeight || 180)
    const paddingLeft = 28
    const paddingRight = 12
    const paddingTop = 14
    const paddingBottom = 24
    const chartWidth = width - paddingLeft - paddingRight
    const chartHeight = height - paddingTop - paddingBottom
    const points = profile.series
    const maxDistance = Math.max(...points.map((p) => Number(p.distanceM || 0)), 1)
    const minAlt = Number(profile.minAltitude || 0)
    const maxAlt = Number(profile.maxAltitude || 1)
    const altRange = Math.max(maxAlt - minAlt, 1)

    const ctx = wx.createCanvasContext('elevationCanvas', this)
    ctx.clearRect(0, 0, width, height)

    ctx.setStrokeStyle('#d0d5dd')
    ctx.setLineWidth(1)
    ctx.beginPath()
    ctx.moveTo(paddingLeft, paddingTop)
    ctx.lineTo(paddingLeft, height - paddingBottom)
    ctx.lineTo(width - paddingRight, height - paddingBottom)
    ctx.stroke()

    ctx.setFillStyle('#98a2b3')
    ctx.setFontSize(10)
    ctx.fillText(`${maxAlt}m`, 2, paddingTop + 6)
    ctx.fillText(`${minAlt}m`, 2, height - paddingBottom + 4)

    const pathPoints = points.map((point) => {
      const x = paddingLeft + (Number(point.distanceM || 0) / maxDistance) * chartWidth
      const y = paddingTop + ((maxAlt - Number(point.altitude || 0)) / altRange) * chartHeight
      return { x, y }
    })

    ctx.beginPath()
    pathPoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    })
    ctx.setStrokeStyle('#0f7a5c')
    ctx.setLineWidth(2)
    ctx.stroke()

    ctx.draw()
  }
})
