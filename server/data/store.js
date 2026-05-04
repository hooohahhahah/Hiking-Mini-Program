const routes = [
  {
    id: 1,
    name: '丽江干河坝-山脊线',
    city: '丽江',
    region: '玉龙纳西族自治县',
    difficulty: '挑战',
    distanceKm: 15.9,
    durationHours: 7.3,
    ascentM: 1095,
    maxAltitudeM: 3682,
    status: '已发布',
    downloads: 248,
    favorites: 163,
    author: '弗洛伊远',
    waypoints: 27,
    tags: ['风景好', '进阶挑战', '涉水路段', '土路较多', '林荫覆盖', '一日徒步'],
    coverColor: 'linear-gradient(135deg, #7fb3d5 0%, #4b6b88 48%, #d9e8f4 100%)',
    description: '高海拔进阶路线，前段持续爬升，后段视野开阔，适合作为高强度徒步样板路线。'
  },
  {
    id: 2,
    name: '西湖石山环线',
    city: '杭州',
    region: '西湖区',
    difficulty: '新手',
    distanceKm: 5.1,
    durationHours: 2.2,
    ascentM: 132,
    maxAltitudeM: 180,
    status: '已发布',
    downloads: 513,
    favorites: 396,
    author: '山行客',
    waypoints: 12,
    tags: ['新手友好', '城市近郊', '林间步道', '短线轻装'],
    coverColor: 'linear-gradient(135deg, #9bd67a 0%, #3f8f58 50%, #dff2d2 100%)',
    description: '城市近郊轻徒步路线，适合周末散步、新手入门和朋友结伴体验。'
  },
  {
    id: 3,
    name: '莫干山古道反穿',
    city: '湖州',
    region: '德清县',
    difficulty: '中等',
    distanceKm: 10.7,
    durationHours: 4.8,
    ascentM: 632,
    maxAltitudeM: 780,
    status: '草稿',
    downloads: 91,
    favorites: 74,
    author: '徒步项目组',
    waypoints: 18,
    tags: ['古道穿越', '竹林风景', '中等强度', '人文路线'],
    coverColor: 'linear-gradient(135deg, #d0c08c 0%, #7f6a42 45%, #ece4ca 100%)',
    description: '古道、竹林和村落交错，节奏均衡，适合做一条完整内容样板路线。'
  },
  {
    id: 7,
    name: '乌孙古道',
    city: '伊犁',
    region: '新疆 伊犁-阿克苏',
    difficulty: '挑战',
    distanceKm: 120,
    durationHours: 96,
    ascentM: 4200,
    maxAltitudeM: 3900,
    status: '已发布',
    downloads: 832,
    favorites: 520,
    author: '两步路精选',
    waypoints: 38,
    tags: ['长线穿越', '雪山牧场', '重装线路', '经典古道'],
    coverColor: 'linear-gradient(135deg, #6c8ea1 0%, #355364 52%, #cfdfe8 100%)',
    description: '连接天山南北的经典长线，草原、河谷、达坂连续出现，体能与经验要求高。'
  },
  {
    id: 8,
    name: '天山南北线',
    city: '昌吉',
    region: '新疆 昌吉-巴州',
    difficulty: '挑战',
    distanceKm: 98,
    durationHours: 84,
    ascentM: 3600,
    maxAltitudeM: 4200,
    status: '已发布',
    downloads: 615,
    favorites: 403,
    author: '两步路精选',
    waypoints: 32,
    tags: ['雪山垭口', '长线穿越', '高海拔', '多日线路'],
    coverColor: 'linear-gradient(135deg, #7aa1b6 0%, #406278 48%, #dbe8ef 100%)',
    description: '天山脊线跨区域穿越，海拔与气候变化明显，适合有多日重装经验的队伍。'
  },
  {
    id: 9,
    name: '四姑娘山长穿毕',
    city: '阿坝',
    region: '四川 阿坝州',
    difficulty: '挑战',
    distanceKm: 52,
    durationHours: 42,
    ascentM: 2800,
    maxAltitudeM: 4700,
    status: '已发布',
    downloads: 721,
    favorites: 512,
    author: '山野向导',
    waypoints: 29,
    tags: ['高海拔', '经典穿越', '冰川地貌', '风景线'],
    coverColor: 'linear-gradient(135deg, #8ba0b5 0%, #4d6378 50%, #d9e3ec 100%)',
    description: '四姑娘山经典穿越线路，景观密集但高海拔负荷明显，适合有经验徒步者。'
  },
  {
    id: 10,
    name: '格聂南线穿越',
    city: '甘孜',
    region: '四川 甘孜州',
    difficulty: '挑战',
    distanceKm: 76,
    durationHours: 64,
    ascentM: 3900,
    maxAltitudeM: 4950,
    status: '已发布',
    downloads: 468,
    favorites: 337,
    author: '户外野行',
    waypoints: 31,
    tags: ['雪山大环', '高原草甸', '重装穿越', '格聂核心区'],
    coverColor: 'linear-gradient(135deg, #8d8f6b 0%, #5a5c3f 48%, #dfe0c9 100%)',
    description: '格聂南线以雪山视野和高原草甸著称，海拔和天气是主要挑战。'
  },
  {
    id: 11,
    name: '稻城亚丁大转山',
    city: '甘孜',
    region: '四川 甘孜州',
    difficulty: '中等',
    distanceKm: 42,
    durationHours: 34,
    ascentM: 2100,
    maxAltitudeM: 4700,
    status: '已发布',
    downloads: 689,
    favorites: 488,
    author: '高原徒步',
    waypoints: 26,
    tags: ['高原风景', '冰湖', '连续爬升', '热门大线'],
    coverColor: 'linear-gradient(135deg, #7e9f87 0%, #3f6552 46%, #d4e7da 100%)',
    description: '围绕亚丁核心山体的大环线，景观极强，适合具备高海拔经验的中级徒步者。'
  },
  {
    id: 12,
    name: '武夷山大环线',
    city: '南平',
    region: '福建 南平',
    difficulty: '中等',
    distanceKm: 38,
    durationHours: 22,
    ascentM: 1600,
    maxAltitudeM: 1750,
    status: '已发布',
    downloads: 542,
    favorites: 359,
    author: '闽地山行',
    waypoints: 22,
    tags: ['福建经典', '丹霞地貌', '林道环线', '中等强度'],
    coverColor: 'linear-gradient(135deg, #87ab78 0%, #4f7342 48%, #dce9d2 100%)',
    description: '武夷山周边经典环线，丹霞地貌与林道结合，适合周末两日徒步。'
  },
  {
    id: 13,
    name: '黄连盂环线',
    city: '福州',
    region: '福建 福州',
    difficulty: '中等',
    distanceKm: 19,
    durationHours: 8.5,
    ascentM: 1100,
    maxAltitudeM: 1380,
    status: '已发布',
    downloads: 403,
    favorites: 271,
    author: '闽地山行',
    waypoints: 18,
    tags: ['福建山野', '一日长线', '林道较多', '补给稀少'],
    coverColor: 'linear-gradient(135deg, #9cb68b 0%, #607a52 45%, #e3edd8 100%)',
    description: '福州周边经典长线，强度集中在中后段，适合体能训练和周末进阶。'
  },
  {
    id: 14,
    name: '石谷解连穿',
    city: '泉州',
    region: '福建 泉州',
    difficulty: '中等',
    distanceKm: 24,
    durationHours: 10,
    ascentM: 1350,
    maxAltitudeM: 1620,
    status: '已发布',
    downloads: 355,
    favorites: 232,
    author: '闽地山行',
    waypoints: 19,
    tags: ['古道连穿', '福建户外', '中高强度', '周末长线'],
    coverColor: 'linear-gradient(135deg, #9fa393 0%, #666b59 48%, #e4e7dd 100%)',
    description: '石谷解区域连穿路线，古道和山脊穿插，节奏连续，适合长线练兵。'
  },
  {
    id: 15,
    name: '麦理浩径全线',
    city: '香港',
    region: '香港 新界',
    difficulty: '挑战',
    distanceKm: 100,
    durationHours: 72,
    ascentM: 5200,
    maxAltitudeM: 957,
    status: '已发布',
    downloads: 774,
    favorites: 541,
    author: '港线攻略',
    waypoints: 40,
    tags: ['香港经典', '分段完走', '海岸山脊', '公共交通友好'],
    coverColor: 'linear-gradient(135deg, #7fa4af 0%, #3f6976 50%, #d4e5ea 100%)',
    description: '香港最经典长线之一，分段成熟，景观变化丰富，补给和撤离条件较好。'
  },
  {
    id: 16,
    name: '漓江徒步阳朔段',
    city: '桂林',
    region: '广西 桂林',
    difficulty: '新手',
    distanceKm: 22,
    durationHours: 7,
    ascentM: 320,
    maxAltitudeM: 420,
    status: '已发布',
    downloads: 689,
    favorites: 468,
    author: '桂林山水',
    waypoints: 20,
    tags: ['山水线', '新手友好', '村道步道', '摄影线路'],
    coverColor: 'linear-gradient(135deg, #93c0a1 0%, #4f8461 48%, #dff0e3 100%)',
    description: '沿漓江与村道串联的徒步路线，风景稳定，强度较低，适合轻徒步和摄影。'
  },
  {
    id: 17,
    name: '龙养天坑穿越',
    city: '河池',
    region: '广西 河池',
    difficulty: '挑战',
    distanceKm: 28,
    durationHours: 10.5,
    ascentM: 1450,
    maxAltitudeM: 1650,
    status: '草稿',
    downloads: 182,
    favorites: 125,
    author: '喀斯特探线',
    waypoints: 23,
    tags: ['天坑地貌', '喀斯特', '技术路段', '探线'],
    coverColor: 'linear-gradient(135deg, #8ba0a3 0%, #4f6467 46%, #d8e1e2 100%)',
    description: '以喀斯特天坑和原始林路段为特色，路况变化大，对导航和体能都有要求。'
  }
]

