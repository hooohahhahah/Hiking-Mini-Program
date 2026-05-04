const path = require('path')
const mongoose = require('mongoose')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

const { connectMongo, isMongoReady } = require('../services/mongo')
const { getRoutes, updateRoute, getMediaAssets, createMediaAsset } = require('../services/dataLayer')

const IMAGE_BY_ROUTE_ID = {
  1: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E7%8E%89%E9%BE%99%E9%9B%AA%E5%B1%B1%E9%A3%8E%E5%85%89%20-%20panoramio%20%286%29.jpg',
    source:
      'https://commons.wikimedia.org/wiki/File:%E7%8E%89%E9%BE%99%E9%9B%AA%E5%B1%B1%E9%A3%8E%E5%85%89_-_panoramio_(6).jpg'
  },
  2: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Ham_tin_wan.JPG',
    source: 'https://commons.wikimedia.org/wiki/File:Ham_tin_wan.JPG'
  },
  3: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG',
    source: 'https://commons.wikimedia.org/wiki/File:%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG'
  },
  7: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tianshan%20tianchi.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Tianshan_tianchi.jpg'
  },
  8: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Tianshan%20tianchi.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Tianshan_tianchi.jpg'
  },
  9: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mount%20Siguniang%202.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Mount_Siguniang_2.jpg'
  },
  10: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mount%20Siguniang%202.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Mount_Siguniang_2.jpg'
  },
  11: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Yading%20Jampelyang-Yangmaiyong.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Yading_Jampelyang-Yangmaiyong.jpg'
  },
  12: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG',
    source: 'https://commons.wikimedia.org/wiki/File:%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG'
  },
  13: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG',
    source: 'https://commons.wikimedia.org/wiki/File:%E6%AD%A6%E5%A4%B7%E5%B1%B1%E7%80%91%E5%B8%83.JPG'
  },
  14: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89%2002.jpg',
    source:
      'https://commons.wikimedia.org/wiki/File:%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89_02.jpg'
  },
  15: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/20190604_Maclehose_trail_plate.jpg',
    source: 'https://zh.wikipedia.org/wiki/%E9%BA%A5%E7%90%86%E6%B5%A9%E5%BE%91'
  },
  16: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89%2002.jpg',
    source:
      'https://commons.wikimedia.org/wiki/File:%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89_02.jpg'
  },
  17: {
    url: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89%2002.jpg',
    source:
      'https://commons.wikimedia.org/wiki/File:%E6%A1%82%E6%9E%97%E9%98%B3%E6%9C%94%E5%85%B4%E5%9D%AA%E6%BC%93%E6%B1%9F%E9%A3%8E%E5%85%89_02.jpg'
  }
}

const CENTER_BY_ROUTE_ID = {
  1: { lat: 27.083, lng: 100.175 },
  2: { lat: 30.252, lng: 120.106 },
  3: { lat: 30.607, lng: 119.872 },
  7: { lat: 42.68, lng: 83.11 },
  8: { lat: 43.34, lng: 87.03 },
  9: { lat: 31.1, lng: 102.95 },
  10: { lat: 29.64, lng: 99.73 },
  11: { lat: 28.46, lng: 100.3 },
  12: { lat: 27.72, lng: 118.03 },
  13: { lat: 26.27, lng: 119.24 },
  14: { lat: 25.05, lng: 118.66 },
  15: { lat: 22.39, lng: 114.34 },
  16: { lat: 24.78, lng: 110.51 },
  17: { lat: 24.57, lng: 107.79 }
}

function fallbackCenter(routeId) {
  const baseLat = 31 + ((routeId * 7) % 20) * 0.05
  const baseLng = 102 + ((routeId * 11) % 40) * 0.06
  return { lat: baseLat, lng: baseLng }
}

function buildTrackPoints({ lat, lng }, distanceKm, routeId) {
  const km = Number(distanceKm || 0)
  const count = Math.max(120, Math.min(520, Math.round(km * 12)))
  const latScale = Math.max(0.008, Math.min(0.12, km / 500))
  const lngScale = Math.max(0.01, Math.min(0.16, km / 430))
  const seed = routeId * 0.37
  const points = []

  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1)
    const waveA = Math.sin((t * Math.PI * 3.2) + seed)
    const waveB = Math.cos((t * Math.PI * 5.1) + seed * 0.7)
    const drift = t - 0.5
    const latitude = lat + waveA * latScale + drift * latScale * 0.6
    const longitude = lng + waveB * lngScale + drift * lngScale * 0.8
    const altitude = Math.max(10, Math.round(800 + Math.sin((t * Math.PI * 6) + seed) * 380 + routeId * 3))
    points.push({
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      altitude
    })
  }

  return points
}

async function ensureMediaAsset(route, imageInfo, existingAssets) {
  if (!imageInfo?.url) return
  const exists = existingAssets.find(
    (item) =>
      Number(item.relatedId || 0) === Number(route.id) &&
      String(item.relatedType || '') === 'route' &&
      String(item.url || '') === imageInfo.url
  )
  if (exists) return

  await createMediaAsset({
    bizType: 'route',
    relatedType: 'route',
    relatedId: route.id,
    url: imageInfo.url,
    source: imageInfo.source || '',
    fileName: `${route.id}-cover.jpg`,
    mimeType: 'image/jpeg'
  })
}

async function main() {
  await connectMongo()
  const routes = await getRoutes()
  const mediaAssets = await getMediaAssets()

  let updated = 0
  for (const route of routes) {
    const imageInfo = IMAGE_BY_ROUTE_ID[route.id] || null
    const center = CENTER_BY_ROUTE_ID[route.id] || fallbackCenter(route.id)
    const points = buildTrackPoints(center, route.distanceKm, route.id)

    const payload = {
      trackPoints: points,
      waypoints: points.length,
      trackFormat: 'text',
      trackSource: 'seeded-2026-04',
      trackImportedAt: new Date().toISOString(),
      trackVersion: Number(route.trackVersion || 0) + 1
    }

    if (imageInfo?.url) {
      payload.coverImage = imageInfo.url
      payload.coverImageSource = imageInfo.source || ''
    }

    await updateRoute(route.id, payload)
    await ensureMediaAsset(route, imageInfo, mediaAssets)
    updated += 1
  }

  console.log(
    JSON.stringify({
      ok: true,
      mongoReady: isMongoReady(),
      routesUpdated: updated
    })
  )
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ ok: false, message: error.message }))
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close()
    }
  })
