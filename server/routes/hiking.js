const express = require('express')
const zlib = require('zlib')
const {
  getHikingSummary,
  getBanners,
  getBannerById,
  createBanner,
  updateBanner,
  deleteBanner,
  getActivities,
  getActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
  getRoutes,
  getRouteById,
  createRoute,
  updateRoute,
  deleteRoute
} = require('../services/dataLayer')
const { getJson, setJson, delKeys } = require('../services/cache')

const router = express.Router()

// 徒步业务缓存键：用于首页概览、轮播图、活动、路线列表
const CACHE_KEYS = {
  summary: 'hiking:summary',
  banners: 'hiking:banners',
  activities: 'hiking:activities',
  routes: 'hiking:routes'
}

// 任何写操作后统一清理徒步模块缓存，保证管理端/小程序实时同步
async function clearHikingCache() {
  await delKeys([CACHE_KEYS.summary, CACHE_KEYS.banners, CACHE_KEYS.activities, CACHE_KEYS.routes])
}

// 状态与审核状态规范化：兼容历史中文值和英文值
function normalizeRouteStatus(value) {
  const text = String(value || '').trim()
  if (!text) return '草稿'
  if (text === '已发布') return '已发布'
  if (text === '草稿') return '草稿'
  const lower = text.toLowerCase()
  if (['发布', 'published', 'online', 'on'].includes(lower)) return '已发布'
  if (['draft', 'offline', 'off'].includes(lower)) return '草稿'
  return text
}

function normalizeRouteStatusSafe(value) {
  const text = String(value || '').trim()
  if (!text) return '草稿'
  if (['已发布', '宸插彂甯?'].includes(text)) return '已发布'
  if (['草稿', '鑽夌'].includes(text)) return '草稿'
  const lower = text.toLowerCase()
  if (['发布', 'published', 'online', 'on'].includes(lower)) return '已发布'
  if (['draft', 'offline', 'off'].includes(lower)) return '草稿'
  return text
}

function normalizeReviewStatus(value) {
  const text = String(value || '').trim()
  if (!text) return '已通过'
  if (['待审核', '寰呭鏍?'].includes(text)) return '待审核'
  if (['已通过', '宸查€氳繃'].includes(text)) return '已通过'
  if (['已驳回', '驳回'].includes(text)) return '已驳回'
  const lower = text.toLowerCase()
  if (['pending', 'reviewing'].includes(lower)) return '待审核'
  if (['approved', 'pass', 'passed'].includes(lower)) return '已通过'
  if (['rejected', 'reject'].includes(lower)) return '已驳回'
  return text
}

function applyRouteFilters(routes, query) {
  const list = Array.isArray(routes) ? routes : []
  const keyword = String(query.keyword || '')
    .trim()
    .toLowerCase()
  const difficulty = String(query.difficulty || '').trim()
  const statusRaw = String(query.status || '').trim()
  const status = statusRaw ? normalizeRouteStatusSafe(statusRaw) : ''
  const reviewStatusRaw = String(query.reviewStatus || '').trim()
  const reviewStatus = reviewStatusRaw ? normalizeReviewStatus(reviewStatusRaw) : ''
  const author = String(query.author || '').trim()
  const userId = Number(query.userId || 0)
  const source = String(query.source || '').trim()
  const includeAll = String(query.includeAll || '').trim() === '1'

  return list.filter((item) => {
    const text = `${item.name || ''} ${item.city || ''} ${item.region || ''} ${item.author || ''}`.toLowerCase()
    const keywordMatch = keyword ? text.includes(keyword) : true
    const difficultyMatch = difficulty ? String(item.difficulty || '') === difficulty : true
    const statusMatch = status ? normalizeRouteStatusSafe(item.status) === status : true
    const reviewMatch = reviewStatus ? normalizeReviewStatus(item.reviewStatus) === reviewStatus : true
    const authorMatch = author ? String(item.author || '') === author : true
    const userMatch = userId > 0 ? Number(item.userId || 0) === userId : true
    const sourceMatch = source ? String(item.source || '') === source : true
    const publicVisible =
      normalizeRouteStatusSafe(item.status) === '已发布' &&
      normalizeReviewStatus(item.reviewStatus || '已通过') === '已通过'
    const visibilityMatch = includeAll || author || source || reviewStatus || userId > 0 ? true : publicVisible
    return (
      keywordMatch &&
      difficultyMatch &&
      statusMatch &&
      reviewMatch &&
      authorMatch &&
      userMatch &&
      sourceMatch &&
      visibilityMatch
    )
  })
}

function applyActivityFilters(activities, query) {
  const list = Array.isArray(activities) ? activities : []
  const keyword = String(query.keyword || '')
    .trim()
    .toLowerCase()
  const city = String(query.city || '').trim()
  const source = String(query.source || '').trim()
  const author = String(query.author || '').trim()
  const userId = Number(query.userId || 0)
  const reviewStatusRaw = String(query.reviewStatus || '').trim()
  const reviewStatus = reviewStatusRaw ? normalizeReviewStatus(reviewStatusRaw) : ''
  const includeAll = String(query.includeAll || '').trim() === '1'

  return list.filter((item) => {
    const text = `${item.title || ''} ${item.city || ''} ${item.author || ''}`.toLowerCase()
    const keywordMatch = keyword ? text.includes(keyword) : true
    const cityMatch = city ? String(item.city || '') === city : true
    const sourceMatch = source ? String(item.source || '') === source : true
    const authorMatch = author ? String(item.author || '') === author : true
    const userMatch = userId > 0 ? Number(item.userId || 0) === userId : true
    const reviewMatch = reviewStatus ? normalizeReviewStatus(item.reviewStatus) === reviewStatus : true
    const publicVisible =
      String(item.source || 'admin') !== 'user' || normalizeReviewStatus(item.reviewStatus || '宸查€氳繃') === '宸查€氳繃'
    const visibilityMatch = includeAll || source || author || reviewStatus || userId > 0 ? true : publicVisible
    return keywordMatch && cityMatch && sourceMatch && authorMatch && userMatch && reviewMatch && visibilityMatch
  })
}

