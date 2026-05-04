const { request } = require('../../utils/api')
const { getCurrentUser, getCurrentUserName, getScopedStorage, setScopedStorage, hydrateUserScopeFromCloud } = require('../../utils/userScope')
const MAX_RENDER_POLYLINE_POINTS = 5000
const CURRENT_LOCATION_MARKER_ID = 999999
const TRACK_SELECTED_LOCATION_KEY = 'trackSelectedLocation'

// 轨迹页默认演示轨迹（当用户无导入轨迹时兜底）
const TRACK_LIBRARY = [
  {
    id: 1,
    name: '丽江干河坝-山脊线',
    region: '丽江 玉龙',
    difficulty: '挑战',
    distance: '15.9',
    ascent: 1095,
    offlineDownloaded: true,
    points: [
      { latitude: 27.186, longitude: 100.231 },
      { latitude: 27.189, longitude: 100.236 },
      { latitude: 27.194, longitude: 100.243 },
      { latitude: 27.201, longitude: 100.25 }
    ]
  },
  {
    id: 2,
    name: '西湖石山环线',
    region: '杭州 西湖',
    difficulty: '新手',
    distance: '5.1',
    ascent: 132,
    offlineDownloaded: false,
    points: [
      { latitude: 30.249, longitude: 120.117 },
      { latitude: 30.252, longitude: 120.121 },
      { latitude: 30.255, longitude: 120.126 },
      { latitude: 30.251, longitude: 120.129 }
    ]
  }
]

// 统一难度映射，兼容管理端/用户端不同文案
function normalizeDifficulty(value) {
  const text = String(value || '').trim()
  if (['新手', '轻松'].includes(text)) return '新手'
  if (['中等', '标准'].includes(text)) return '中等'
  if (text === '困难') return '困难'
  if (text === '挑战') return '挑战'
  return '中等'
}

// 轨迹点安全过滤：仅保留合法经纬度，避免地图渲染报错
function normalizeTrackPoints(points) {
  const list = Array.isArray(points) ? points : []
  return list
    .map((point) => {
      const rawLat = Number(point?.latitude ?? point?.lat ?? point?.Latitude)
      const rawLng = Number(point?.longitude ?? point?.lng ?? point?.lon ?? point?.Longitude)
      if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) return null
      let latitude = rawLat
      let longitude = rawLng
      if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
        latitude = rawLng
        longitude = rawLat
      }
      return { latitude, longitude }
    })
    .filter(
      (point) =>
        !!point &&
        Number.isFinite(point.latitude) &&
        Number.isFinite(point.longitude) &&
        Math.abs(point.latitude) <= 90 &&
        Math.abs(point.longitude) <= 180
    )
}

// 单点坐标安全校验（复用轨迹点规则，避免 marker 越界）
function normalizeSinglePoint(point) {
  return normalizeTrackPoints([point])[0] || null
}

// 主轨迹折线：支持点位抽样，避免大轨迹导致小程序渲染异常
function buildSafePolyline(points) {
  const safePoints = normalizeTrackPoints(points)
  if (safePoints.length < 2) return []
  const renderPoints = downsamplePoints(safePoints, MAX_RENDER_POLYLINE_POINTS)
  return [
    {
      points: renderPoints,
      color: '#0f7a5c',
      width: 6,
      dottedLine: false
    }
  ]
}

// Polyline 兜底清洗：避免 points 非法导致 MultiPolyline 报错
function sanitizePolylines(lines) {
  const list = Array.isArray(lines) ? lines : []
  return list
    .map((line) => {
      const points = normalizeTrackPoints(line?.points)
      if (points.length < 2) return null
      return {
        points,
        color: line?.color || '#0f7a5c',
        width: Number(line?.width || 4),
        dottedLine: !!line?.dottedLine
      }
    })
    .filter(Boolean)
}

// 导航引导虚线：当前位置 -> 轨迹起点
function buildGuidePolyline(fromPoint, toPoint) {
  const from = normalizeTrackPoints([fromPoint])[0]
  const to = normalizeTrackPoints([toPoint])[0]
  if (!from || !to) return []
  return [
    {
      points: [from, to],
      color: '#2563eb',
      width: 4,
      dottedLine: true
    }
  ]
}

// 轨迹点抽样（性能保护）
function downsamplePoints(points, maxPoints = MAX_RENDER_POLYLINE_POINTS) {
  const safePoints = normalizeTrackPoints(points)
  if (safePoints.length <= maxPoints) return safePoints
  const step = Math.ceil(safePoints.length / maxPoints)
  const sampled = []
  for (let i = 0; i < safePoints.length; i += step) {
    sampled.push(safePoints[i])
  }
  const last = safePoints[safePoints.length - 1]
  const tail = sampled[sampled.length - 1]
  if (!tail || tail.latitude !== last.latitude || tail.longitude !== last.longitude) {
    sampled.push(last)
  }
  return sampled
}

// 起终点标记点
function buildTrackMarkers(points, idBase) {
  const safePoints = normalizeTrackPoints(points)
  if (!safePoints.length) return []
  if (safePoints.length === 1) {
    return [
      {
        id: idBase * 100 + 1,
        latitude: safePoints[0].latitude,
        longitude: safePoints[0].longitude,
        width: 18,
        height: 18,
        callout: {
          content: '起点',
          color: '#17352d',
          fontSize: 12,
          display: 'BYCLICK'
        }
      }
    ]
  }
  const start = safePoints[0]
  const end = safePoints[safePoints.length - 1]
  return [
    {
      id: idBase * 100 + 1,
      latitude: start.latitude,
      longitude: start.longitude,
      width: 18,
      height: 18,
      callout: {
        content: '起点',
        color: '#17352d',
        fontSize: 12,
        display: 'BYCLICK'
      }
    },
    {
      id: idBase * 100 + 2,
      latitude: end.latitude,
      longitude: end.longitude,
      width: 18,
      height: 18,
      callout: {
        content: '终点',
        color: '#17352d',
        fontSize: 12,
        display: 'BYCLICK'
      }
    }
  ]
}

function buildTrackWaypointMarkers(points, idBase) {
  const safePoints = normalizeTrackPoints(points)
  if (safePoints.length < 4) return []
  const markers = []
  const maxMidMarkers = Math.min(48, Math.max(12, Math.floor(safePoints.length / 8)))
  const step = Math.max(2, Math.floor((safePoints.length - 2) / maxMidMarkers))
  let markerIndex = 0
  for (let i = step; i < safePoints.length - 1; i += step) {
    markerIndex += 1
    const point = safePoints[i]
    markers.push({
      id: idBase * 1000 + 100 + markerIndex,
      latitude: point.latitude,
      longitude: point.longitude,
      width: 14,
      height: 14,
      callout: {
        content: `点${markerIndex}`,
        color: '#334155',
        fontSize: 10,
        display: 'BYCLICK'
      }
    })
    if (markerIndex >= maxMidMarkers) break
  }
  return markers
}

function normalizeWaypointItems(items) {
  const list = Array.isArray(items) ? items : []
  return list
    .map((item, index) => {
      const point = normalizeSinglePoint({
        latitude: item?.latitude ?? item?.lat ?? item?.Latitude,
        longitude: item?.longitude ?? item?.lng ?? item?.lon ?? item?.Longitude
      })
      if (!point) return null
      const rawName = String(item?.name || item?.title || '').trim()
      return {
        id: Number(item?.id || index + 1),
        name: String(item?.name || `标注点 ${index + 1}`),
        name: sanitizeWaypointName(rawName, `标注点${index + 1}`),
        latitude: point.latitude,
        longitude: point.longitude,
        altitude: Number.isFinite(Number(item?.altitude)) ? Number(item.altitude) : null,
        photoUrl: String(item?.photoUrl || ''),
        description: String(item?.description || ''),
        nearestTrackIndex: Number(item?.nearestTrackIndex || 0),
        distanceFromStartKm: Number(item?.distanceFromStartKm || 0),
        distanceToEndKm: Number(item?.distanceToEndKm || 0),
        progressPercent: Number(item?.progressPercent || 0),
        remainingPercent: Number(item?.remainingPercent || 0)
      }
    })
    .filter(Boolean)
}