const banners = [
  {
    id: 1,
    title: '春季轻徒步计划',
    subtitle: '短线、近郊、适合周末出发',
    mark: 'On Her Way',
    coverColor: 'linear-gradient(135deg, #c7ead9 0%, #9bcfbf 100%)',
    sort: 1,
    status: '启用'
  },
  {
    id: 2,
    title: '高海拔安全季',
    subtitle: '先下载离线地图，再出发',
    mark: 'Hiking Tips',
    coverColor: 'linear-gradient(135deg, #d3e4f7 0%, #9db9dc 100%)',
    sort: 2,
    status: '启用'
  }
]

const activities = [
  { id: 1, title: '周末山脊营地徒步', routeId: 1, city: '丽江', date: '2026-04-12', seats: 24, booked: 16, fee: 299, status: '报名中' },
  { id: 2, title: '西湖春季轻徒步', routeId: 2, city: '杭州', date: '2026-03-29', seats: 40, booked: 35, fee: 69, status: '报名中' },
  { id: 3, title: '竹林长线挑战', routeId: 3, city: '湖州', date: '2026-04-20', seats: 20, booked: 7, fee: 159, status: '待发布' }
]

const tracks = [
  { id: 1, routeId: 1, name: '丽江官方 GPX 轨迹', source: '后台导入', points: 820, offlinePackage: true, downloaded: 248, status: '已发布' },
  { id: 2, routeId: 2, name: '西湖环线 GPX 轨迹', source: '用户共创', points: 301, offlinePackage: true, downloaded: 513, status: '已发布' },
  { id: 3, routeId: 3, name: '莫干山草稿轨迹', source: '后台导入', points: 468, offlinePackage: false, downloaded: 0, status: '草稿' }
]

