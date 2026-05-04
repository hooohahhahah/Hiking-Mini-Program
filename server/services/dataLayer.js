const { isMongoReady } = require('./mongo')
const store = require('../data/store')
const Route = require('../models/Route')
const Banner = require('../models/Banner')
const Activity = require('../models/Activity')
const Track = require('../models/Track')
const Equipment = require('../models/Equipment')
const EmergencyContact = require('../models/EmergencyContact')
const SosAlert = require('../models/SosAlert')
const MediaAsset = require('../models/MediaAsset')

const STANDARD_EQUIPMENT_CATEGORIES = [
  '服装类',
  '背负系统',
  '露营睡眠系统',
  '炊具与饮食',
  '徒步与行进器材',
  '照明与电子设备',
  '工具与应急',
  '个人护理与配件'
]

function normalizeEquipmentCategory(input) {
  const raw = String(input || '').trim()
  const text = raw.toLowerCase()
  if (STANDARD_EQUIPMENT_CATEGORIES.includes(raw)) return { category: raw, isFallback: false }
  if (['背负', '背包', '背负系统'].some((k) => text.includes(k))) return { category: '背负系统', isFallback: false }
  if (['睡眠', '睡袋', '帐篷', '露营', '睡眠系统'].some((k) => text.includes(k))) {
    return { category: '露营睡眠系统', isFallback: false }
  }
  if (['服饰', '服装', '冲锋衣', '保暖层', '衣', '裤'].some((k) => text.includes(k))) {
    return { category: '服装类', isFallback: false }
  }
  if (['食物', '餐厨', '炊具', '饮食', '炉具', '锅'].some((k) => text.includes(k))) {
    return { category: '炊具与饮食', isFallback: false }
  }
  if (['鞋', '登山杖', '徒步器材', '行进器材', '徒步', '行进'].some((k) => text.includes(k))) {
    return { category: '徒步与行进器材', isFallback: false }
  }
  if (['电子', '照明', '头灯', 'gps', '电池', '电子设备'].some((k) => text.includes(k))) {
    return { category: '照明与电子设备', isFallback: false }
  }
  if (['工具', '应急', '急救', '多功能刀'].some((k) => text.includes(k))) {
    return { category: '工具与应急', isFallback: false }
  }
  if (['护理', '洗漱', '个人配件', '防晒', '配件'].some((k) => text.includes(k))) {
    return { category: '个人护理与配件', isFallback: false }
  }
  return { category: '工具与应急', isFallback: true }
}

function normalizeEquipmentRecord(item) {
  const category = normalizeEquipmentCategory(item?.category).category
  const brand = String(item?.brand || '').trim() || '未填写'
  return { ...item, category, brand }
}

function migrateEquipmentCategoriesInMemory() {
  let updatedCount = 0
  const unknownCategories = new Set()
  const next = (store.equipments || []).map((item) => {
    const result = normalizeEquipmentCategory(item?.category)
    const normalized = normalizeEquipmentRecord(item)
    if (String(item?.category || '') !== normalized.category || String(item?.brand || '').trim() !== normalized.brand) {
      updatedCount += 1
      if (result.isFallback && item?.category) unknownCategories.add(String(item.category))
    }
    return normalized
  })
  store.equipments = next
  return { scannedCount: next.length, updatedCount, unknownCategories: Array.from(unknownCategories) }
}

async function migrateEquipmentCategoriesInMongo() {
  const docs = await Equipment.find({}, { category: 1, brand: 1 }).lean()
  const unknownCategories = new Set()
  const ops = []
  for (const doc of docs) {
    const result = normalizeEquipmentCategory(doc?.category)
    const normalized = normalizeEquipmentRecord(doc)
    const patch = {}
    if (String(doc?.category || '') !== normalized.category) {
      patch.category = normalized.category
      if (result.isFallback && doc?.category) unknownCategories.add(String(doc.category))
    }
    if (String(doc?.brand || '').trim() !== normalized.brand) {
      patch.brand = normalized.brand
    }
    if (Object.keys(patch).length > 0) {
      ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: patch } } })
    }
  }
  if (ops.length > 0) await Equipment.bulkWrite(ops, { ordered: false })
  return { scannedCount: docs.length, updatedCount: ops.length, unknownCategories: Array.from(unknownCategories) }
}

// 统一数据访问层：
// 1) Mongo 可用时走数据库模型
// 2) Mongo 不可用时回退到内存 store，保证开发环境可运行
async function nextModelId(Model, fallbackList) {
  if (!isMongoReady()) return store.nextId(fallbackList)
  const top = await Model.findOne().sort({ id: -1 }).lean()
  return top?.id ? top.id + 1 : 1
}

