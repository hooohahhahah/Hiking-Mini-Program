const { getScopedStorage, setScopedStorage, hydrateUserScopeFromCloud } = require('../../utils/userScope')

const STORAGE_KEYS = {
  equipments: 'equipments',
  packRecords: 'equipmentPackRecords'
}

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

const DEFAULT_EQUIPMENTS = [
  {
    id: 1001,
    name: '45L 徒步背包',
    category: '背负系统',
    brand: '小鹰',
    weight: 1250,
    value: 899,
    quantity: 1,
    loadType: '基础背负',
    packed: true,
    note: '长线主包'
  },
  {
    id: 1002,
    name: '羽绒睡袋',
    category: '露营睡眠系统',
    brand: '牧高笛',
    weight: 860,
    value: 699,
    quantity: 1,
    loadType: '基础背负',
    packed: true,
    note: '春秋三季适用'
  },
  {
    id: 1003,
    name: '冲锋衣',
    category: '服装类',
    brand: '凯乐石',
    weight: 420,
    value: 899,
    quantity: 1,
    loadType: '穿戴',
    packed: true,
    note: '防风防泼水'
  },
  {
    id: 1004,
    name: '能量胶',
    category: '炊具与饮食',
    brand: '迪卡侬',
    weight: 45,
    value: 12,
    quantity: 4,
    loadType: '消耗品',
    packed: true,
    note: '每小时一支'
  },
  {
    id: 1005,
    name: '头灯',
    category: '照明与电子设备',
    brand: '未填写',
    weight: 95,
    value: 129,
    quantity: 1,
    loadType: '基础背负',
    packed: false,
    note: '夜路必备'
  }
]

const CATEGORY_COLORS = {
  服装类: '#4dc596',
  背负系统: '#ff8f6b',
  露营睡眠系统: '#5bb8ff',
  炊具与饮食: '#ffbf47',
  徒步与行进器材: '#8d73ff',
  照明与电子设备: '#6877f4',
  工具与应急: '#f46b6b',
  个人护理与配件: '#6ccac7'
}

