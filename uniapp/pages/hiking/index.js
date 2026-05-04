const { request, getApiBaseUrl } = require('../../utils/api')

const FALLBACK_ROUTES = [
  {
    id: 1,
    name: '丽江干河坝-山脊线',
    location: '丽江 玉龙纳西族自治县',
    difficulty: '挑战',
    distance: '15.9KM',
    ascent: '1095m',
    author: '徒步项目组',
    downloads: 0,
    favorites: 0,
    score: 0,
    coverImage: '',
    coverColor: 'linear-gradient(135deg, #7fb3d5 0%, #4b6b88 48%, #d9e8f4 100%)',
    badge: '进阶',
    startPoint: null,
    nearbyDistanceKm: null
  }
]

const FALLBACK_BANNERS = [
  {
    id: 1,
    title: '春季轻徒步计划',
    subtitle: '短线、近郊、适合周末出发',
    mark: 'On Her Way',
    coverImage: '',
    coverColor: 'linear-gradient(135deg, #c7ead9 0%, #9bcfbf 100%)'
  },
  {
    id: 2,
    title: '高海拔安全季',
    subtitle: '先下载离线地图，再出发',
    mark: 'Hiking Tips',
    coverImage: '',
    coverColor: 'linear-gradient(135deg, #d3e4f7 0%, #9db9dc 100%)'
  }
]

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
  if (!text) return '草稿'
  if (text === '已发布') return '已发布'
  if (text === '草稿') return '草稿'
  if (['published', 'online', 'on'].includes(lower)) return '已发布'
  if (['draft', 'offline', 'off'].includes(lower)) return '草稿'
  if (text.includes('已') && text.includes('发')) return '已发布'
  return text
}

function normalizeBannerStatus(value) {
  const text = String(value || '').trim()
  const lower = text.toLowerCase()
  if (!text) return '停用'
  if (text === '启用') return '启用'
  if (text === '停用') return '停用'
  if (['enabled', 'enable', 'active', 'on'].includes(lower)) return '启用'
  if (['disabled', 'disable', 'inactive', 'off'].includes(lower)) return '停用'
  if (text.includes('启') && text.includes('用')) return '启用'
  return text
}

function toAbsoluteUrl(url) {
  const text = String(url || '').trim()
  if (!text) return ''
  if (/^https?:\/\//i.test(text)) return text
  if (!text.startsWith('/')) return text
  return `${getApiBaseUrl()}${text}`
}

function toFinite(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function pickStartPoint(trackPoints) {
  const list = Array.isArray(trackPoints) ? trackPoints : []
  for (let i = 0; i < list.length; i += 1) {
    const rawLat = toFinite(list[i]?.latitude ?? list[i]?.lat, NaN)
    const rawLng = toFinite(list[i]?.longitude ?? list[i]?.lng ?? list[i]?.lon, NaN)
    if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) continue
    let latitude = rawLat
    let longitude = rawLng
    if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
      latitude = rawLng
      longitude = rawLat
    }
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue
    return { latitude, longitude }
  }
  return null
}

