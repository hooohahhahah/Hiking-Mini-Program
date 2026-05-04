const express = require('express')
const cors = require('cors')
const bodyParser = require('body-parser')
const path = require('path')
require('dotenv').config()

// 核心业务路由：探索（路线/活动/轮播）、轨迹、SOS、装备、用户、上传
const hikingRoutes = require('./routes/hiking')
const trackRoutes = require('./routes/track')
const sosRoutes = require('./routes/sos')
const equipmentRoutes = require('./routes/equipment')
const userRoutes = require('./routes/user')
const uploadRoutes = require('./routes/upload')
const auth = require('./middleware/auth')

// 基础设施服务：Mongo 持久化、Redis 缓存（不可用时自动降级）
const { connectMongo } = require('./services/mongo')
const { connectRedis } = require('./services/redisClient')
const { seedMongoIfEmpty, patchMongoDefaults } = require('./services/dataLayer')

const app = express()
const PORT = process.env.PORT || 3000

// 全局中间件：跨域、JSON/表单解析、静态资源托管
app.use(cors())
app.use(bodyParser.json({ limit: '20mb' }))
app.use(bodyParser.urlencoded({ extended: true, limit: '20mb' }))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/', express.static(path.join(__dirname, 'public')))

// API 主路由挂载
app.use('/api/hiking', hikingRoutes)
app.use('/api/track', trackRoutes)
app.use('/api/sos', sosRoutes)
app.use('/api/equipment', equipmentRoutes)
app.use('/api/user', userRoutes)
app.use('/api/upload', uploadRoutes)

app.get('/api/protected', auth, (req, res) => {
  res.json({ status: 'ok', message: '受保护的资源', user: req.user })
})

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: '欢迎使用徒步旅行系统 API',
    version: '1.1.0',
    dataLayer: 'MongoDB + Redis (with in-memory fallback)',
    endpoints: {
      health: '/api/health',
      hiking: '/api/hiking',
      track: '/api/track',
      sos: '/api/sos',
      equipment: '/api/equipment',
      user: '/api/user'
    }
  })
})

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Hiking Server is running' })
})

app.get('/api/map/config', (req, res) => {
  res.json({
    success: true,
    amapWebKey: process.env.AMAP_WEB_KEY || ''
  })
})

async function bootstrap() {
  // 启动阶段：
  // 1) 连接 Mongo
  // 2) 连接 Redis（失败不阻塞）
  // 3) 首次数据播种
  // 4) 历史脏数据字段补齐
  await connectMongo()
  await connectRedis()
  await seedMongoIfEmpty()
  await patchMongoDefaults()

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
  })
}

bootstrap().catch((error) => {
  console.error('Bootstrap failed:', error)
  process.exit(1)
})

module.exports = app