function normalizeRouteSource(value) {
  const text = String(value || '').trim().toLowerCase()
  if (!text) return 'admin'
  if (['user', '用户', 'yonghu'].includes(text)) return 'user'
  return 'admin'
}

function normalizeGalleryImages(input) {
  if (Array.isArray(input)) {
    return input.map((item) => String(item || '').trim()).filter(Boolean)
  }
  return String(input || '')
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

// 轨迹点解析基础能力：坐标校验/纠偏（lat,lng 误传时自动交换）
function clampCoordPair(a, b, altitude) {
  const first = Number(a)
  const second = Number(b)
  const third = Number(altitude)
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null

  let latitude = first
  let longitude = second
  if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
    latitude = second
    longitude = first
  }

  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  const point = { latitude, longitude }
  if (Number.isFinite(third)) point.altitude = third
  return point
}

// 轨迹导入解析器：支持 text / GeoJSON / KML / GPX / KMZ
function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseTextTrack(content) {
  return String(content || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [a, b, c] = line.split(',').map((x) => String(x || '').trim())
      return clampCoordPair(a, b, c)
    })
    .filter(Boolean)
}

function parseGeoJsonTrack(content) {
  const parsed = typeof content === 'string' ? JSON.parse(content) : content
  const line =
    parsed?.type === 'Feature'
      ? parsed.geometry
      : parsed?.type === 'FeatureCollection'
        ? parsed.features?.find((item) => item?.geometry?.type === 'LineString')?.geometry
        : parsed
  if (line?.type !== 'LineString' || !Array.isArray(line.coordinates)) return []

  return line.coordinates
    .map((item) => clampCoordPair(item?.[1], item?.[0], item?.[2]))
    .filter(Boolean)
}

function parseKmlTrack(content) {
  const xml = decodeXmlEntities(content)
  const blocks = [...xml.matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)]
  const gxCoordBlocks = [...xml.matchAll(/<gx:coord[^>]*>([\s\S]*?)<\/gx:coord>/gi)]
  if (!blocks.length && !gxCoordBlocks.length) return []

  const points = []
  for (const block of blocks) {
    const triples = String(block[1] || '')
      .replace(/\r?\n/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    for (const row of triples) {
      const [lng, lat, alt] = row.split(',').map((x) => String(x || '').trim())
      const point = clampCoordPair(lat, lng, alt)
      if (point) points.push(point)
    }
  }
  if (points.length === 0 && gxCoordBlocks.length) {
    for (const block of gxCoordBlocks) {
      const row = String(block[1] || '').trim()
      if (!row) continue
      const [lng, lat, alt] = row.split(/\s+/).map((x) => String(x || '').trim())
      const point = clampCoordPair(lat, lng, alt)
      if (point) points.push(point)
    }
  }
  return points
}