const equipments = [
  { id: 1, name: '45L 徒步背包', category: '背负系统', weightG: 1250, owner: 'zeef', quantity: 1, status: '启用中' },
  { id: 2, name: '羽绒睡袋', category: '睡眠系统', weightG: 860, owner: 'zeef', quantity: 1, status: '启用中' },
  { id: 3, name: '头灯', category: '电子设备', weightG: 95, owner: 'zeef', quantity: 1, status: '启用中' }
]

const emergencyContacts = [
  { id: 1, userName: 'zeef', name: '李华', phone: '13800138000', relation: '家人', primary: true },
  { id: 2, userName: 'walker', name: '陈默', phone: '13900139000', relation: '朋友', primary: false }
]

const sosAlerts = [
  {
    id: 1,
    userName: 'zeef',
    routeName: '丽江干河坝-山脊线',
    status: '已处理',
    sentAt: '2026-03-10 09:32',
    location: '丽江玉龙路线起点',
    smsStatus: '发送成功',
    smsProvider: 'mock',
    smsMessage: '模拟发送成功，已通知 1 位联系人',
    smsRecipients: ['13800138000'],
    lastSmsSentAt: '2026-03-10 09:32'
  },
  {
    id: 2,
    userName: 'walker',
    routeName: '西湖石山环线',
    status: '处理中',
    sentAt: '2026-03-18 14:08',
    location: '杭州林间步道路段',
    smsStatus: '待发送',
    smsProvider: 'mock',
    smsMessage: '等待人工重发',
    smsRecipients: ['13900139000'],
    lastSmsSentAt: ''
  }
]

const users = [
  { id: 1, username: 'admin', password: 'admin123', role: 'admin', status: '正常', totalDistanceKm: 126.4, favorites: 18 },
  { id: 2, username: 'zeef', password: 'zeef123', role: 'user', status: '正常', totalDistanceKm: 61.8, favorites: 12 },
  { id: 3, username: 'walker', password: 'walker123', role: 'user', status: '已停用', totalDistanceKm: 34.2, favorites: 5 }
]

const mediaAssets = []

function nextId(list) {
  return list.length ? Math.max(...list.map((item) => item.id)) + 1 : 1
}

module.exports = {
  routes,
  banners,
  activities,
  tracks,
  equipments,
  emergencyContacts,
  sosAlerts,
  users,
  mediaAssets,
  nextId
}