function haversineDistanceKm(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(Number(b.latitude) - Number(a.latitude))
  const dLng = toRad(Number(b.longitude) - Number(a.longitude))
  const lat1 = toRad(Number(a.latitude))
  const lat2 = toRad(Number(b.latitude))
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

function normalizeRoute(route) {
  const city = route.city || ''
  const region = route.region || ''
  const location = `${city} ${region}`.trim() || '未知区域'
  const downloads = toFinite(route.downloads, 0)
  const favorites = toFinite(route.favorites, 0)
  const score = toFinite(route.score ?? route.rating, 0)
  const difficulty = normalizeDifficulty(route.difficulty)
  const galleryImages = Array.isArray(route.galleryImages)
    ? route.galleryImages.map((item) => toAbsoluteUrl(item)).filter(Boolean)
    : []
  const coverImage = toAbsoluteUrl(route.coverImage) || galleryImages[0] || ''

  return {
    id: route.id,
    name: route.name || '未命名路线',
    location,
    difficulty,
    distance: `${toFinite(route.distanceKm, 0)}KM`,
    ascent: `${toFinite(route.ascentM, 0)}m`,
    author: route.author || 'Admin',
    downloads,
    favorites,
    score: Number(score.toFixed(1)),
    coverImage,
    coverColor: route.coverColor || 'linear-gradient(135deg, #8ba0b5 0%, #4d6378 50%, #d9e3ec 100%)',
    badge: difficulty === '挑战' ? '进阶' : difficulty === '困难' ? '困难' : difficulty === '中等' ? '中等' : '新手',
    startPoint: pickStartPoint(route.trackPoints),
    nearbyDistanceKm: null
  }
}

function normalizeBanner(item) {
  return {
    id: item.id,
    title: item.title || '徒步旅行',
    subtitle: item.subtitle || '探索自然，安全出发',
    mark: item.mark || 'On Her Way',
    coverImage: toAbsoluteUrl(item.coverImage),
    coverColor: item.coverColor || 'linear-gradient(135deg, #c7ead9 0%, #9bcfbf 100%)',
    status: normalizeBannerStatus(item.status),
    sort: toFinite(item.sort, 1),
    activityId: toFinite(item.activityId, 0) || null,
    routeId: toFinite(item.routeId, 0) || null
  }
}

Page({
  data: {
    query: '',
    tabs: ['推荐', '热门', '附近'],
    activeTab: '推荐',
    allRoutes: [],
    routes: [],
    banners: FALLBACK_BANNERS,
    currentBanner: 0,
    userLocation: null,
    nearbyLimitKm: 500
  },

  onLoad() {
    this.loadBanners()
    this.loadRoutes()
    this.tryLoadUserLocation()
  },

  onSearchInput(e) {
    this.setData({ query: e.detail.value || '' })
    this.filterRoutes()
  },

  switchTab(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab })
    if (this.data.activeTab === '附近' && !this.data.userLocation) {
      this.tryLoadUserLocation()
    }
    this.filterRoutes()
  },

  onBannerChange(e) {
    this.setData({ currentBanner: e.detail.current })
  },

  onBannerTap(e) {
    const bannerId = Number(e.currentTarget.dataset.bannerId || 0)
    const activityId = Number(e.currentTarget.dataset.activityId || 0)
    const routeId = Number(e.currentTarget.dataset.routeId || 0)
    const query = [`bannerId=${bannerId || ''}`, `activityId=${activityId || ''}`, `routeId=${routeId || ''}`].join('&')
    wx.navigateTo({ url: `/pages/hiking/activity-detail?${query}` })
  },

  async loadBanners() {
    try {
      const response = await request({ url: '/api/hiking/banners' })
      const list = Array.isArray(response?.banners) ? response.banners : []
      const enabled = list
        .map((item) => normalizeBanner(item))
        .filter((item) => normalizeBannerStatus(item.status) === '启用')
        .sort((a, b) => a.sort - b.sort)
      this.setData({ banners: enabled.length ? enabled : FALLBACK_BANNERS })
    } catch (error) {
      console.error('[hiking/index] loadBanners failed', error)
      this.setData({ banners: FALLBACK_BANNERS })
    }
  },

  async loadRoutes() {
    try {
      const response = await request({ url: '/api/hiking/routes' })
      const list = Array.isArray(response?.routes) ? response.routes : []
      const normalized = list
        .filter((item) => normalizeStatus(item.status) === '已发布')
        .map((item) => normalizeRoute(item))
      this.setData({ allRoutes: normalized.length ? normalized : FALLBACK_ROUTES })
    } catch (error) {
      console.error('[hiking/index] loadRoutes failed', error)
      this.setData({ allRoutes: FALLBACK_ROUTES })
    } finally {
      this.filterRoutes()
    }
  },

  tryLoadUserLocation() {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      success: (res) => {
        this.setData(
          {
            userLocation: {
              latitude: Number(res.latitude),
              longitude: Number(res.longitude)
            }
          },
          () => this.filterRoutes()
        )
      },
      fail: () => {
        this.setData({ userLocation: null }, () => this.filterRoutes())
      }
    })
  },

  filterRoutes() {
    const query = String(this.data.query || '').trim().toLowerCase()
    const activeTab = this.data.activeTab
    const sourceRoutes = this.data.allRoutes.length ? this.data.allRoutes : FALLBACK_ROUTES
    const nearbyLimitKm = Number(this.data.nearbyLimitKm || 500)

    let routes = sourceRoutes.filter((route) => {
      const text = `${route.name} ${route.location} ${route.author}`.toLowerCase()
      return query ? text.includes(query) : true
    })

    if (activeTab === '推荐') {
      routes = routes
        .slice()
        .sort((a, b) => Number(b.score || 0) - Number(a.score || 0) || Number(b.downloads || 0) - Number(a.downloads || 0))
        .map((item) => ({ ...item, nearbyDistanceKm: null }))
    } else if (activeTab === '热门') {
      routes = routes
        .slice()
        .sort((a, b) => Number(b.downloads || 0) - Number(a.downloads || 0))
        .map((item) => ({ ...item, nearbyDistanceKm: null }))
    } else {
      const userLocation = this.data.userLocation
      routes = routes
        .map((item) => {
          const distanceKm = haversineDistanceKm(userLocation, item.startPoint)
          return {
            ...item,
            nearbyDistanceKm: Number.isFinite(distanceKm) ? Number(distanceKm.toFixed(1)) : null
          }
        })
        .filter((item) => Number.isFinite(item.nearbyDistanceKm) && item.nearbyDistanceKm <= nearbyLimitKm)
        .sort((a, b) => Number(a.nearbyDistanceKm || 0) - Number(b.nearbyDistanceKm || 0))
    }

    this.setData({ routes })
  },

  goToRouteDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/hiking/route-detail?id=${id}` })
  }
})