function toNumber(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function normalizeCategory(input) {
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

function normalizeEquipment(item) {
  const quantity = Math.max(1, parseInt(item?.quantity, 10) || 1)
  const unitWeight = Math.max(0, toNumber(item?.weight, 0))
  const value = Math.max(0, toNumber(item?.value, 0))
  const loadTypeRaw = String(item?.loadType || '').trim()
  const normalizedLoadType = loadTypeRaw === '基础重' ? '基础背负' : loadTypeRaw
  const loadType = ['基础背负', '穿戴', '消耗品'].includes(normalizedLoadType) ? normalizedLoadType : '基础背负'
  return {
    ...item,
    category: normalizeCategory(item?.category).category,
    brand: String(item?.brand || '').trim() || '未填写',
    quantity,
    weight: unitWeight,
    value,
    totalItemWeight: unitWeight * quantity,
    totalItemValue: value * quantity,
    loadType,
    packed: item?.packed !== false
  }
}

Page({
  data: {
    equipments: [],
    groupedEquipments: [],
    packedCategoryGroups: [],
    filteredEquipments: [],
    packedRecords: [],
    categoryWeights: {},
    totalWeight: 0,
    packedWeight: 0,
    baseWeight: 0,
    wornWeight: 0,
    consumableWeight: 0,
    totalValue: 0,
    packedValue: 0,
    packedCount: 0,
    currentDate: '',
    keyword: '',
    activeFilter: 'all',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'packed', label: '已打包' },
      { key: 'unpacked', label: '未打包' },
      { key: 'base', label: '基础背负' },
      { key: 'worn', label: '穿戴' },
      { key: 'consumable', label: '消耗品' }
    ],
    categoryColors: CATEGORY_COLORS
  },

  async onLoad() {
    await hydrateUserScopeFromCloud()
    this.setData({ currentDate: new Date().toISOString().split('T')[0] })
    wx.setNavigationBarTitle({ title: '装备整理与打包' })
    this.ensureDefaultEquipments()
    this.loadEquipments()
    this.loadPackRecords()
  },

  async onShow() {
    await hydrateUserScopeFromCloud()
    this.loadEquipments()
    this.loadPackRecords()
  },

  onReady() {
    this.drawWeightChart()
  },

  ensureDefaultEquipments() {
    const stored = getScopedStorage(STORAGE_KEYS.equipments, [])
    if (!Array.isArray(stored) || stored.length === 0) {
      setScopedStorage(STORAGE_KEYS.equipments, DEFAULT_EQUIPMENTS)
    }
  },

  migrateLocalEquipments(list) {
    let migrated = false
    const unknownCategories = new Set()
    const next = (Array.isArray(list) ? list : []).map((item) => {
      const beforeCategory = String(item?.category || '').trim()
      const result = normalizeCategory(beforeCategory)
      if (beforeCategory !== result.category) {
        migrated = true
        if (result.isFallback && beforeCategory) unknownCategories.add(beforeCategory)
      }
      const beforeBrand = String(item?.brand || '').trim()
      if (!beforeBrand) migrated = true
      return normalizeEquipment(item)
    })
    return { next, migrated, unknownCategories: Array.from(unknownCategories) }
  },

  loadEquipments() {
    const raw = getScopedStorage(STORAGE_KEYS.equipments, []) || []
    const { next, migrated, unknownCategories } = this.migrateLocalEquipments(raw)
    if (migrated) {
      setScopedStorage(STORAGE_KEYS.equipments, next)
      if (unknownCategories.length) {
        console.log('[equipment:migrate] local unknown categories:', unknownCategories.join('|'))
      }
    }
    this.setData({ equipments: next })
    this.calculateTotals()
    this.calculatePackedCategoryGroups()
    this.applyFilterAndGrouping()
    this.drawWeightChart()
  },

  loadPackRecords() {
    const records = getScopedStorage(STORAGE_KEYS.packRecords, []) || []
    this.setData({ packedRecords: records.slice(0, 10) })
  },

  calculateTotals() {
    let totalWeight = 0
    let packedWeight = 0
    let totalValue = 0
    let packedValue = 0
    let baseWeight = 0
    let wornWeight = 0
    let consumableWeight = 0
    let packedCount = 0

    this.data.equipments.forEach((item) => {
      totalWeight += item.totalItemWeight
      totalValue += item.totalItemValue
      if (!item.packed) return

      packedWeight += item.totalItemWeight
      packedValue += item.totalItemValue
      packedCount += item.quantity
      if (item.loadType === '基础背负') baseWeight += item.totalItemWeight
      if (item.loadType === '穿戴') wornWeight += item.totalItemWeight
      if (item.loadType === '消耗品') consumableWeight += item.totalItemWeight
    })

    this.setData({
      totalWeight,
      packedWeight,
      baseWeight,
      wornWeight,
      consumableWeight,
      totalValue,
      packedValue,
      packedCount
    })
  },

  calculatePackedCategoryGroups() {
    const map = {}
    this.data.equipments.forEach((item) => {
      if (!item.packed) return
      const key = item.category || '工具与应急'
      if (!map[key]) {
        map[key] = { category: key, color: this.data.categoryColors[key] || '#98a2b3', totalWeight: 0 }
      }
      map[key].totalWeight += item.totalItemWeight
    })
    this.setData({ packedCategoryGroups: Object.keys(map).map((k) => map[k]) })
  },

  applyFilterAndGrouping() {
    const keyword = String(this.data.keyword || '').trim().toLowerCase()
    const active = this.data.activeFilter
    const filtered = this.data.equipments.filter((item) => {
      const text = `${item.name || ''} ${item.category || ''} ${item.brand || ''} ${item.note || ''}`.toLowerCase()
      const keywordMatch = keyword ? text.includes(keyword) : true
      if (!keywordMatch) return false
      if (active === 'all') return true
      if (active === 'packed') return item.packed
      if (active === 'unpacked') return !item.packed
      if (active === 'base') return item.loadType === '基础背负'
      if (active === 'worn') return item.loadType === '穿戴'
      if (active === 'consumable') return item.loadType === '消耗品'
      return true
    })

    const categoryMap = {}
    const categoryWeights = {}
    filtered.forEach((item) => {
      if (!categoryMap[item.category]) {
        categoryMap[item.category] = []
        categoryWeights[item.category] = 0
      }
      categoryMap[item.category].push(item)
      if (item.packed) categoryWeights[item.category] += item.totalItemWeight
    })

    const groupedEquipments = Object.keys(categoryMap).map((category) => ({
      category,
      color: this.data.categoryColors[category] || '#98a2b3',
      totalWeight: categoryWeights[category],
      items: categoryMap[category]
    }))

    this.setData({ filteredEquipments: filtered, groupedEquipments, categoryWeights })
  },

  drawWeightChart() {
    const categories = (this.data.packedCategoryGroups || []).filter((item) => item.totalWeight > 0)
    const ctx = wx.createCanvasContext('weightChart')
    const width = 300
    const height = 220
    const centerX = width / 2
    const centerY = height / 2
    const radius = 70

    ctx.clearRect(0, 0, width, height)
    if (!categories.length) {
      ctx.setFillStyle('#98a2b3')
      ctx.setFontSize(12)
      ctx.setTextAlign('center')
      ctx.fillText('暂无已打包装备', centerX, centerY)
      ctx.draw()
      return
    }

    const totalWeight = this.data.packedWeight || 1
    let startAngle = -Math.PI / 2
    categories.forEach((item) => {
      const endAngle = startAngle + (item.totalWeight / totalWeight) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(centerX, centerY)
      ctx.arc(centerX, centerY, radius, startAngle, endAngle)
      ctx.closePath()
      ctx.setFillStyle(item.color)
      ctx.fill()
      startAngle = endAngle
    })

    ctx.beginPath()
    ctx.arc(centerX, centerY, 36, 0, Math.PI * 2)
    ctx.setFillStyle('#ffffff')
    ctx.fill()
    ctx.setFontSize(12)
    ctx.setFillStyle('#667085')
    ctx.setTextAlign('center')
    ctx.fillText('打包重量', centerX, centerY - 6)
    ctx.setFontSize(16)
    ctx.setFillStyle('#17352d')
    ctx.fillText(`${this.data.packedWeight}g`, centerX, centerY + 18)
    ctx.draw()
  },

  persistEquipments(nextList) {
    setScopedStorage(STORAGE_KEYS.equipments, nextList.map((item) => normalizeEquipment(item)))
    this.loadEquipments()
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value || '' })
    this.applyFilterAndGrouping()
  },

  switchFilter(e) {
    this.setData({ activeFilter: String(e.currentTarget.dataset.key || 'all') })
    this.applyFilterAndGrouping()
  },

  togglePacked(e) {
    const id = Number(e.currentTarget.dataset.id)
    const equipments = this.data.equipments.map((item) => (item.id === id ? { ...item, packed: !item.packed } : item))
    this.persistEquipments(equipments)
  },

  changeQuantity(e) {
    const id = Number(e.currentTarget.dataset.id)
    const delta = Number(e.currentTarget.dataset.delta || 0)
    const equipments = this.data.equipments.map((item) => {
      if (item.id !== id) return item
      const nextQuantity = Math.max(1, Number(item.quantity || 1) + delta)
      return { ...item, quantity: nextQuantity }
    })
    this.persistEquipments(equipments)
  },

  promptEditValue(e) {
    const id = Number(e.currentTarget.dataset.id)
    const target = this.data.equipments.find((item) => item.id === id)
    if (!target) return
    wx.showModal({
      title: '修改单价（元）',
      editable: true,
      placeholderText: '输入单价，如 299',
      content: String(target.value || 0),
      success: (res) => {
        if (!res.confirm) return
        const nextValue = Math.max(0, Number(res.content || 0))
        if (!Number.isFinite(nextValue)) {
          wx.showToast({ title: '价格格式不正确', icon: 'none' })
          return
        }
        const equipments = this.data.equipments.map((item) => (item.id === id ? { ...item, value: nextValue } : item))
        this.persistEquipments(equipments)
      }
    })
  },

  packAll() {
    this.persistEquipments(this.data.equipments.map((item) => ({ ...item, packed: true })))
  },

  clearPacked() {
    wx.showModal({
      title: '确认全部清空',
      content: '确定要清空全部装备的打包状态吗？此操作可重新勾选恢复。',
      confirmText: '确认清空',
      cancelText: '取消',
      success: (res) => {
        if (!res.confirm) return
        this.persistEquipments(this.data.equipments.map((item) => ({ ...item, packed: false })))
        wx.showToast({ title: '已清空', icon: 'success' })
      }
    })
  },

  addEquipment() {
    wx.navigateTo({ url: '/pages/equipment/add' })
  },

  editEquipment(e) {
    const id = Number(e.currentTarget.dataset.id)
    wx.navigateTo({ url: `/pages/equipment/add?id=${id}` })
  },

  removeEquipment(e) {
    const id = Number(e.currentTarget.dataset.id)
    wx.showModal({
      title: '删除装备',
      content: '确认删除这件装备吗？',
      success: (res) => {
        if (!res.confirm) return
        this.persistEquipments(this.data.equipments.filter((item) => item.id !== id))
      }
    })
  },

  createPackRecord() {
    const snapshot = {
      id: Date.now(),
      dateTime: new Date().toISOString(),
      packedWeight: this.data.packedWeight,
      totalWeight: this.data.totalWeight,
      packedValue: this.data.packedValue,
      totalValue: this.data.totalValue,
      packedCount: this.data.packedCount,
      totalKinds: this.data.equipments.length,
    }
    const history = getScopedStorage(STORAGE_KEYS.packRecords, []) || []
    history.unshift(snapshot)
    setScopedStorage(STORAGE_KEYS.packRecords, history.slice(0, 30))
    this.loadPackRecords()
    wx.showToast({ title: '已保存打包快照', icon: 'success' })
  },

  removeRecord(e) {
    const id = Number(e.currentTarget.dataset.id)
    const history = (getScopedStorage(STORAGE_KEYS.packRecords, []) || []).filter((item) => item.id !== id)
    setScopedStorage(STORAGE_KEYS.packRecords, history)
    this.loadPackRecords()
  }
})