// 首次启动自动把内置演示数据灌入 Mongo，避免空库无法展示
async function seedMongoIfEmpty() {
  if (!isMongoReady()) return

  const checks = await Promise.all([
    Route.estimatedDocumentCount(),
    Banner.estimatedDocumentCount(),
    Activity.estimatedDocumentCount(),
    Track.estimatedDocumentCount(),
    Equipment.estimatedDocumentCount(),
    EmergencyContact.estimatedDocumentCount(),
    SosAlert.estimatedDocumentCount(),
    MediaAsset.estimatedDocumentCount()
  ])

  if (checks[0] === 0 && store.routes.length) await Route.insertMany(store.routes.map((x) => ({ ...x })))
  if (checks[1] === 0 && store.banners.length) await Banner.insertMany(store.banners.map((x) => ({ ...x })))
  if (checks[2] === 0 && store.activities.length) await Activity.insertMany(store.activities.map((x) => ({ ...x })))
  if (checks[3] === 0 && store.tracks.length) await Track.insertMany(store.tracks.map((x) => ({ ...x })))
  if (checks[4] === 0 && store.equipments.length) await Equipment.insertMany(store.equipments.map((x) => ({ ...x })))
  if (checks[5] === 0 && store.emergencyContacts.length) {
    await EmergencyContact.insertMany(store.emergencyContacts.map((x) => ({ ...x })))
  }
  if (checks[6] === 0 && store.sosAlerts.length) await SosAlert.insertMany(store.sosAlerts.map((x) => ({ ...x })))
  if (checks[7] === 0 && store.mediaAssets.length) await MediaAsset.insertMany(store.mediaAssets.map((x) => ({ ...x })))
}

// 兼容历史数据字段，统一补齐默认值
async function patchMongoDefaults() {
  if (!isMongoReady()) {
    const memoryStats = migrateEquipmentCategoriesInMemory()
    if (memoryStats.updatedCount > 0) {
      console.log(
        `[equipment:migrate] memory scanned=${memoryStats.scannedCount} updated=${memoryStats.updatedCount} unknown=${memoryStats.unknownCategories.join('|') || 'none'}`
      )
    }
    return
  }

  await Route.updateMany(
    { source: { $exists: false } },
    { $set: { source: 'admin', reviewStatus: '已通过', status: '已发布' } }
  )
  await Route.updateMany(
    { reviewStatus: { $exists: false } },
    { $set: { reviewStatus: '已通过' } }
  )
  await Route.updateMany(
    { status: { $exists: false } },
    { $set: { status: '已发布' } }
  )
  await MediaAsset.updateMany(
    { ownerScope: { $exists: false } },
    { $set: { ownerScope: 'public', bizType: 'common', relatedType: '', relatedId: '' } }
  )

  const mongoStats = await migrateEquipmentCategoriesInMongo()
  console.log(
    `[equipment:migrate] mongo scanned=${mongoStats.scannedCount} updated=${mongoStats.updatedCount} unknown=${mongoStats.unknownCategories.join('|') || 'none'}`
  )
}

// 路线与轮播图 CRUD
async function getRoutes() {
  if (!isMongoReady()) return store.routes
  return Route.find().sort({ id: -1 }).lean()
}

async function getBanners() {
  if (!isMongoReady()) return store.banners
  return Banner.find().sort({ sort: 1, id: -1 }).lean()
}

async function getBannerById(id) {
  if (!isMongoReady()) return store.banners.find((item) => item.id === id) || null
  return Banner.findOne({ id }).lean()
}

async function createBanner(data) {
  if (!isMongoReady()) {
    const item = { ...data, id: store.nextId(store.banners) }
    store.banners.unshift(item)
    return item
  }
  const id = await nextModelId(Banner, store.banners)
  return (await Banner.create({ ...data, id })).toObject()
}