function parseGpxTrack(content) {
  const xml = decodeXmlEntities(content)
  const points = []

  const trkptBlocks = [...xml.matchAll(/<trkpt[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>([\s\S]*?)<\/trkpt>/gi)]
  for (const match of trkptBlocks) {
    const eleMatch = String(match[3] || '').match(/<ele[^>]*>([^<]+)<\/ele>/i)
    const point = clampCoordPair(match[1], match[2], eleMatch ? eleMatch[1] : undefined)
    if (point) points.push(point)
  }
  if (points.length === 0) {
    const trkptSelfClosed = [...xml.matchAll(/<trkpt[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*\/>/gi)]
    for (const match of trkptSelfClosed) {
      const point = clampCoordPair(match[1], match[2])
      if (point) points.push(point)
    }
  }
  if (points.length > 0) return points

  const rteptBlocks = [...xml.matchAll(/<rtept[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>([\s\S]*?)<\/rtept>/gi)]
  for (const match of rteptBlocks) {
    const eleMatch = String(match[3] || '').match(/<ele[^>]*>([^<]+)<\/ele>/i)
    const point = clampCoordPair(match[1], match[2], eleMatch ? eleMatch[1] : undefined)
    if (point) points.push(point)
  }
  if (points.length === 0) {
    const rteptSelfClosed = [...xml.matchAll(/<rtept[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*\/>/gi)]
    for (const match of rteptSelfClosed) {
      const point = clampCoordPair(match[1], match[2])
      if (point) points.push(point)
    }
  }
  return points
}

function extractFirstImageUrl(text) {
  const source = String(text || '')
  const srcMatch = source.match(/<img[^>]+src=["']([^"']+)["']/i)
  if (srcMatch?.[1]) return srcMatch[1]
  const urlMatch = source.match(/https?:\/\/[^\s"'<>]+\.(png|jpg|jpeg|webp|gif)/i)
  return urlMatch?.[0] || ''
}

function sanitizeWaypointName(value, fallback = '标注点') {
  let text = String(value || '').trim()
  text = text.replace(/^<!\[CDATA\[/i, '').replace(/\]\]>$/i, '').trim()
  text = text.replace(/^[<>\[\]\s"'`]+/, '').replace(/[<>\[\]\s"'`]+$/, '').trim()
  return text || fallback
}

function parseWaypointItemsFromKml(content) {
  const xml = decodeXmlEntities(content)
  const blocks = [...xml.matchAll(/<Placemark[^>]*>([\s\S]*?)<\/Placemark>/gi)]
  if (!blocks.length) return []

  const waypoints = []
  blocks.forEach((match, idx) => {
    const block = String(match[1] || '')
    if (!/<Point[\s\S]*?<\/Point>/i.test(block)) return
    const coordMatch = block.match(/<Point[\s\S]*?<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i)
    if (!coordMatch?.[1]) return
    const firstCoord = String(coordMatch[1] || '')
      .replace(/\r?\n/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)[0]
    if (!firstCoord) return
    const [lng, lat, alt] = firstCoord.split(',').map((x) => String(x || '').trim())
    const point = clampCoordPair(lat, lng, alt)
    if (!point) return

    const name = (block.match(/<name[^>]*>([\s\S]*?)<\/name>/i)?.[1] || `标注点 ${idx + 1}`).trim()
    const description = (block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || '').trim()
    const photoUrl = extractFirstImageUrl(description)
    waypoints.push({
      name,
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description,
      photoUrl
    })
  })

  return waypoints
}

function parseWaypointItemsFromGpx(content) {
  const xml = decodeXmlEntities(content)
  const blocks = [...xml.matchAll(/<wpt[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>([\s\S]*?)<\/wpt>/gi)]
  if (!blocks.length) return []

  const waypoints = []
  blocks.forEach((match, idx) => {
    const body = String(match[3] || '')
    const ele = body.match(/<ele[^>]*>([^<]+)<\/ele>/i)?.[1]
    const point = clampCoordPair(match[1], match[2], ele)
    if (!point) return
    const name = (body.match(/<name[^>]*>([\s\S]*?)<\/name>/i)?.[1] || `标注点 ${idx + 1}`).trim()
    const desc = (body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/i)?.[1] || body.match(/<cmt[^>]*>([\s\S]*?)<\/cmt>/i)?.[1] || '').trim()
    const photoUrl = body.match(/<link[^>]*\bhref="([^"]+)"/i)?.[1] || extractFirstImageUrl(desc)
    waypoints.push({
      name,
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description: desc,
      photoUrl: String(photoUrl || '').trim()
    })
  })
  return waypoints
}

function parseWaypointItemsFromGeoJson(content) {
  const parsed = typeof content === 'string' ? JSON.parse(content) : content
  const features = parsed?.type === 'FeatureCollection' ? parsed.features || [] : parsed?.type === 'Feature' ? [parsed] : []
  if (!features.length) return []

  const waypoints = []
  features.forEach((feature, idx) => {
    if (feature?.geometry?.type !== 'Point') return
    const coords = feature.geometry.coordinates || []
    const point = clampCoordPair(coords?.[1], coords?.[0], coords?.[2])
    if (!point) return
    const props = feature.properties || {}
    const description = String(props.description || props.desc || '')
    waypoints.push({
      name: String(props.name || props.title || `标注点 ${idx + 1}`),
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description,
      photoUrl: String(props.photoUrl || props.image || props.imageUrl || extractFirstImageUrl(description) || '').trim()
    })
  })
  return waypoints
}

function parseWaypointItems(format, content) {
  if (!content) return []
  const mode = String(format || 'text').trim().toLowerCase()
  try {
    if (mode === 'kml') return parseWaypointItemsFromKml(content)
    if (mode === 'gpx') return parseWaypointItemsFromGpx(content)
    if (mode === 'geojson') return parseWaypointItemsFromGeoJson(content)
    if (mode === 'kmz') {
      const text = String(content || '').trim()
      const payload = text.replace(/^data:.*?;base64,/i, '').replace(/\s+/g, '')
      if (!payload) return []
      const kml = extractKmlFromKmzBuffer(Buffer.from(payload, 'base64'))
      return kml ? parseWaypointItemsFromKml(kml) : []
    }
    return []
  } catch (error) {
    return []
  }
}

// 轨迹标注点解析修复版：完整保留原始标注点并保留原名
function sanitizeWaypointName(value, fallback = '未命名') {
  let text = String(value || '').trim()
  text = text.replace(/^<!\[CDATA\[/i, '').replace(/\]\]>$/i, '').trim()
  text = text.replace(/^[<>\[\]\s"'`]+/, '').replace(/[<>\[\]\s"'`]+$/, '').trim()
  return text || fallback
}

function parseWaypointItemsFromKml(content) {
  const xml = decodeXmlEntities(content)
  const blocks = [...xml.matchAll(/<Placemark[^>]*>([\s\S]*?)<\/Placemark>/gi)]
  if (!blocks.length) return []

  const waypoints = []
  blocks.forEach((match) => {
    const block = String(match[1] || '')
    if (!/<Point[\s\S]*?<\/Point>/i.test(block)) return
    const coordMatch = block.match(/<Point[\s\S]*?<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i)
    if (!coordMatch?.[1]) return
    const firstCoord = String(coordMatch[1] || '')
      .replace(/\r?\n/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)[0]
    if (!firstCoord) return
    const [lng, lat, alt] = firstCoord.split(',').map((x) => String(x || '').trim())
    const point = clampCoordPair(lat, lng, alt)
    if (!point) return

    const name = sanitizeWaypointName(block.match(/<name[^>]*>([\s\S]*?)<\/name>/i)?.[1], '未命名')
    const description = String(block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || '').trim()
    const photoUrl = extractFirstImageUrl(description)
    waypoints.push({
      name,
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description,
      photoUrl
    })
  })
  return waypoints
}

function parseWaypointItemsFromGpx(content) {
  const xml = decodeXmlEntities(content)
  const blocks = [
    ...xml.matchAll(/<wpt[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>([\s\S]*?)<\/wpt>/gi),
    ...xml.matchAll(/<rtept[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>([\s\S]*?)<\/rtept>/gi)
  ]
  if (!blocks.length) return []

  const waypoints = []
  blocks.forEach((match) => {
    const body = String(match[3] || '')
    const ele = body.match(/<ele[^>]*>([^<]+)<\/ele>/i)?.[1]
    const point = clampCoordPair(match[1], match[2], ele)
    if (!point) return
    const name = sanitizeWaypointName(body.match(/<name[^>]*>([\s\S]*?)<\/name>/i)?.[1], '未命名')
    const desc = String(body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/i)?.[1] || body.match(/<cmt[^>]*>([\s\S]*?)<\/cmt>/i)?.[1] || '').trim()
    const photoUrl = body.match(/<link[^>]*\bhref="([^"]+)"/i)?.[1] || extractFirstImageUrl(desc)
    waypoints.push({
      name,
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description: desc,
      photoUrl: String(photoUrl || '').trim()
    })
  })
  return waypoints
}

function parseWaypointItemsFromGeoJson(content) {
  const parsed = typeof content === 'string' ? JSON.parse(content) : content
  const features = parsed?.type === 'FeatureCollection' ? parsed.features || [] : parsed?.type === 'Feature' ? [parsed] : []
  if (!features.length) return []

  const waypoints = []
  features.forEach((feature) => {
    if (feature?.geometry?.type !== 'Point') return
    const coords = feature.geometry.coordinates || []
    const point = clampCoordPair(coords?.[1], coords?.[0], coords?.[2])
    if (!point) return
    const props = feature.properties || {}
    const description = String(props.description || props.desc || '')
    waypoints.push({
      name: sanitizeWaypointName(props.name || props.title, '未命名'),
      latitude: point.latitude,
      longitude: point.longitude,
      altitude: point.altitude,
      description,
      photoUrl: String(props.photoUrl || props.image || props.imageUrl || extractFirstImageUrl(description) || '').trim()
    })
  })
  return waypoints
}

function haversineDistance(pointA, pointB) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371000
  const lat1 = Number(pointA?.latitude)
  const lng1 = Number(pointA?.longitude)
  const lat2 = Number(pointB?.latitude)
  const lng2 = Number(pointB?.longitude)
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return 0
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const p1 = toRad(lat1)
  const p2 = toRad(lat2)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

function buildCumulativeDistance(points) {
  const list = Array.isArray(points) ? points : []
  if (!list.length) return []
  const cumulative = [0]
  for (let i = 1; i < list.length; i += 1) {
    cumulative[i] = cumulative[i - 1] + haversineDistance(list[i - 1], list[i])
  }
  return cumulative
}

function findNearestTrackIndex(trackPoints, waypoint) {
  const list = Array.isArray(trackPoints) ? trackPoints : []
  if (!list.length) return -1
  let nearestIndex = 0
  let nearestDistance = Number.POSITIVE_INFINITY
  for (let i = 0; i < list.length; i += 1) {
    const distance = haversineDistance(list[i], waypoint)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestIndex = i
    }
  }
  return nearestIndex
}

function enrichWaypointItems(trackPoints, waypointItems) {
  const track = Array.isArray(trackPoints) ? trackPoints : []
  const waypoints = Array.isArray(waypointItems) ? waypointItems : []
  if (!track.length || !waypoints.length) return []
  const cumulative = buildCumulativeDistance(track)
  const totalMeters = Number(cumulative[cumulative.length - 1] || 0)

  return waypoints
    .map((item, idx) => {
      const nearestIndex = findNearestTrackIndex(track, item)
      if (nearestIndex < 0) return null
      const fromStartM = Number(cumulative[nearestIndex] || 0)
      const remainM = Math.max(totalMeters - fromStartM, 0)
      const progress = totalMeters > 0 ? (fromStartM / totalMeters) * 100 : 0
      const remaining = Math.max(100 - progress, 0)
      return {
        id: Number(item.id || idx + 1),
        name: String(item.name || `标注点 ${idx + 1}`).trim(),
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        altitude: Number.isFinite(Number(item.altitude)) ? Number(item.altitude) : null,
        photoUrl: String(item.photoUrl || '').trim(),
        description: String(item.description || '').trim(),
        nearestTrackIndex: nearestIndex,
        distanceFromStartKm: Number((fromStartM / 1000).toFixed(2)),
        distanceToEndKm: Number((remainM / 1000).toFixed(2)),
        progressPercent: Number(progress.toFixed(1)),
        remainingPercent: Number(remaining.toFixed(1))
      }
    })
    .filter(Boolean)
}

function extractKmlFromKmzBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 30) return ''
  let offset = 0

  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset)
    if (signature !== 0x04034b50) {
      offset += 1
      continue
    }

    const flags = buffer.readUInt16LE(offset + 6)
    const method = buffer.readUInt16LE(offset + 8)
    const compressedSize = buffer.readUInt32LE(offset + 18)
    const fileNameLen = buffer.readUInt16LE(offset + 26)
    const extraLen = buffer.readUInt16LE(offset + 28)
    const nameStart = offset + 30
    const nameEnd = nameStart + fileNameLen
    const dataStart = nameEnd + extraLen
    if (dataStart > buffer.length) break

    const filename = buffer.slice(nameStart, nameEnd).toString('utf8').toLowerCase()
    if (flags & 0x08) {
      offset = dataStart + Math.max(compressedSize, 0)
      continue
    }

    const dataEnd = dataStart + compressedSize
    if (dataEnd > buffer.length) break

    if (filename.endsWith('.kml')) {
      const compressed = buffer.slice(dataStart, dataEnd)
      if (method === 0) return compressed.toString('utf8')
      if (method === 8) return zlib.inflateRawSync(compressed).toString('utf8')
      throw new Error(`KMZ compression method ${method} is not supported`)
    }
    offset = dataEnd
  }

  return ''
}

function parseKmzTrack(content) {
  const text = String(content || '').trim()
  if (!text) return []
  if (text.startsWith('<')) return parseKmlTrack(text)

  const base64Payload = text.replace(/^data:.*?;base64,/i, '').replace(/\s+/g, '')
  const buffer = Buffer.from(base64Payload, 'base64')
  const kml = extractKmlFromKmzBuffer(buffer)
  if (!kml) return []
  return parseKmlTrack(kml)
}

function parseTrackPoints(format, content) {
  if (!content) return []
  const mode = String(format || 'text').trim().toLowerCase()

  if (mode === 'geojson') return parseGeoJsonTrack(content)
  if (mode === 'kml') return parseKmlTrack(content)
  if (mode === 'gpx') return parseGpxTrack(content)
  if (mode === 'kmz') return parseKmzTrack(content)
  return parseTextTrack(content)
}

// 一键填充精选路线模板（用于初始化展示数据）
function curatedRouteTemplates() {
  return [
    {
      name: '乌孙古道经典线',
      city: '伊犁',
      region: '新疆 伊犁-阿克苏',
      difficulty: '挑战',
      distanceKm: 118,
      durationHours: 92,
      ascentM: 4150,
      maxAltitudeM: 3890,
      status: '已发布',
      downloads: 980,
      favorites: 760,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 42,
      tags: ['长线穿越', '雪山牧场', '重装', '河谷营地'],
      coverColor: 'linear-gradient(135deg,#6e92a8 0%,#355265 52%,#d3e2ea 100%)',
      description: '新疆经典多日重装线路，河谷、雪山和草甸交替，补给和天气窗口需要提前规划。',
      trackPoints: [
        { latitude: 42.7831, longitude: 82.9934 },
        { latitude: 42.7565, longitude: 83.0262 },
        { latitude: 42.7318, longitude: 83.0527 },
        { latitude: 42.7042, longitude: 83.0819 },
        { latitude: 42.671, longitude: 83.1144 }
      ]
    },
    {
      name: '天山南北线穿越',
      city: '昌吉',
      region: '新疆 昌吉-巴州',
      difficulty: '挑战',
      distanceKm: 96,
      durationHours: 80,
      ascentM: 3510,
      maxAltitudeM: 4180,
      status: '已发布',
      downloads: 786,
      favorites: 604,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 36,
      tags: ['天山垭口', '高海拔', '多日线路'],
      coverColor: 'linear-gradient(135deg,#86a9bb 0%,#44667b 50%,#dbe8ef 100%)',
      description: '天山南北坡跨区域线路，节奏均衡但海拔变化明显，适合高海拔经验队伍。',
      trackPoints: [
        { latitude: 43.401, longitude: 86.955 },
        { latitude: 43.372, longitude: 86.996 },
        { latitude: 43.344, longitude: 87.028 },
        { latitude: 43.321, longitude: 87.066 },
        { latitude: 43.296, longitude: 87.099 }
      ]
    },
    {
      name: '四姑娘山长坪沟-毕棚沟',
      city: '阿坝',
      region: '四川 阿坝州',
      difficulty: '挑战',
      distanceKm: 54,
      durationHours: 44,
      ascentM: 2760,
      maxAltitudeM: 4680,
      status: '已发布',
      downloads: 702,
      favorites: 529,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 28,
      tags: ['高海拔', '经典穿越', '冰川地貌'],
      coverColor: 'linear-gradient(135deg,#8da2b7 0%,#4f6479 50%,#dce5ed 100%)',
      description: '经典川西高海拔穿越，风景集中，前后段坡度变化明显。',
      trackPoints: [
        { latitude: 31.105, longitude: 102.924 },
        { latitude: 31.126, longitude: 102.957 },
        { latitude: 31.149, longitude: 102.989 },
        { latitude: 31.172, longitude: 103.016 },
        { latitude: 31.198, longitude: 103.039 }
      ]
    },
    {
      name: '格聂南线环穿',
      city: '甘孜',
      region: '四川 甘孜州',
      difficulty: '挑战',
      distanceKm: 78,
      durationHours: 65,
      ascentM: 3950,
      maxAltitudeM: 4980,
      status: '已发布',
      downloads: 520,
      favorites: 381,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 33,
      tags: ['雪山大环', '高原草甸', '重装穿越'],
      coverColor: 'linear-gradient(135deg,#949874 0%,#5f6448 50%,#e1e3d0 100%)',
      description: '格聂核心视野线路，地形变化丰富，适合多日重装进阶队伍。',
      trackPoints: [
        { latitude: 29.676, longitude: 99.651 },
        { latitude: 29.651, longitude: 99.694 },
        { latitude: 29.626, longitude: 99.731 },
        { latitude: 29.603, longitude: 99.769 },
        { latitude: 29.581, longitude: 99.807 }
      ]
    },
    {
      name: '稻城亚丁大转山',
      city: '甘孜',
      region: '四川 甘孜州',
      difficulty: '中等',
      distanceKm: 43,
      durationHours: 35,
      ascentM: 2140,
      maxAltitudeM: 4720,
      status: '已发布',
      downloads: 745,
      favorites: 612,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 26,
      tags: ['高原风景', '冰湖', '连续爬升'],
      coverColor: 'linear-gradient(135deg,#82a188 0%,#3f6352 48%,#d4e7db 100%)',
      description: '围绕亚丁核心山体的高原线路，风景强度高，适合有一定经验的队伍。',
      trackPoints: [
        { latitude: 28.422, longitude: 100.296 },
        { latitude: 28.399, longitude: 100.334 },
        { latitude: 28.377, longitude: 100.366 },
        { latitude: 28.353, longitude: 100.392 },
        { latitude: 28.331, longitude: 100.421 }
      ]
    },
    {
      name: '武夷山大环线',
      city: '南平',
      region: '福建 南平',
      difficulty: '中等',
      distanceKm: 37,
      durationHours: 21,
      ascentM: 1560,
      maxAltitudeM: 1730,
      status: '已发布',
      downloads: 566,
      favorites: 402,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 22,
      tags: ['福建经典', '丹霞地貌', '林道环线'],
      coverColor: 'linear-gradient(135deg,#88ad79 0%,#4e7340 48%,#dcead3 100%)',
      description: '福建标志性山地环线，路线完整，地形变化均衡。',
      trackPoints: [
        { latitude: 27.706, longitude: 117.97 },
        { latitude: 27.69, longitude: 118.002 },
        { latitude: 27.676, longitude: 118.032 },
        { latitude: 27.661, longitude: 118.058 },
        { latitude: 27.648, longitude: 118.083 }
      ]
    },
    {
      name: '黄连盂环线',
      city: '福州',
      region: '福建 福州',
      difficulty: '中等',
      distanceKm: 20,
      durationHours: 8.8,
      ascentM: 1120,
      maxAltitudeM: 1390,
      status: '已发布',
      downloads: 412,
      favorites: 298,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 18,
      tags: ['福建山野', '一日长线', '林道较多'],
      coverColor: 'linear-gradient(135deg,#9cb690 0%,#5f7a57 46%,#e2ecd9 100%)',
      description: '福州周边高频徒步线，适合周末训练和体能拉练。',
      trackPoints: [
        { latitude: 26.286, longitude: 119.203 },
        { latitude: 26.275, longitude: 119.229 },
        { latitude: 26.263, longitude: 119.254 },
        { latitude: 26.248, longitude: 119.274 },
        { latitude: 26.236, longitude: 119.297 }
      ]
    },
    {
      name: '石谷解连穿',
      city: '泉州',
      region: '福建 泉州',
      difficulty: '中等',
      distanceKm: 25,
      durationHours: 10.2,
      ascentM: 1360,
      maxAltitudeM: 1640,
      status: '已发布',
      downloads: 368,
      favorites: 251,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 19,
      tags: ['古道连穿', '中高强度', '周末长线'],
      coverColor: 'linear-gradient(135deg,#a3a996 0%,#666d5b 46%,#e6e9e0 100%)',
      description: '泉州经典古道串联线路，连续上下坡，强度偏中高。',
      trackPoints: [
        { latitude: 25.068, longitude: 118.591 },
        { latitude: 25.056, longitude: 118.623 },
        { latitude: 25.043, longitude: 118.651 },
        { latitude: 25.029, longitude: 118.678 },
        { latitude: 25.017, longitude: 118.704 }
      ]
    },
    {
      name: '麦理浩径全线',
      city: '香港',
      region: '香港 新界',
      difficulty: '挑战',
      distanceKm: 100,
      durationHours: 72,
      ascentM: 5200,
      maxAltitudeM: 957,
      status: '已发布',
      downloads: 830,
      favorites: 640,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 40,
      tags: ['香港经典', '分段完走', '海岸山脊'],
      coverColor: 'linear-gradient(135deg,#7fa5b0 0%,#3f6976 50%,#d4e5ea 100%)',
      description: '香港最经典的长线之一，分段友好，交通补给成熟。',
      trackPoints: [
        { latitude: 22.404, longitude: 114.316 },
        { latitude: 22.394, longitude: 114.339 },
        { latitude: 22.384, longitude: 114.36 },
        { latitude: 22.372, longitude: 114.381 },
        { latitude: 22.361, longitude: 114.401 }
      ]
    },
    {
      name: '漓江徒步阳朔段',
      city: '桂林',
      region: '广西 桂林',
      difficulty: '新手',
      distanceKm: 22,
      durationHours: 7,
      ascentM: 320,
      maxAltitudeM: 420,
      status: '已发布',
      downloads: 690,
      favorites: 506,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 20,
      tags: ['山水线', '新手友好', '摄影线路'],
      coverColor: 'linear-gradient(135deg,#93c0a1 0%,#4f8461 48%,#dff0e3 100%)',
      description: '山水村道结合的轻强度徒步，适合慢节奏体验和拍摄。',
      trackPoints: [
        { latitude: 24.786, longitude: 110.468 },
        { latitude: 24.771, longitude: 110.492 },
        { latitude: 24.754, longitude: 110.515 },
        { latitude: 24.739, longitude: 110.537 },
        { latitude: 24.724, longitude: 110.559 }
      ]
    },
    {
      name: '龙养天坑穿越',
      city: '河池',
      region: '广西 河池',
      difficulty: '挑战',
      distanceKm: 29,
      durationHours: 10.8,
      ascentM: 1480,
      maxAltitudeM: 1670,
      status: '草稿',
      downloads: 198,
      favorites: 132,
      author: '精选线路库',
      source: 'public_curated',
      waypoints: 23,
      tags: ['天坑地貌', '喀斯特', '探线'],
      coverColor: 'linear-gradient(135deg,#8ba0a3 0%,#4f6467 46%,#d8e1e2 100%)',
      description: '喀斯特地貌为主的探线型路线，复杂路段较多，建议结伴。',
      trackPoints: [
        { latitude: 24.602, longitude: 107.752 },
        { latitude: 24.586, longitude: 107.777 },
        { latitude: 24.571, longitude: 107.801 },
        { latitude: 24.557, longitude: 107.826 },
        { latitude: 24.543, longitude: 107.849 }
      ]
    }
  ]
}

// 首页统计与轮播图接口
router.get('/summary', async (req, res) => {
  const cached = await getJson(CACHE_KEYS.summary)
  if (cached) return res.json({ success: true, summary: cached })

  const summary = await getHikingSummary()
  await setJson(CACHE_KEYS.summary, summary, 60)
  res.json({ success: true, summary })
})

router.get('/banners', async (req, res) => {
  const cached = await getJson(CACHE_KEYS.banners)
  if (cached) return res.json({ success: true, banners: cached })

  const banners = await getBanners()
  await setJson(CACHE_KEYS.banners, banners, 60)
  res.json({ success: true, banners })
})

router.get('/banners/:id', async (req, res) => {
  const banner = await getBannerById(Number(req.params.id))
  if (!banner) return res.status(404).json({ success: false, message: '未找到轮播图' })
  res.json({ success: true, banner })
})

router.post('/banners', async (req, res) => {
  const banner = await createBanner(req.body)
  await clearHikingCache()
  res.status(201).json({ success: true, banner })
})

router.put('/banners/:id', async (req, res) => {
  const id = Number(req.params.id)
  const banner = await updateBanner(id, req.body)
  if (!banner) return res.status(404).json({ success: false, message: '未找到轮播图' })
  await clearHikingCache()
  res.json({ success: true, banner })
})

router.delete('/banners/:id', async (req, res) => {
  const id = Number(req.params.id)
  const banner = await deleteBanner(id)
  if (!banner) return res.status(404).json({ success: false, message: '未找到轮播图' })
  await clearHikingCache()
  res.json({ success: true, banner })
})

// 活动管理接口（含用户投稿审核字段）
router.get('/activities', async (req, res) => {
  const cached = await getJson(CACHE_KEYS.activities)
  if (cached) return res.json({ success: true, activities: applyActivityFilters(cached, req.query) })

  const activities = await getActivities()
  await setJson(CACHE_KEYS.activities, activities, 60)
  res.json({ success: true, activities: applyActivityFilters(activities, req.query) })
})

router.post('/activities', async (req, res) => {
  const source = normalizeRouteSource(req.body?.source)
  const defaultReviewStatus = source === 'user' ? '待审核' : '已通过'
  const reviewStatus = normalizeReviewStatus(req.body?.reviewStatus || defaultReviewStatus)
  const payload = {
    ...req.body,
    source,
    reviewStatus,
    userId: Number(req.body?.userId || 0) || null
  }
  const activity = await createActivity(payload)
  await clearHikingCache()
  res.status(201).json({ success: true, activity })
})

router.get('/activities/:id', async (req, res) => {
  const activity = await getActivityById(Number(req.params.id))
  if (!activity) return res.status(404).json({ success: false, message: '未找到活动' })
  res.json({ success: true, activity })
})

router.put('/activities/:id', async (req, res) => {
  const id = Number(req.params.id)
  const activity = await updateActivity(id, req.body)
  if (!activity) return res.status(404).json({ success: false, message: '未找到活动' })
  await clearHikingCache()
  res.json({ success: true, activity })
})

router.delete('/activities/:id', async (req, res) => {
  const id = Number(req.params.id)
  const activity = await deleteActivity(id)
  if (!activity) return res.status(404).json({ success: false, message: '未找到活动' })
  await clearHikingCache()
  res.json({ success: true, activity })
})

// 路线管理接口（含公开过滤、审核、状态流转、轨迹导入）
router.get('/routes', async (req, res) => {
  const cached = await getJson(CACHE_KEYS.routes)
  if (cached) return res.json({ success: true, routes: applyRouteFilters(cached, req.query) })

  const routes = await getRoutes()
  await setJson(CACHE_KEYS.routes, routes, 60)
  res.json({ success: true, routes: applyRouteFilters(routes, req.query) })
})

router.post('/routes/seed-curated', async (req, res) => {
  const templates = curatedRouteTemplates()
  const existing = await getRoutes()
  const existingNames = new Set(existing.map((item) => String(item.name || '')))

  const created = []
  for (const tpl of templates) {
    if (existingNames.has(tpl.name)) continue
    const route = await createRoute(tpl)
    created.push(route)
  }

  await clearHikingCache()
  res.json({
    success: true,
    createdCount: created.length,
    message: created.length ? `已新增 ${created.length} 条精选路线` : '精选路线已存在，无需重复导入',
    routes: created
  })
})

router.get('/routes/:id', async (req, res) => {
  const route = await getRouteById(Number(req.params.id))
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  res.json({ success: true, route })
})

router.post('/routes', async (req, res, next) => {
  try {
    const source = normalizeRouteSource(req.body?.source)
    const defaultReviewStatus = source === 'user' ? '待审核' : '已通过'
    const reviewStatus = normalizeReviewStatus(req.body?.reviewStatus || defaultReviewStatus)
    const status = source === 'user' ? '草稿' : normalizeRouteStatusSafe(req.body?.status || '已发布')
    const payload = {
      ...req.body,
      galleryImages: normalizeGalleryImages(req.body?.galleryImages),
      source,
      reviewStatus,
      status,
      userId: Number(req.body?.userId || 0) || null
    }
    const route = await createRoute(payload)
    await clearHikingCache()
    return res.status(201).json({ success: true, route })
  } catch (error) {
    return next(error)
  }
})

router.post('/routes-legacy-create', async (req, res) => {
  const payload = {
    ...req.body,
    source: req.body?.source || 'admin',
    reviewStatus: req.body?.reviewStatus || (req.body?.source === 'user' ? '待审核' : '已通过')
  }
  const route = await createRoute(payload)
  await clearHikingCache()
  res.status(201).json({ success: true, route })
})

router.post('/routes/:id/track-import', async (req, res) => {
  const id = Number(req.params.id)
  const route = await getRouteById(id)
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })

  try {
    const points = parseTrackPoints(req.body?.format, req.body?.content)
    if (!points.length) return res.status(400).json({ success: false, message: '轨迹解析失败，请检查格式' })

    const parsedWaypointItems = parseWaypointItems(req.body?.format, req.body?.content)
    const clientWaypointItems = Array.isArray(req.body?.waypointItems) ? req.body.waypointItems : []
    const mergedWaypointItems = [...clientWaypointItems, ...parsedWaypointItems]
    const waypointItems = enrichWaypointItems(points, mergedWaypointItems)

    const nextTrackVersion = Number(route.trackVersion || 0) + 1
    const updated = await updateRoute(id, {
      trackPoints: points,
      waypoints: points.length,
      waypointItems,
      trackSource: req.body?.sourceName || '手动导入',
      trackImportedAt: new Date().toISOString(),
      trackFormat: String(req.body?.format || 'text').toLowerCase(),
      trackVersion: nextTrackVersion
    })
    await clearHikingCache()
    res.json({
      success: true,
      route: updated,
      importedPoints: points.length,
      importedWaypoints: waypointItems.length,
      trackVersion: nextTrackVersion,
      warning: points.length < 5 ? '解析到的轨迹点过少，请检查源文件是否为完整轨迹（建议 GPX/KML 轨迹文件）' : ''
    })
  } catch (error) {
    res.status(400).json({ success: false, message: '轨迹解析失败，请检查输入内容' })
  }
})

router.put('/routes/:id', async (req, res) => {
  const id = Number(req.params.id)
  const source = normalizeRouteSource(req.body?.source)
  const reviewStatus = req.body?.reviewStatus ? normalizeReviewStatus(req.body.reviewStatus) : undefined
  const nextPayload = { ...req.body, galleryImages: normalizeGalleryImages(req.body?.galleryImages) }
  if (nextPayload.status) nextPayload.status = normalizeRouteStatusSafe(nextPayload.status)
  if (reviewStatus) nextPayload.reviewStatus = reviewStatus
  if (source === 'user' && !reviewStatus && !req.body?.status) {
    nextPayload.reviewStatus = '待审核'
    nextPayload.status = '草稿'
  }
  const route = await updateRoute(id, nextPayload)
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  await clearHikingCache()
  return res.json({ success: true, route })
})

// 兼容旧版管理端接口（保留）
router.put('/routes-legacy/:id', async (req, res) => {
  const id = Number(req.params.id)
  const route = await updateRoute(id, req.body)
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  await clearHikingCache()
  res.json({ success: true, route })
})

router.patch('/routes/:id/status', async (req, res) => {
  const id = Number(req.params.id)
  const status = normalizeRouteStatusSafe(req.body.status)
  if (!['已发布', '草稿'].includes(status)) {
    return res.status(400).json({ success: false, message: '不支持的状态值' })
  }
  const current = await getRouteById(id)
  if (!current) return res.status(404).json({ success: false, message: '未找到路线' })
  if (status === '已发布' && normalizeReviewStatus(current.reviewStatus) !== '已通过') {
    return res.status(400).json({ success: false, message: '该路线尚未审核通过，不能发布' })
  }
  const route = await updateRoute(id, { status })
  await clearHikingCache()
  return res.json({ success: true, route })
})

router.patch('/routes/:id/review', async (req, res) => {
  const id = Number(req.params.id)
  const reviewStatus = normalizeReviewStatus(req.body?.reviewStatus)
  if (!['待审核', '已通过', '已驳回'].includes(reviewStatus)) {
    return res.status(400).json({ success: false, message: '不支持的审核状态' })
  }
  const payload = { reviewStatus }
  if (reviewStatus === '已通过') payload.status = '已发布'
  if (reviewStatus === '已驳回') payload.status = '草稿'
  const route = await updateRoute(id, payload)
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  await clearHikingCache()
  return res.json({ success: true, route })
})

router.patch('/routes-legacy/:id/status', async (req, res) => {
  const id = Number(req.params.id)
  const status = normalizeRouteStatus(req.body.status)
  if (!['已发布', '草稿'].includes(status)) {
    return res.status(400).json({ success: false, message: '不支持的状态值' })
  }
  const route = await updateRoute(id, { status })
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  await clearHikingCache()
  res.json({ success: true, route })
})

// 删除路线
router.delete('/routes/:id', async (req, res) => {
  const id = Number(req.params.id)
  const route = await deleteRoute(id)
  if (!route) return res.status(404).json({ success: false, message: '未找到路线' })
  await clearHikingCache()
  res.json({ success: true, route })
})

module.exports = router
