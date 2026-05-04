const express = require('express')
const {
  getTracks,
  getTrackById,
  createTrack,
  updateTrack,
  deleteTrack,
  getRoutes
} = require('../services/dataLayer')
const { getJson, setJson, delKeys } = require('../services/cache')

const router = express.Router()

// 轨迹模块缓存键
const CACHE_KEYS = {
  list: 'track:list'
}

function detailKey(id) {
  return `track:detail:${id}`
}

// 轨迹与路线名关联，方便管理端直观看到归属路线
async function enrichTrack(track) {
  const routes = await getRoutes()
  return {
    ...track,
    routeName: routes.find((route) => route.id === track.routeId)?.name || '未关联路线'
  }
}

// 轨迹列表
router.get('/list', async (req, res) => {
  const cached = await getJson(CACHE_KEYS.list)
  if (cached) return res.json({ success: true, tracks: cached })

  const tracks = await getTracks()
  const result = await Promise.all(tracks.map((item) => enrichTrack(item)))
  await setJson(CACHE_KEYS.list, result, 60)
  res.json({ success: true, tracks: result })
})

// 轨迹详情
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const key = detailKey(id)
  const cached = await getJson(key)
  if (cached) return res.json({ success: true, track: cached })

  const track = await getTrackById(id)
  if (!track) {
    return res.status(404).json({ success: false, message: '未找到轨迹' })
  }

  const result = await enrichTrack(track)
  await setJson(key, result, 60)
  res.json({ success: true, track: result })
})

// 新增轨迹
router.post('/', async (req, res) => {
  const track = await createTrack(req.body)
  await delKeys([CACHE_KEYS.list])
  res.status(201).json({ success: true, track: await enrichTrack(track) })
})

// 兼容旧版保存接口
router.post('/save', async (req, res) => {
  const track = await createTrack(req.body)
  await delKeys([CACHE_KEYS.list])
  res.status(201).json({ success: true, track: await enrichTrack(track) })
})

// 更新轨迹
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const track = await updateTrack(id, req.body)
  if (!track) {
    return res.status(404).json({ success: false, message: '未找到轨迹' })
  }
  await delKeys([CACHE_KEYS.list, detailKey(id)])
  res.json({ success: true, track: await enrichTrack(track) })
})

// 删除轨迹
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const track = await deleteTrack(id)
  if (!track) {
    return res.status(404).json({ success: false, message: '未找到轨迹' })
  }
  await delKeys([CACHE_KEYS.list, detailKey(id)])
  res.json({ success: true, track: await enrichTrack(track) })
})

module.exports = router