async function updateBanner(id, data) {
  if (!isMongoReady()) {
    const idx = store.banners.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.banners[idx] = { ...store.banners[idx], ...data, id: store.banners[idx].id }
    return store.banners[idx]
  }
  return Banner.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteBanner(id) {
  if (!isMongoReady()) {
    const idx = store.banners.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.banners.splice(idx, 1)
    return removed
  }
  return Banner.findOneAndDelete({ id }).lean()
}

async function getRouteById(id) {
  if (!isMongoReady()) return store.routes.find((item) => item.id === id) || null
  return Route.findOne({ id }).lean()
}

async function createRoute(data) {
  if (!isMongoReady()) {
    const item = { ...data, id: store.nextId(store.routes) }
    store.routes.unshift(item)
    return item
  }
  const id = await nextModelId(Route, store.routes)
  return (await Route.create({ ...data, id })).toObject()
}

async function updateRoute(id, data) {
  if (!isMongoReady()) {
    const idx = store.routes.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.routes[idx] = { ...store.routes[idx], ...data, id: store.routes[idx].id }
    return store.routes[idx]
  }
  return Route.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteRoute(id) {
  if (!isMongoReady()) {
    const idx = store.routes.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.routes.splice(idx, 1)
    return removed
  }
  return Route.findOneAndDelete({ id }).lean()
}

// 活动 CRUD
async function getActivities() {
  if (!isMongoReady()) return store.activities
  return Activity.find().sort({ id: -1 }).lean()
}

async function getActivityById(id) {
  if (!isMongoReady()) return store.activities.find((item) => item.id === id) || null
  return Activity.findOne({ id }).lean()
}

async function createActivity(data) {
  if (!isMongoReady()) {
    const item = { ...data, id: store.nextId(store.activities) }
    store.activities.unshift(item)
    return item
  }
  const id = await nextModelId(Activity, store.activities)
  return (await Activity.create({ ...data, id })).toObject()
}

async function updateActivity(id, data) {
  if (!isMongoReady()) {
    const idx = store.activities.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.activities[idx] = { ...store.activities[idx], ...data, id: store.activities[idx].id }
    return store.activities[idx]
  }
  return Activity.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteActivity(id) {
  if (!isMongoReady()) {
    const idx = store.activities.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.activities.splice(idx, 1)
    return removed
  }
  return Activity.findOneAndDelete({ id }).lean()
}

// 轨迹 CRUD
async function getTracks() {
  if (!isMongoReady()) return store.tracks
  return Track.find().sort({ id: -1 }).lean()
}

async function getTrackById(id) {
  if (!isMongoReady()) return store.tracks.find((item) => item.id === id) || null
  return Track.findOne({ id }).lean()
}

async function createTrack(data) {
  if (!isMongoReady()) {
    const item = { id: store.nextId(store.tracks), ...data }
    store.tracks.unshift(item)
    return item
  }
  const id = await nextModelId(Track, store.tracks)
  return (await Track.create({ id, ...data })).toObject()
}

async function updateTrack(id, data) {
  if (!isMongoReady()) {
    const idx = store.tracks.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.tracks[idx] = { ...store.tracks[idx], ...data, id: store.tracks[idx].id }
    return store.tracks[idx]
  }
  return Track.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteTrack(id) {
  if (!isMongoReady()) {
    const idx = store.tracks.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.tracks.splice(idx, 1)
    return removed
  }
  return Track.findOneAndDelete({ id }).lean()
}

// 首页概览统计（管理端仪表盘）
async function getHikingSummary() {
  const routes = await getRoutes()
  const activities = await getActivities()
  return {
    routes: routes.length,
    publishedRoutes: routes.filter((item) => item.status === '已发布' || item.status === '宸插彂甯?').length,
    activities: activities.length,
    openActivities: activities.filter((item) => item.status === '报名中' || item.status === '鎶ュ悕涓?').length
  }
}

// 装备 CRUD
async function getEquipments() {
  if (!isMongoReady()) return (store.equipments || []).map((item) => normalizeEquipmentRecord(item))
  const list = await Equipment.find().sort({ id: -1 }).lean()
  return list.map((item) => normalizeEquipmentRecord(item))
}

async function getEquipmentById(id) {
  if (!isMongoReady()) {
    const one = store.equipments.find((item) => item.id === id) || null
    return one ? normalizeEquipmentRecord(one) : null
  }
  const one = await Equipment.findOne({ id }).lean()
  return one ? normalizeEquipmentRecord(one) : null
}

async function createEquipment(data) {
  const payload = normalizeEquipmentRecord(data || {})
  if (!isMongoReady()) {
    const item = { id: store.nextId(store.equipments), ...payload }
    store.equipments.unshift(item)
    return item
  }
  const id = await nextModelId(Equipment, store.equipments)
  return (await Equipment.create({ id, ...payload })).toObject()
}

async function updateEquipment(id, data) {
  const payload = { ...(data || {}) }
  if (Object.prototype.hasOwnProperty.call(payload, 'category')) {
    payload.category = normalizeEquipmentCategory(payload.category).category
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'brand')) {
    payload.brand = String(payload.brand || '').trim() || '未填写'
  }
  if (!isMongoReady()) {
    const idx = store.equipments.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.equipments[idx] = { ...store.equipments[idx], ...payload, id: store.equipments[idx].id }
    return store.equipments[idx]
  }
  return Equipment.findOneAndUpdate({ id }, { $set: payload }, { new: true, lean: true })
}

async function deleteEquipment(id) {
  if (!isMongoReady()) {
    const idx = store.equipments.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.equipments.splice(idx, 1)
    return removed
  }
  return Equipment.findOneAndDelete({ id }).lean()
}

// 紧急联系人 CRUD
async function getContacts() {
  if (!isMongoReady()) return store.emergencyContacts
  return EmergencyContact.find().sort({ id: -1 }).lean()
}

async function getContactById(id) {
  if (!isMongoReady()) return store.emergencyContacts.find((item) => item.id === id) || null
  return EmergencyContact.findOne({ id }).lean()
}

async function createContact(data) {
  if (!isMongoReady()) {
    const item = { id: store.nextId(store.emergencyContacts), ...data }
    store.emergencyContacts.unshift(item)
    return item
  }
  const id = await nextModelId(EmergencyContact, store.emergencyContacts)
  return (await EmergencyContact.create({ id, ...data })).toObject()
}

async function updateContact(id, data) {
  if (!isMongoReady()) {
    const idx = store.emergencyContacts.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.emergencyContacts[idx] = { ...store.emergencyContacts[idx], ...data, id: store.emergencyContacts[idx].id }
    return store.emergencyContacts[idx]
  }
  return EmergencyContact.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteContact(id) {
  if (!isMongoReady()) {
    const idx = store.emergencyContacts.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.emergencyContacts.splice(idx, 1)
    return removed
  }
  return EmergencyContact.findOneAndDelete({ id }).lean()
}

// SOS 事件 CRUD
async function getAlerts() {
  if (!isMongoReady()) return store.sosAlerts
  return SosAlert.find().sort({ id: -1 }).lean()
}

async function getAlertById(id) {
  if (!isMongoReady()) return store.sosAlerts.find((item) => item.id === id) || null
  return SosAlert.findOne({ id }).lean()
}

async function createAlert(data) {
  if (!isMongoReady()) {
    const item = { id: store.nextId(store.sosAlerts), ...data }
    store.sosAlerts.unshift(item)
    return item
  }
  const id = await nextModelId(SosAlert, store.sosAlerts)
  return (await SosAlert.create({ id, ...data })).toObject()
}

async function updateAlert(id, data) {
  if (!isMongoReady()) {
    const idx = store.sosAlerts.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.sosAlerts[idx] = { ...store.sosAlerts[idx], ...data, id: store.sosAlerts[idx].id }
    return store.sosAlerts[idx]
  }
  return SosAlert.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function deleteAlert(id) {
  if (!isMongoReady()) {
    const idx = store.sosAlerts.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.sosAlerts.splice(idx, 1)
    return removed
  }
  return SosAlert.findOneAndDelete({ id }).lean()
}

// 媒体资源（图片）CRUD，用于轮播图/路线/活动等图片关联
async function getMediaAssets() {
  if (!isMongoReady()) return store.mediaAssets
  return MediaAsset.find().sort({ id: -1 }).lean()
}

async function createMediaAsset(data) {
  if (!isMongoReady()) {
    const item = { id: store.nextId(store.mediaAssets), ...data }
    store.mediaAssets.unshift(item)
    return item
  }
  const id = await nextModelId(MediaAsset, store.mediaAssets)
  return (await MediaAsset.create({ id, ...data })).toObject()
}

async function updateMediaAsset(id, data) {
  if (!isMongoReady()) {
    const idx = store.mediaAssets.findIndex((item) => item.id === id)
    if (idx === -1) return null
    store.mediaAssets[idx] = { ...store.mediaAssets[idx], ...data, id: store.mediaAssets[idx].id }
    return store.mediaAssets[idx]
  }
  return MediaAsset.findOneAndUpdate({ id }, { $set: data }, { new: true, lean: true })
}

async function getMediaAssetById(id) {
  if (!isMongoReady()) return store.mediaAssets.find((item) => item.id === id) || null
  return MediaAsset.findOne({ id }).lean()
}

async function deleteMediaAsset(id) {
  if (!isMongoReady()) {
    const idx = store.mediaAssets.findIndex((item) => item.id === id)
    if (idx === -1) return null
    const [removed] = store.mediaAssets.splice(idx, 1)
    return removed
  }
  return MediaAsset.findOneAndDelete({ id }).lean()
}

// 对外统一导出：路由层只依赖 dataLayer，不直接操作模型
module.exports = {
  seedMongoIfEmpty,
  patchMongoDefaults,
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
  deleteRoute,
  getTracks,
  getTrackById,
  createTrack,
  updateTrack,
  deleteTrack,
  getEquipments,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
  getContacts,
  getContactById,
  createContact,
  updateContact,
  deleteContact,
  getAlerts,
  getAlertById,
  createAlert,
  updateAlert,
  deleteAlert,
  getMediaAssets,
  getMediaAssetById,
  createMediaAsset,
  updateMediaAsset,
  deleteMediaAsset
}
