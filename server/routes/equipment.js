const express = require('express')
const {
  getEquipments,
  getEquipmentById,
  updateEquipment,
  createEquipment,
  deleteEquipment
} = require('../services/dataLayer')
const { getJson, setJson, delKeys } = require('../services/cache')

const router = express.Router()

// 装备模块缓存键
const CACHE_KEYS = {
  list: 'equipment:list'
}

function detailKey(id) {
  return `equipment:detail:${id}`
}

function getUserNameFromReq(req) {
  const queryName = String(req.query?.userName || '').trim()
  const bodyName = String(req.body?.userName || '').trim()
  const headerName = String(req.headers?.['x-user-name'] || '').trim()
  return queryName || bodyName || headerName || ''
}

function listKey(userName) {
  return userName ? `${CACHE_KEYS.list}:${userName}` : CACHE_KEYS.list
}

// 装备列表（按用户隔离）
router.get('/list', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const key = listKey(userName)
  const cached = userName ? null : await getJson(key)
  if (cached) return res.json({ success: true, equipments: cached })

  const equipments = await getEquipments()
  const filtered = userName ? equipments.filter((item) => String(item.userName || '') === userName) : equipments
  if (!userName) await setJson(key, filtered, 60)
  res.json({ success: true, equipments: filtered })
})

// 装备详情
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const key = detailKey(id)
  const cached = await getJson(key)
  if (cached) {
    if (userName && String(cached.userName || '') !== userName) {
      return res.status(404).json({ success: false, message: '未找到装备' })
    }
    return res.json({ success: true, equipment: cached })
  }

  const equipment = await getEquipmentById(id)
  if (!equipment || (userName && String(equipment.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到装备' })
  }

  await setJson(key, equipment, 60)
  res.json({ success: true, equipment })
})

// 更新装备
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const existing = await getEquipmentById(id)
  if (!existing || (userName && String(existing.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到装备' })
  }
  const equipment = await updateEquipment(id, { ...req.body, userName: existing.userName || userName || 'zeef' })

  await delKeys([CACHE_KEYS.list, detailKey(id)])
  res.json({ success: true, equipment })
})

// 新增装备（主入口）
router.post('/', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const equipment = await createEquipment({ ...req.body, userName: req.body?.userName || userName || 'zeef' })
  await delKeys([CACHE_KEYS.list])
  res.status(201).json({ success: true, equipment })
})

// 兼容旧版新增接口
router.post('/add', async (req, res) => {
  const userName = getUserNameFromReq(req)
  const equipment = await createEquipment({ ...req.body, userName: req.body?.userName || userName || 'zeef' })
  await delKeys([CACHE_KEYS.list])
  res.status(201).json({ success: true, equipment })
})

// 删除装备
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id)
  const userName = getUserNameFromReq(req)
  const existing = await getEquipmentById(id)
  if (!existing || (userName && String(existing.userName || '') !== userName)) {
    return res.status(404).json({ success: false, message: '未找到装备' })
  }
  const equipment = await deleteEquipment(id)
  await delKeys([CACHE_KEYS.list, detailKey(id)])
  res.json({ success: true, equipment })
})

module.exports = router