function buildTrackWaypointMarkersFromItems(waypointItems, idBase) {
  const items = normalizeWaypointItems(waypointItems)
  return items.map((item, index) => ({
    id: idBase * 1000 + 500 + index,
    latitude: item.latitude,
    longitude: item.longitude,
    width: 16,
    height: 16,
    callout: {
      content: sanitizeWaypointName(item.name, `标注点 ${index + 1}`),
      color: '#14532d',
      fontSize: 10,
      display: 'BYCLICK'
    }
  }))
}

function sanitizeWaypointName(value, fallback = '标注点') {
  let text = String(value || '').trim()
  text = text.replace(/^<!\[CDATA\[/i, '').replace(/\]\]>$/i, '').trim()
  text = text.replace(/^[<>\[\]\s"'`]+/, '').replace(/[<>\[\]\s"'`]+$/, '').trim()
  return text || fallback
}

function buildCurrentLocationMarker(latitude, longitude, rotate = 0) {
  const point = normalizeSinglePoint({ latitude, longitude })
  if (!point) return null
  return {
    id: CURRENT_LOCATION_MARKER_ID,
    latitude: point.latitude,
    longitude: point.longitude,
    iconPath: '/images/location-arrow-blue.png',
    width: 26,
    height: 26,
    rotate: Math.round(Number(rotate) || 0),
    anchor: { x: 0.5, y: 0.5 },
    callout: {
      content: '▲',
      color: '#7dd3fc',
      fontSize: 11,
      display: 'BYCLICK'
    }
  }
}

function calculateBearing(lat1, lon1, lat2, lon2) {
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const lambda1 = (lon1 * Math.PI) / 180
  const lambda2 = (lon2 * Math.PI) / 180
  const y = Math.sin(lambda2 - lambda1) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(lambda2 - lambda1)
  const theta = Math.atan2(y, x)
  return (theta * 180) / Math.PI
}

function saveSelectedLocationForSOS(latitude, longitude, source = 'track') {
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return
  setScopedStorage(TRACK_SELECTED_LOCATION_KEY, {
    latitude: Number(latitude),
    longitude: Number(longitude),
    source,
    updatedAt: Date.now()
  })
}

function clearSelectedLocationForSOS() {
  setScopedStorage(TRACK_SELECTED_LOCATION_KEY, null)
}

Page({
  data: {
    latitude: 39.9042,
    longitude: 116.4074,
    markers: [],
    polyline: [],
    trailData: {
      distance: 0,
      altitude: 0,
      speed: 0,
      duration: '00:00:00'
    },
    trailPoints: [],
    isRecording: false,
    isNavigating: false,
    guideToStartActive: false,
    mapLayerStyle: 1,
    hasLocationPermission: false,
    mapContext: null,
    signalText: '信号良好',
    coordinateText: 'GCJ-02',
    trackMarkers: [],
    waypointMarkerMeta: {},
    waypointMarkerIds: [],
    activeWaypointMarkerId: 0,
    selectedWaypointCard: null,
    showWaypointMarkers: true,
    currentHeading: 0,
    lastPosition: null,
    importedTracks: [],
    selectedTrackId: null,
    selectedTrackName: '未选择路线',
    selectedTrackSummary: null,
    offlinePackageCount: 0,
    emergencyContactCount: 0,
    latestSOS: '未触发',
    recordingStartTime: 0,
    latestTrailSummary: null,
    showTrackImportModal: false,
    downloadedTrackOptions: [],
    pendingImportTrackId: null,
    pendingNavigation: null,
    debugMode: true,
    debugPickLocation: false,
    autoMoveEnabled: false,
    autoMoveIndex: 0
  },

  // 页面初始化：先回拉云端私有状态，再初始化地图/定位/轨迹
  async onLoad(options) {
    await hydrateUserScopeFromCloud()
    this.durationTimer = null
    this.autoMoveTimer = null
    this.setData({
      mapContext: wx.createMapContext('map')
    })
    this.ensureDefaultTracks()
    this.applyRouteIntent(options)
    this.consumeRouteIntentFromStorage()
    this.refreshTrackAssets()
    this.refreshSafetyData()
    this.refreshTrailSummary()
    const granted = await this.ensureLocationPermission()
    this.setData({ hasLocationPermission: granted })
    if (granted) this.initLocation()
    if (granted) this.watchPosition()
  },

  // 每次回到页面都同步一次，保证跨端数据一致
  async onShow() {
    await hydrateUserScopeFromCloud()
    this.consumeRouteIntentFromStorage()
    this.refreshTrackAssets()
    this.refreshSafetyData()
    this.refreshTrailSummary()
    if (!this.data.hasLocationPermission) {
      const granted = await this.ensureLocationPermission()
      this.setData({ hasLocationPermission: granted })
      if (granted) {
        this.initLocation()
        this.watchPosition()
      }
    }
  },

  ensureDefaultTracks() {
    const stored = getScopedStorage('importedTracks', [])
    if (stored.length === 0) {
      setScopedStorage('importedTracks', [TRACK_LIBRARY[0]])
    }
  },

  applyRouteIntent(options = {}) {
    const routeId = Number(options.routeId || 0)
    const routeName = decodeURIComponent(options.routeName || '')
    const distance = Number(options.distance || 0)
    const ascent = Number(options.ascent || 0)
    const autoNavigate = String(options.autoNavigate || '') === '1'
    const trackVersion = Number(options.trackVersion || 0)
    const inputPoints = Array.isArray(options.trackPoints) ? options.trackPoints : []
    const inputWaypointItems = normalizeWaypointItems(options.waypointItems || [])
    const normalizedPoints = normalizeTrackPoints(inputPoints)

    if (!routeId) return

    const importedTracks = getScopedStorage('importedTracks', [])
    const existingIndex = importedTracks.findIndex((item) => Number(item.id) === routeId)
    const nextTrack = {
      id: routeId,
      name: routeName || `路线 ${routeId}`,
      region: '路线库导入',
      difficulty: '中等',
      distance: String(distance || 0),
      ascent: ascent || 0,
      offlineDownloaded: true,
      trackVersion,
      waypointItems: inputWaypointItems,
      downloadedAt: new Date().toLocaleString(),
      points:
        normalizedPoints.length > 0
          ? normalizedPoints
          : [
              {
                latitude: this.data.latitude || 39.9042,
                longitude: this.data.longitude || 116.4074
              }
            ]
    }

    if (existingIndex === -1) {
      importedTracks.unshift(nextTrack)
    } else {
      const currentVersion = Number(importedTracks[existingIndex].trackVersion || 0)
      const shouldOverwriteByVersion = trackVersion > currentVersion
      const shouldOverwriteByContent =
        normalizedPoints.length > 0 &&
        (!Array.isArray(importedTracks[existingIndex].points) || importedTracks[existingIndex].points.length === 0)
      const shouldUpdateMeta =
        String(importedTracks[existingIndex].name || '') !== String(nextTrack.name || '') ||
        String(importedTracks[existingIndex].region || '') !== String(nextTrack.region || '')

      if (shouldOverwriteByVersion || shouldOverwriteByContent || shouldUpdateMeta) {
        importedTracks[existingIndex] = { ...importedTracks[existingIndex], ...nextTrack }
      }
    }
    setScopedStorage('importedTracks', importedTracks)

    this.setData({
      selectedTrackId: routeId,
      pendingNavigation: autoNavigate ? { routeId, autoStart: true } : null
    })
  },

  consumeRouteIntentFromStorage() {
    const intent = wx.getStorageSync('trackRouteIntent')
    if (!intent || !intent.routeId) return

    this.applyRouteIntent(intent)
    wx.removeStorageSync('trackRouteIntent')
  },

  refreshTrackAssets() {
    const importedTracks = (getScopedStorage('importedTracks', []) || []).map((item) => ({
      ...item,
      difficulty: normalizeDifficulty(item.difficulty),
      points: normalizeTrackPoints(item.points),
      waypointItems: normalizeWaypointItems(item.waypointItems)
    }))
    const routeOfflinePackages = getScopedStorage('routeOfflinePackages', {})
    const mergedTracks = [...importedTracks]

    Object.keys(routeOfflinePackages).forEach((key) => {
      const pkg = routeOfflinePackages[key]
      const routeId = Number(pkg?.routeId || 0)
      if (!routeId) return

      const packageTrack = {
        id: routeId,
        name: pkg.routeName || `路线 ${routeId}`,
        region: pkg.region || '离线包',
        difficulty: normalizeDifficulty(pkg.difficulty),
        distance: String(pkg.distance || 0),
        ascent: Number(pkg.ascent || 0),
        offlineDownloaded: true,
        trackVersion: Number(pkg.trackVersion || 0),
        downloadedAt: pkg.downloadedAt || '',
        points: normalizeTrackPoints(pkg.points),
        waypointItems: normalizeWaypointItems(pkg.waypointItems)
      }

      const existingIndex = mergedTracks.findIndex((item) => Number(item.id) === routeId)
      if (existingIndex === -1) {
        mergedTracks.unshift(packageTrack)
      } else if (Number(packageTrack.trackVersion || 0) >= Number(mergedTracks[existingIndex].trackVersion || 0)) {
        mergedTracks[existingIndex] = { ...mergedTracks[existingIndex], ...packageTrack }
      }
    })

    setScopedStorage('importedTracks', mergedTracks)
    const offlinePackageCount = mergedTracks.filter((item) => item.offlineDownloaded).length
    this.setData(
      {
        importedTracks: mergedTracks,
        offlinePackageCount
      },
      () => {
        if (!this.data.selectedTrackId && mergedTracks.length > 0) {
          this.selectTrack(mergedTracks[0].id)
        } else if (this.data.selectedTrackId) {
          this.selectTrack(this.data.selectedTrackId)
        }

        if (this.data.pendingNavigation && Number(this.data.pendingNavigation.routeId) === Number(this.data.selectedTrackId)) {
          const pending = this.data.pendingNavigation
          this.setData({ pendingNavigation: null })
          this.startRouteNavigationFlow(Number(pending.routeId), !!pending.autoStart)
        }
      }
    )
  },

  async startRouteNavigationFlow(routeId, autoStart = false) {
    const targetRouteId = Number(routeId || 0)
    if (!targetRouteId) return

    const downloaded = await this.downloadRoutePackage(targetRouteId)
    if (!downloaded) {
      wx.showToast({
        title: '轨迹下载失败，请稍后重试',
        icon: 'none'
      })
      return
    }

    this.refreshTrackAssets()
    this.selectTrack(targetRouteId)
    const loaded = this.loadTrackToMap(true)
    if (!loaded) {
      wx.showToast({
        title: '轨迹导入失败，请检查路线数据',
        icon: 'none'
      })
      return
    }

    if (autoStart && !this.data.isRecording) {
      this.recordTrail()
    }
  },

  async downloadRoutePackage(routeId) {
    const id = Number(routeId || 0)
    if (!id) return false
    try {
      const response = await request({
        url: `/api/hiking/routes/${id}`
      })
      const route = response?.route
      const points = normalizeTrackPoints(route?.trackPoints || [])
      if (!route || points.length < 2) return false

      const waypointItems = normalizeWaypointItems(route?.waypointItems || [])
      const routeOfflinePackages = getScopedStorage('routeOfflinePackages', {})
      routeOfflinePackages[String(id)] = {
        routeId: id,
        routeName: String(route?.name || `路线 ${id}`),
        region: `${String(route?.city || '').trim()} ${String(route?.region || '').trim()}`.trim() || '离线包',
        difficulty: normalizeDifficulty(route?.difficulty),
        distance: String(route?.distanceKm || 0),
        ascent: Number(route?.ascentM || 0),
        trackVersion: Number(route?.trackVersion || 0),
        downloadedAt: new Date().toLocaleString(),
        points,
        waypointItems
      }
      setScopedStorage('routeOfflinePackages', routeOfflinePackages)

      const importedTracks = getScopedStorage('importedTracks', [])
      const nextTrack = {
        id,
        name: String(route?.name || `路线 ${id}`),
        region: `${String(route?.city || '').trim()} ${String(route?.region || '').trim()}`.trim() || '离线包',
        difficulty: normalizeDifficulty(route?.difficulty),
        distance: String(route?.distanceKm || 0),
        ascent: Number(route?.ascentM || 0),
        offlineDownloaded: true,
        trackVersion: Number(route?.trackVersion || 0),
        downloadedAt: routeOfflinePackages[String(id)].downloadedAt,
        points,
        waypointItems
      }
      const idx = importedTracks.findIndex((item) => Number(item.id) === id)
      if (idx >= 0) importedTracks[idx] = { ...importedTracks[idx], ...nextTrack }
      else importedTracks.unshift(nextTrack)
      setScopedStorage('importedTracks', importedTracks)
      return true
    } catch (error) {
      return false
    }
  },

  refreshSafetyData() {
    const contacts = getScopedStorage('emergencyContacts', [])
    const sosRecords = getScopedStorage('sosRecords', [])
    this.setData({
      emergencyContactCount: contacts.length,
      latestSOS: sosRecords.length > 0 ? sosRecords[0].time : '未触发'
    })
  },

  refreshTrailSummary() {
    const trails = getScopedStorage('trails', [])
    this.setData({
      latestTrailSummary: trails.length > 0 ? trails[0] : null
    })
  },

  ensureLocationPermission() {
    return new Promise((resolve) => {
      wx.getSetting({
        success: (res) => {
          const locationAuth = !!res?.authSetting?.['scope.userLocation']
          if (locationAuth) {
            resolve(true)
            return
          }

          wx.authorize({
            scope: 'scope.userLocation',
            success: () => resolve(true),
            fail: () => {
              wx.showModal({
                title: '需要定位权限',
                content: '请在设置中开启定位权限，否则无法实时记录轨迹和导航。',
                confirmText: '去设置',
                success: (modalRes) => {
                  if (!modalRes.confirm) {
                    resolve(false)
                    return
                  }
                  wx.openSetting({
                    success: (settingRes) => {
                      resolve(!!settingRes?.authSetting?.['scope.userLocation'])
                    },
                    fail: () => resolve(false)
                  })
                },
                fail: () => resolve(false)
              })
            }
          })
        },
        fail: () => resolve(false)
      })
    })
  },

  initLocation() {
    wx.getLocation({
      type: 'gcj02',
      altitude: true,
      success: (res) => {
        this.setData({
          latitude: res.latitude,
          longitude: res.longitude,
          'trailData.altitude': Number(res.altitude || 0).toFixed(0),
          lastPosition: { latitude: res.latitude, longitude: res.longitude }
        })
        this.refreshMapMarkers(res.latitude, res.longitude, this.data.currentHeading || 0)
      },
      fail: () => {
        wx.showToast({
          title: '定位失败，请检查权限',
          icon: 'none'
        })
      }
    })
  },

  watchPosition() {
    wx.startLocationUpdate({
      type: 'gcj02',
      altitude: true,
      fail: () => {
        wx.showToast({
          title: '定位监听未开启，请检查权限',
          icon: 'none'
        })
      }
    })

    wx.onLocationChange((res) => {
      const prev = this.data.lastPosition
      let heading = Number(res.direction)
      if (!Number.isFinite(heading) && prev) {
        heading = calculateBearing(prev.latitude, prev.longitude, res.latitude, res.longitude)
      }
      if (!Number.isFinite(heading)) heading = this.data.currentHeading || 0

      this.setData({
        latitude: res.latitude,
        longitude: res.longitude,
        'trailData.altitude': Number(res.altitude || 0).toFixed(0),
        'trailData.speed': res.speed ? (res.speed * 3.6).toFixed(1) : 0,
        currentHeading: heading,
        lastPosition: { latitude: res.latitude, longitude: res.longitude }
      })
      this.refreshMapMarkers(res.latitude, res.longitude, heading)

      if (this.data.isNavigating) {
        this.updateNavigationGuide(res.latitude, res.longitude)
      }

      if (this.data.isRecording) {
        this.addToTrail(res.latitude, res.longitude)
      }
    })
  },

  chooseMapLayer() {
    wx.showActionSheet({
      itemList: ['标准地图', '卫星图'],
      success: (res) => {
        const index = Number(res.tapIndex)
        if (index === 0) {
          this.setData({ mapLayerStyle: 1 })
          wx.showToast({
            title: '已切换标准地图',
            icon: 'none'
          })
          return
        }
        if (index === 1) {
          this.setData({ mapLayerStyle: 2 })
          wx.showToast({
            title: '已切换卫星图（开发者工具可能不显示）',
            icon: 'none'
          })
          return
        }
      }
    })
  },

  toggleWaypointMarkers() {
    const next = !this.data.showWaypointMarkers
    this.setData(
      {
        showWaypointMarkers: next,
        selectedWaypointCard: next ? this.data.selectedWaypointCard : null
      },
      () => {
        this.refreshMapMarkers(this.data.latitude, this.data.longitude, this.data.currentHeading || 0)
      }
    )
    wx.showToast({
      title: next ? '已显示标注点' : '已隐藏标注点',
      icon: 'none'
    })
  },

  refreshMapMarkers(latitude = this.data.latitude, longitude = this.data.longitude, heading = this.data.currentHeading || 0) {
    const allMarkers = Array.isArray(this.data.trackMarkers)
      ? this.data.trackMarkers.map((marker) => {
          const validPoint = normalizeSinglePoint({ latitude: marker?.latitude, longitude: marker?.longitude })
          if (!validPoint) return null
          const selectedId = Number(this.data.activeWaypointMarkerId || 0)
          if (!selectedId || Number(marker.id) !== selectedId) {
            return {
              ...marker,
              latitude: validPoint.latitude,
              longitude: validPoint.longitude
            }
          }
          return {
            ...marker,
            latitude: validPoint.latitude,
            longitude: validPoint.longitude,
            width: Math.max(Number(marker.width || 14), 20),
            height: Math.max(Number(marker.height || 14), 20),
            callout: marker.callout
              ? { ...marker.callout, display: 'ALWAYS' }
              : {
                  content: '标注点',
                  color: '#14532d',
                  fontSize: 10,
                  display: 'ALWAYS'
                }
          }
        }).filter(Boolean)
      : []
    const fixedMarkers = this.data.showWaypointMarkers ? allMarkers : []
    if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
      this.setData({ markers: fixedMarkers })
      return
    }
    const currentMarker = buildCurrentLocationMarker(latitude, longitude, heading)
    const nextData = { markers: currentMarker ? [...fixedMarkers, currentMarker] : fixedMarkers }
    if (this.data.selectedWaypointCard) {
      nextData.selectedWaypointCard = this.buildWaypointCard(this.data.selectedWaypointCard)
    }
    this.setData(nextData)
  },

  buildWaypointCard(item) {
    const lat = Number(item?.latitude)
    const lng = Number(item?.longitude)
    const hasCurrent = Number.isFinite(Number(this.data.latitude)) && Number.isFinite(Number(this.data.longitude))
    const distanceToMeM = hasCurrent ? this.calculateDistance(this.data.latitude, this.data.longitude, lat, lng) : -1
    const altitude = Number(item?.altitude)
    return {
      ...item,
      name: sanitizeWaypointName(item?.name, '标注点'),
      distanceFromStartKm: Number(item?.distanceFromStartKm || 0).toFixed(2),
      distanceToEndKm: Number(item?.distanceToEndKm || 0).toFixed(2),
      progressPercent: Number(item?.progressPercent || 0).toFixed(1),
      remainingPercent: Number(item?.remainingPercent || 0).toFixed(1),
      distanceToMeKm: distanceToMeM >= 0 ? Number(distanceToMeM / 1000).toFixed(2) : -1,
      altitudeText: Number.isFinite(altitude) ? `${Math.round(altitude)}m` : '',
      distanceToMeLine:
        distanceToMeM >= 0
          ? `距我 ${Number(distanceToMeM / 1000).toFixed(2)} km${Number.isFinite(altitude) ? ` · 海拔 ${Math.round(altitude)}m` : ''}`
          : ''
    }
  },

  openWaypointByIndex(index) {
    const ids = Array.isArray(this.data.waypointMarkerIds) ? this.data.waypointMarkerIds : []
    if (!ids.length) return
    const safeIndex = Math.min(Math.max(Number(index) || 0, 0), ids.length - 1)
    const markerId = ids[safeIndex]
    const meta = this.data.waypointMarkerMeta?.[String(markerId)]
    if (!meta) return
    this.setData({
      selectedWaypointCard: this.buildWaypointCard(meta),
      activeWaypointMarkerId: markerId
    })
    this.refreshMapMarkers(this.data.latitude, this.data.longitude, this.data.currentHeading || 0)

    if (this.data.mapContext) {
      const points = []
      const markerPoint = normalizeSinglePoint({ latitude: meta.latitude, longitude: meta.longitude })
      if (markerPoint) points.push(markerPoint)
      const mePoint = normalizeSinglePoint({ latitude: this.data.latitude, longitude: this.data.longitude })
      if (mePoint) points.push(mePoint)
      if (points.length) {
        this.data.mapContext.includePoints({
          points,
          padding: [140, 80, 340, 80]
        })
      }
    }
  },

  onMarkerTap(e) {
    const markerId = Number(e?.detail?.markerId)
    if (!Number.isFinite(markerId)) return
    const meta = this.data.waypointMarkerMeta?.[String(markerId)]
    if (!meta) return
    this.setData({
      selectedWaypointCard: this.buildWaypointCard(meta),
      activeWaypointMarkerId: markerId
    })
    this.refreshMapMarkers(this.data.latitude, this.data.longitude, this.data.currentHeading || 0)
    if (this.data.mapContext) {
      const points = []
      const markerPoint = normalizeSinglePoint({ latitude: meta.latitude, longitude: meta.longitude })
      if (markerPoint) points.push(markerPoint)
      const mePoint = normalizeSinglePoint({ latitude: this.data.latitude, longitude: this.data.longitude })
      if (mePoint) points.push(mePoint)
      if (points.length) {
        this.data.mapContext.includePoints({
          points,
          padding: [140, 80, 340, 80]
        })
      }
    }
  },

  showPrevWaypoint() {
    const currentMarkerId = Number(this.data.selectedWaypointCard?.markerId || 0)
    const ids = Array.isArray(this.data.waypointMarkerIds) ? this.data.waypointMarkerIds : []
    if (!ids.length) return
    const currentIndex = ids.findIndex((id) => Number(id) === currentMarkerId)
    const target = currentIndex <= 0 ? 0 : currentIndex - 1
    this.openWaypointByIndex(target)
  },

  showNextWaypoint() {
    const currentMarkerId = Number(this.data.selectedWaypointCard?.markerId || 0)
    const ids = Array.isArray(this.data.waypointMarkerIds) ? this.data.waypointMarkerIds : []
    if (!ids.length) return
    const currentIndex = ids.findIndex((id) => Number(id) === currentMarkerId)
    const target = currentIndex < 0 || currentIndex >= ids.length - 1 ? ids.length - 1 : currentIndex + 1
    this.openWaypointByIndex(target)
  },

  getRemainingRoutePoints(currentLat, currentLng) {
    const track = this.data.selectedTrackSummary
    const safePoints = normalizeTrackPoints(track?.points || [])
    if (safePoints.length < 2) return []
    const nearestIndex = this.findNearestPointIndex(safePoints, Number(currentLat), Number(currentLng))
    if (nearestIndex < 0 || nearestIndex >= safePoints.length - 1) return [safePoints[safePoints.length - 1]]
    return safePoints.slice(nearestIndex)
  },

  loadTrackToMap(silent = false) {
    if (this.data.isRecording) {
      if (!silent) {
        wx.showToast({
          title: '请先结束徒步，再加载轨迹',
          icon: 'none'
        })
      }
      return false
    }

    const targetId = Number(this.data.selectedTrackId || this.data.importedTracks?.[0]?.id || 0)
    if (!targetId) {
      if (!silent) {
        wx.showToast({
          title: '请先导入并选择轨迹',
          icon: 'none'
        })
      }
      return false
    }

    this.setData({ isNavigating: false })
    this.selectTrack(targetId)

    const currentTrack = this.data.importedTracks.find((item) => Number(item.id) === targetId)
    const safePoints = normalizeTrackPoints(currentTrack?.points || [])
    if (!safePoints.length) {
      if (!silent) {
        wx.showToast({
          title: '该轨迹无有效坐标点',
          icon: 'none'
        })
      }
      return false
    }

    if (this.data.mapContext && safePoints.length > 1) {
      this.data.mapContext.includePoints({
        points: downsamplePoints(safePoints, 800),
        padding: [80, 60, 220, 60]
      })
    }

    this.setData({ isNavigating: true, guideToStartActive: true, trailPoints: [] })
    this.updateNavigationGuide(this.data.latitude, this.data.longitude)
    if (!silent) {
      wx.showToast({
        title: '轨迹已加载，已开启到起点引导',
        icon: 'none'
      })
    }
    return true
  },

  restoreCurrentTrackPolyline() {
    const track = this.data.selectedTrackSummary
    if (!track || !Array.isArray(track.points)) return
    this.setData({
      polyline: this.data.isRecording ? sanitizePolylines(this.data.polyline) : sanitizePolylines(buildSafePolyline(track.points))
    })
  },

  updateNavigationGuide(currentLat, currentLng) {
    const track = this.data.selectedTrackSummary
    if (!track || !Array.isArray(track.points) || track.points.length === 0) return

    const startPoint = track.points[0]
    const currentPoint = { latitude: Number(currentLat), longitude: Number(currentLng) }
    this.refreshMapMarkers(currentPoint.latitude, currentPoint.longitude, this.data.currentHeading || 0)
    const distanceM = this.calculateDistance(
      currentPoint.latitude,
      currentPoint.longitude,
      startPoint.latitude,
      startPoint.longitude
    )

    const routePoints = this.getRemainingRoutePoints(currentPoint.latitude, currentPoint.longitude)
    const routeLine = buildSafePolyline(routePoints)
    const guideLine = this.data.guideToStartActive ? buildGuidePolyline(currentPoint, startPoint) : []
    const nextLines = this.data.guideToStartActive && distanceM > 25
      ? [...guideLine, ...routeLine]
      : [...routeLine]
    this.setData({
      polyline: sanitizePolylines(nextLines)
    })

    if (this.data.guideToStartActive && distanceM <= 25) {
      this.setData({ guideToStartActive: false })
      wx.showToast({
        title: '已到达起点，开始沿轨迹徒步',
        icon: 'success'
      })
    }
  },

  importTrack() {
    const downloadedTracks = (Array.isArray(this.data.importedTracks) ? this.data.importedTracks : []).filter(
      (item) => !!item && !!item.offlineDownloaded
    )
    if (!downloadedTracks.length) {
      wx.showToast({ title: '暂无已下载轨迹', icon: 'none' })
      return
    }
    wx.showActionSheet({
      itemList: downloadedTracks.map((item) => `${item.name}（已下载）`),
      success: (res) => {
        const selected = downloadedTracks[Number(res.tapIndex)]
        if (!selected) return
        this.selectTrack(selected.id)
        const loaded = this.loadTrackToMap(true)
        wx.showToast({ title: loaded ? '轨迹已加载到地图' : '轨迹加载失败', icon: loaded ? 'success' : 'none' })
      },
      fail: (err) => {
        if (String(err?.errMsg || '').includes('cancel')) return
        const fallback = downloadedTracks[0]
        if (!fallback) return
        this.selectTrack(fallback.id)
        this.loadTrackToMap(true)
      }
    })
    return

    // 兼容开发者工具 actionSheet 偶发不弹窗：点击后直接加载当前已导入轨迹
    let importedTracksQuick = Array.isArray(this.data.importedTracks) ? this.data.importedTracks.slice() : []
    if (!importedTracksQuick.length && Array.isArray(TRACK_LIBRARY) && TRACK_LIBRARY.length) {
      importedTracksQuick = [TRACK_LIBRARY[0]]
      setScopedStorage('importedTracks', importedTracksQuick)
      this.setData({ importedTracks: importedTracksQuick })
    }
    const quickTargetId = Number(this.data.selectedTrackId || importedTracksQuick?.[0]?.id || 0)
    if (quickTargetId) {
      this.selectTrack(quickTargetId)
      const quickLoaded = this.loadTrackToMap(true)
      wx.showToast({
        title: quickLoaded ? '轨迹已加载到地图' : '轨迹加载失败',
        icon: quickLoaded ? 'success' : 'none'
      })
      return
    }

    const importedTracks = this.data.importedTracks || []
    const existingIds = importedTracks.map((item) => Number(item.id))
    const candidates = TRACK_LIBRARY.filter((item) => !existingIds.includes(Number(item.id)))
    const options = [
      ...importedTracks.map((item) => ({
        kind: 'existing',
        track: item,
        label: `${item.name}${item.offlineDownloaded ? '（离线）' : ''}`
      })),
      ...candidates.map((item) => ({
        kind: 'demo',
        track: item,
        label: `导入示例：${item.name}`
      }))
    ]

    if (!options.length) {
      wx.showToast({
        title: '暂无可导入轨迹',
        icon: 'none'
      })
      return
    }

    wx.showActionSheet({
      itemList: options.map((item) => item.label),
      success: (res) => {
        const selected = options[Number(res.tapIndex)]
        if (!selected) return

        if (selected.kind === 'demo') {
          const nextTracks = [selected.track, ...importedTracks]
          setScopedStorage('importedTracks', nextTracks)
          this.setData({ importedTracks: nextTracks })
        }

        this.selectTrack(selected.track.id)
        this.loadTrackToMap(true)
        wx.showToast({
          title: selected.kind === 'demo' ? '轨迹导入并加载成功' : '轨迹已加载到地图',
          icon: 'success'
        })
      }
    })
  },

  selectImportedTrack(e) {
    const id = Number(e.currentTarget.dataset.id)
    this.selectTrack(id)
  },

  selectTrack(id) {
    const currentTrack = this.data.importedTracks.find((item) => item.id === Number(id))
    if (!currentTrack) return
    const safePoints = normalizeTrackPoints(currentTrack.points)
    if (!safePoints.length) {
      wx.showToast({
        title: '该轨迹无有效坐标点',
        icon: 'none'
      })
      this.setData({
        selectedTrackId: currentTrack.id,
        selectedTrackName: currentTrack.name,
        selectedTrackSummary: { ...currentTrack, points: [] },
        trackMarkers: [],
        waypointMarkerMeta: {},
        waypointMarkerIds: [],
        selectedWaypointCard: null,
        markers: [],
        polyline: []
      })
      return
    }

    const waypointItems = normalizeWaypointItems(currentTrack.waypointItems)
    const waypointMarkers = waypointItems.length
      ? buildTrackWaypointMarkersFromItems(waypointItems, currentTrack.id)
      : buildTrackWaypointMarkers(safePoints, currentTrack.id)
    const trackMarkers = [...buildTrackMarkers(safePoints, currentTrack.id), ...waypointMarkers]
    const waypointMarkerMeta = {}
    const waypointMarkerIds = []
    if (waypointItems.length) {
      waypointMarkers.forEach((marker, idx) => {
        const item = waypointItems[idx]
        if (!item) return
        waypointMarkerMeta[String(marker.id)] = { ...item, markerId: marker.id, markerIndex: idx }
        waypointMarkerIds.push(marker.id)
      })
    } else {
      // 无外部标注点数据时，为抽样轨迹点生成可点击的标注点卡片信息
      const cumulativeKm = [0]
      for (let i = 1; i < safePoints.length; i += 1) {
        const segM = this.calculateDistance(
          Number(safePoints[i - 1].latitude),
          Number(safePoints[i - 1].longitude),
          Number(safePoints[i].latitude),
          Number(safePoints[i].longitude)
        )
        cumulativeKm[i] = Number(cumulativeKm[i - 1] || 0) + Number(segM || 0) / 1000
      }
      const totalKm = Number(cumulativeKm[cumulativeKm.length - 1] || 0)
      waypointMarkers.forEach((marker, idx) => {
        const nearestIdx = this.findNearestPointIndex(safePoints, Number(marker.latitude), Number(marker.longitude))
        const distStartKm = nearestIdx >= 0 ? Number(cumulativeKm[nearestIdx] || 0) : 0
        const distEndKm = Math.max(0, totalKm - distStartKm)
        const progress = totalKm > 0 ? (distStartKm / totalKm) * 100 : 0
        waypointMarkerMeta[String(marker.id)] = {
          id: idx + 1,
          name: `标注点${idx + 1}`,
          latitude: Number(marker.latitude),
          longitude: Number(marker.longitude),
          altitude: null,
          photoUrl: '',
          description: '',
          nearestTrackIndex: Math.max(0, Number(nearestIdx || 0)),
          distanceFromStartKm: distStartKm,
          distanceToEndKm: distEndKm,
          progressPercent: progress,
          remainingPercent: Math.max(0, 100 - progress),
          markerId: marker.id,
          markerIndex: idx
        }
        waypointMarkerIds.push(marker.id)
      })
    }

    this.setData({
      selectedTrackId: currentTrack.id,
      selectedTrackName: currentTrack.name,
      selectedTrackSummary: { ...currentTrack, points: safePoints, waypointItems },
      latitude: Number(this.data.latitude),
      longitude: Number(this.data.longitude),
      trackMarkers,
      waypointMarkerMeta,
      waypointMarkerIds,
      selectedWaypointCard: null,
      currentHeading: 0,
      lastPosition: { latitude: Number(this.data.latitude), longitude: Number(this.data.longitude) },
      polyline:
        this.data.isRecording || this.data.isNavigating
          ? sanitizePolylines(this.data.polyline)
          : sanitizePolylines(buildSafePolyline(safePoints)),
      'trailData.distance': this.data.isRecording ? this.data.trailData.distance : currentTrack.distance,
      'trailData.altitude': currentTrack.ascent,
      'trailData.duration': this.data.isRecording ? this.data.trailData.duration : '00:00:00'
    })
    this.refreshMapMarkers(Number(this.data.latitude), Number(this.data.longitude), this.data.currentHeading || 0)

    if (safePoints.length > MAX_RENDER_POLYLINE_POINTS) {
      wx.showToast({
        title: '轨迹点过多，已自动抽稀显示',
        icon: 'none'
      })
    }
  },

  toggleOfflineMap() {
    if (!this.data.selectedTrackId) {
      wx.showToast({
        title: '请先选择轨迹',
        icon: 'none'
      })
      return
    }

    const importedTracks = this.data.importedTracks.map((item) =>
      item.id === this.data.selectedTrackId ? { ...item, offlineDownloaded: !item.offlineDownloaded } : item
    )
    setScopedStorage('importedTracks', importedTracks)

    const routeOfflinePackages = getScopedStorage('routeOfflinePackages', {})
    const currentTrack = importedTracks.find((item) => item.id === this.data.selectedTrackId)
    if (currentTrack && currentTrack.offlineDownloaded) {
      routeOfflinePackages[String(currentTrack.id)] = {
        routeId: Number(currentTrack.id),
        routeName: currentTrack.name,
        region: currentTrack.region || '',
        difficulty: normalizeDifficulty(currentTrack.difficulty),
        distance: currentTrack.distance || 0,
        ascent: Number(currentTrack.ascent || 0),
        trackVersion: Number(currentTrack.trackVersion || 0),
        downloadedAt: new Date().toLocaleString(),
        points: Array.isArray(currentTrack.points) ? currentTrack.points : [],
        waypointItems: Array.isArray(currentTrack.waypointItems) ? currentTrack.waypointItems : []
      }
    } else if (currentTrack) {
      delete routeOfflinePackages[String(currentTrack.id)]
    }
    setScopedStorage('routeOfflinePackages', routeOfflinePackages)

    this.setData({ importedTracks })
    this.refreshTrackAssets()
    wx.showToast({
      title: currentTrack && currentTrack.offlineDownloaded ? '离线地图已下载' : '离线地图已移除',
      icon: 'none'
    })
  },

  showTrailList() {
    wx.navigateTo({
      url: '/pages/track/trail-list'
    })
  },

  openSOSPage() {
    wx.navigateTo({
      url: '/pages/sos/index'
    })
  },

  async quickSOS() {
    if (this.data.emergencyContactCount === 0) {
      wx.showToast({
        title: '请先添加紧急联系人',
        icon: 'none'
      })
      return
    }

    const record = {
      id: Date.now(),
      time: new Date().toLocaleString(),
      status: 'sent',
      location: `纬度 ${this.data.latitude.toFixed(4)} / 经度 ${this.data.longitude.toFixed(4)}`,
      trackName: this.data.selectedTrackName
    }

    const userName = getCurrentUserName()

    try {
      const response = await request({
        url: '/api/sos/send',
        method: 'POST',
        data: {
          userName,
          routeName: this.data.selectedTrackName,
          location: record.location
        }
      })

      if (response && response.alert) {
        record.status = response.alert.smsStatus === '发送成功' ? 'sent' : 'failed'
      }
    } catch (error) {
      record.status = 'local_only'
    }

    const records = getScopedStorage('sosRecords', [])
    records.unshift(record)
    setScopedStorage('sosRecords', records)
    this.setData({
      latestSOS: record.time
    })

    wx.showModal({
      title: record.status === 'local_only' ? '已本地记录报警' : '一键报警已发送',
      content:
        record.status === 'local_only'
          ? '后端暂不可达，已本地保存报警记录。恢复网络后可在 SOS 页重发。'
          : `已向 ${this.data.emergencyContactCount} 位联系人发送当前位置和当前路线信息。`,
      showCancel: false
    })
  },

  recordTrail() {
    if (this.data.isRecording) {
      this.stopRecordTrail()
      return
    }

    if (!this.data.selectedTrackSummary || !Array.isArray(this.data.selectedTrackSummary.points) || this.data.selectedTrackSummary.points.length < 2) {
      wx.showToast({
        title: '请先点击“导入轨迹”',
        icon: 'none'
      })
      return
    }

    const startPoint = {
      latitude: this.data.latitude,
      longitude: this.data.longitude
    }

    const baseTrackLine =
      this.data.selectedTrackSummary && Array.isArray(this.data.selectedTrackSummary.points)
        ? buildSafePolyline(this.data.selectedTrackSummary.points)
        : []
    this.setData({
      isRecording: true,
      isNavigating: true,
      guideToStartActive: true,
      recordingStartTime: Date.now(),
      trailPoints: [startPoint],
      polyline: sanitizePolylines(baseTrackLine),
      markers: [
        {
          id: Date.now(),
          latitude: startPoint.latitude,
          longitude: startPoint.longitude,
          width: 18,
          height: 18,
          callout: {
            content: '起点',
            color: '#17352d',
            fontSize: 12,
            display: 'ALWAYS'
          }
        }
      ],
      'trailData.distance': '0.00',
      'trailData.duration': '00:00:00',
      'trailData.speed': 0
    })
    this.refreshMapMarkers(startPoint.latitude, startPoint.longitude, this.data.currentHeading || 0)

    this.clearDurationTimer()
    this.durationTimer = setInterval(() => {
      this.updateDuration()
    }, 1000)

    // 开始徒步即开启“当前位置 -> 起点”引导，抵达起点后自动关闭引导并沿轨迹继续
    this.updateNavigationGuide(this.data.latitude, this.data.longitude)

    wx.showToast({
      title: '开始徒步记录',
      icon: 'none'
    })
  },

  stopRecordTrail() {
    this.clearAutoMoveTimer()
    this.setData({
      isRecording: false,
      isNavigating: false,
      guideToStartActive: false,
      recordingStartTime: 0,
      autoMoveEnabled: false,
      autoMoveIndex: 0
    })
    this.clearDurationTimer()
    this.updateDuration()
    this.saveTrail()
    this.setData({ trailPoints: [] })
    wx.showToast({
      title: '本次徒步已保存',
      icon: 'success'
    })
  },

  addToTrail(latitude, longitude) {
    const points = Array.isArray(this.data.trailPoints) ? this.data.trailPoints.slice() : []
    const lastPoint = points[points.length - 1]
    if (lastPoint && this.calculateDistance(lastPoint.latitude, lastPoint.longitude, latitude, longitude) < 4) {
      return
    }

    points.push({ latitude, longitude })
    this.setData({ trailPoints: points })
    this.updateDistance()
  },

  updateDistance() {
    const points = Array.isArray(this.data.trailPoints) ? this.data.trailPoints : []
    if (points.length < 2) {
      this.setData({
        'trailData.distance': '0.00'
      })
      return
    }

    let distance = 0
    for (let i = 1; i < points.length; i += 1) {
      distance += this.calculateDistance(
        points[i - 1].latitude,
        points[i - 1].longitude,
        points[i].latitude,
        points[i].longitude
      )
    }

    this.setData({
      'trailData.distance': (distance / 1000).toFixed(2)
    })
  },

  updateDuration() {
    if (!this.data.recordingStartTime) return

    const durationSeconds = Math.floor((Date.now() - this.data.recordingStartTime) / 1000)
    const hours = String(Math.floor(durationSeconds / 3600)).padStart(2, '0')
    const minutes = String(Math.floor((durationSeconds % 3600) / 60)).padStart(2, '0')
    const seconds = String(durationSeconds % 60).padStart(2, '0')
    this.setData({
      'trailData.duration': `${hours}:${minutes}:${seconds}`
    })
  },

  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3
    const phi1 = (lat1 * Math.PI) / 180
    const phi2 = (lat2 * Math.PI) / 180
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  },

  findNearestPointIndex(points, lat, lng) {
    const safePoints = normalizeTrackPoints(points)
    if (!safePoints.length) return -1

    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    safePoints.forEach((point, index) => {
      const distance = this.calculateDistance(lat, lng, point.latitude, point.longitude)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = index
      }
    })
    return nearestIndex
  },

  toggleAutoMove() {
    if (!this.data.debugMode) return

    if (this.data.autoMoveEnabled) {
      this.clearAutoMoveTimer()
      this.setData({ autoMoveEnabled: false })
      wx.showToast({ title: '已停止自动巡航', icon: 'none' })
      return
    }

    if (!this.data.isRecording) {
      wx.showToast({
        title: '请先点击开始徒步',
        icon: 'none'
      })
      return
    }

    const track = this.data.selectedTrackSummary
    if (!track || !Array.isArray(track.points) || track.points.length < 2) {
      wx.showToast({
        title: '请先导入并选择轨迹',
        icon: 'none'
      })
      return
    }

    const nearestIndex = this.findNearestPointIndex(track.points, Number(this.data.latitude), Number(this.data.longitude))
    if (nearestIndex < 0) return

    this.setData({
      autoMoveEnabled: true,
      autoMoveIndex: nearestIndex
    })

    this.clearAutoMoveTimer()
    this.autoMoveTimer = setInterval(() => {
      if (!this.data.autoMoveEnabled || !this.data.isRecording) {
        this.clearAutoMoveTimer()
        return
      }

      const currentTrack = this.data.selectedTrackSummary
      const safePoints = normalizeTrackPoints(currentTrack?.points || [])
      if (!safePoints.length) {
        this.clearAutoMoveTimer()
        this.setData({ autoMoveEnabled: false })
        return
      }

      const currentIndex = Number(this.data.autoMoveIndex || 0)
      if (currentIndex >= safePoints.length) {
        this.clearAutoMoveTimer()
        this.setData({ autoMoveEnabled: false })
        wx.showToast({ title: '轨迹巡航已完成', icon: 'none' })
        return
      }

      const point = safePoints[currentIndex]
      const prevPoint = currentIndex > 0 ? safePoints[currentIndex - 1] : this.data.lastPosition
      const heading = prevPoint
        ? calculateBearing(prevPoint.latitude, prevPoint.longitude, point.latitude, point.longitude)
        : this.data.currentHeading
      this.setData({
        latitude: point.latitude,
        longitude: point.longitude,
        autoMoveIndex: currentIndex + 1,
        currentHeading: Number.isFinite(heading) ? heading : this.data.currentHeading,
        lastPosition: { latitude: point.latitude, longitude: point.longitude },
        'trailData.speed': 4.8
      })
      this.refreshMapMarkers(point.latitude, point.longitude, this.data.currentHeading || 0)

      if (this.data.isNavigating) {
        this.updateNavigationGuide(point.latitude, point.longitude)
      }
      if (this.data.isRecording) {
        this.addToTrail(point.latitude, point.longitude)
      }
    }, 800)

    wx.showToast({
      title: '已开启自动巡航',
      icon: 'none'
    })
  },

  simulateMoveStep() {
    const track = this.data.selectedTrackSummary
    if (!track || !Array.isArray(track.points) || track.points.length === 0) {
      wx.showToast({
        title: '请先导入并选择轨迹',
        icon: 'none'
      })
      return
    }

    const startPoint = track.points[0]
    const from = { latitude: Number(this.data.latitude), longitude: Number(this.data.longitude) }
    const to = { latitude: Number(startPoint.latitude), longitude: Number(startPoint.longitude) }
    const distanceM = this.calculateDistance(from.latitude, from.longitude, to.latitude, to.longitude)
    if (!Number.isFinite(distanceM)) return

    const stepMeters = 150
    let nextPoint = to
    if (distanceM > stepMeters) {
      const ratio = stepMeters / distanceM
      nextPoint = {
        latitude: from.latitude + (to.latitude - from.latitude) * ratio,
        longitude: from.longitude + (to.longitude - from.longitude) * ratio
      }
    }
    const heading = calculateBearing(from.latitude, from.longitude, nextPoint.latitude, nextPoint.longitude)

    this.setData({
      latitude: nextPoint.latitude,
      longitude: nextPoint.longitude,
      currentHeading: Number.isFinite(heading) ? heading : this.data.currentHeading,
      lastPosition: { latitude: nextPoint.latitude, longitude: nextPoint.longitude }
    })
    if (!this.data.isNavigating) {
      this.refreshMapMarkers(nextPoint.latitude, nextPoint.longitude, this.data.currentHeading || 0)
    }

    if (this.data.isNavigating) {
      this.updateNavigationGuide(nextPoint.latitude, nextPoint.longitude)
    }
    if (this.data.isRecording) {
      this.addToTrail(nextPoint.latitude, nextPoint.longitude)
    }

    const remain = this.calculateDistance(nextPoint.latitude, nextPoint.longitude, to.latitude, to.longitude)
    wx.showToast({
      title: remain <= 25 ? '已接近起点' : `剩余约 ${Math.ceil(remain)}m`,
      icon: 'none'
    })
  },

  togglePickLocation() {
    if (!this.data.debugMode) return
    const selected = getScopedStorage(TRACK_SELECTED_LOCATION_KEY, null)
    const hasSelectedLocation =
      Number.isFinite(Number(selected?.latitude)) && Number.isFinite(Number(selected?.longitude))

    if (hasSelectedLocation) {
      clearSelectedLocationForSOS()
      this.setData({ debugPickLocation: false })
      this.initLocation()
      wx.showToast({
        title: '已恢复真实GPS定位',
        icon: 'none'
      })
      return
    }

    this.setData({ debugPickLocation: !this.data.debugPickLocation })
    wx.showToast({
      title: this.data.debugPickLocation ? '请点击地图选择位置' : '已取消选点定位',
      icon: 'none'
    })
  },

  onMapTap(e) {
    if (!this.data.debugMode || !this.data.debugPickLocation) return
    const lat = Number(e?.detail?.latitude)
    const lng = Number(e?.detail?.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      wx.showToast({ title: '未获取到点位', icon: 'none' })
      return
    }

    this.setData({
      latitude: lat,
      longitude: lng,
      debugPickLocation: false,
      lastPosition: { latitude: lat, longitude: lng }
    })
    saveSelectedLocationForSOS(lat, lng, 'map-tap')
    this.refreshMapMarkers(lat, lng, this.data.currentHeading || 0)

    if (this.data.isNavigating) {
      this.updateNavigationGuide(lat, lng)
    }
    if (this.data.isRecording) {
      this.addToTrail(lat, lng)
    }

    wx.showToast({
      title: '已模拟定位到选中区域',
      icon: 'none'
    })
  },

  jumpToTrackStart() {
    const track = this.data.selectedTrackSummary
    if (!track || !Array.isArray(track.points) || !track.points.length) {
      wx.showToast({ title: '请先导入并选择轨迹', icon: 'none' })
      return
    }
    const start = track.points[0]
    this.setData({
      latitude: Number(start.latitude),
      longitude: Number(start.longitude),
      lastPosition: { latitude: Number(start.latitude), longitude: Number(start.longitude) }
    })
    saveSelectedLocationForSOS(Number(start.latitude), Number(start.longitude), 'jump-to-start')
    this.refreshMapMarkers(Number(start.latitude), Number(start.longitude), this.data.currentHeading || 0)
    if (this.data.isNavigating) {
      this.updateNavigationGuide(Number(start.latitude), Number(start.longitude))
    }
    if (this.data.isRecording) {
      this.addToTrail(Number(start.latitude), Number(start.longitude))
    }
    wx.showToast({ title: '已跳转到轨迹起点', icon: 'none' })
  },

  // 覆盖旧导入逻辑：仅从“已下载轨迹”选择并加载
  importTrack() {
    const downloadedTracks = (Array.isArray(this.data.importedTracks) ? this.data.importedTracks : []).filter(
      (item) => !!item && !!item.offlineDownloaded
    )
    if (!downloadedTracks.length) {
      wx.showToast({ title: '暂无已下载轨迹', icon: 'none' })
      return
    }
    wx.showActionSheet({
      itemList: downloadedTracks.map((item) => `${item.name}(已下载)`),
      success: (res) => {
        const selected = downloadedTracks[Number(res.tapIndex)]
        if (!selected) return
        this.selectTrack(selected.id)
        const loaded = this.loadTrackToMap(true)
        wx.showToast({ title: loaded ? '轨迹已加载到地图' : '轨迹加载失败', icon: loaded ? 'success' : 'none' })
      },
      fail: (err) => {
        if (String(err?.errMsg || '').includes('cancel')) return
        const fallback = downloadedTracks[0]
        if (!fallback) return
        this.selectTrack(fallback.id)
        this.loadTrackToMap(true)
      }
    })
  },

  saveTrail() {
    const recordPoints = Array.isArray(this.data.trailPoints) ? this.data.trailPoints : []
    if (recordPoints.length === 0) return

    const trail = {
      id: Date.now(),
      name: `${this.data.selectedTrackName} 徒步记录`,
      routeName: this.data.selectedTrackName,
      distance: this.data.trailData.distance,
      duration: this.data.trailData.duration,
      ascent: this.data.selectedTrackSummary ? this.data.selectedTrackSummary.ascent : this.data.trailData.altitude,
      points: recordPoints,
      date: new Date().toLocaleString()
    }

    const trails = getScopedStorage('trails', [])
    trails.unshift(trail)
    setScopedStorage('trails', trails)

    const totalDistance = trails.reduce((sum, item) => sum + Number(item.distance || 0), 0)
    setScopedStorage('totalDistance', totalDistance.toFixed(2))

    this.setData({
      latestTrailSummary: trail
    })
  },

  clearDurationTimer() {
    if (this.durationTimer) {
      clearInterval(this.durationTimer)
      this.durationTimer = null
    }
  },

  clearAutoMoveTimer() {
    if (this.autoMoveTimer) {
      clearInterval(this.autoMoveTimer)
      this.autoMoveTimer = null
    }
  },

  onUnload() {
    this.clearAutoMoveTimer()
    this.clearDurationTimer()
    wx.stopLocationUpdate()
  },

  noop() {},

  openTrackImportModal() {
    const downloadedTracks = (Array.isArray(this.data.importedTracks) ? this.data.importedTracks : []).filter(
      (item) => !!item && !!item.offlineDownloaded
    )
    if (!downloadedTracks.length) {
      wx.showToast({ title: '暂无已下载轨迹', icon: 'none' })
      return
    }
    const defaultId = Number(this.data.selectedTrackId || downloadedTracks[0].id || 0)
    this.setData({
      showTrackImportModal: true,
      downloadedTrackOptions: downloadedTracks,
      pendingImportTrackId: defaultId
    })
  },

  closeTrackImportModal() {
    this.setData({
      showTrackImportModal: false,
      downloadedTrackOptions: [],
      pendingImportTrackId: null
    })
  },

  selectDownloadedTrack(e) {
    const id = Number(e?.currentTarget?.dataset?.id || 0)
    if (!id) return
    this.setData({ pendingImportTrackId: id })
  },

  confirmTrackImport() {
    const id = Number(this.data.pendingImportTrackId || 0)
    if (!id) {
      wx.showToast({ title: '请先选择轨迹', icon: 'none' })
      return
    }
    this.selectTrack(id)
    const loaded = this.loadTrackToMap(true)
    this.closeTrackImportModal()
    wx.showToast({
      title: loaded ? '轨迹已加载到地图' : '轨迹加载失败',
      icon: loaded ? 'success' : 'none'
    })
  }
})
