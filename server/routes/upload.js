const express = require('express')
const multer = require('multer')
const fs = require('fs')
const path = require('path')
const jwt = require('jsonwebtoken')
const { getMediaAssets, createMediaAsset } = require('../services/dataLayer')

const router = express.Router()

// 图片上传根目录：统一收口到 server/uploads/images/{bizType}
const rootUploadDir = path.join(__dirname, '..', 'uploads')
const imageRootDir = path.join(rootUploadDir, 'images')
fs.mkdirSync(imageRootDir, { recursive: true })

// 上传白名单：限制扩展名与 MIME，防止非图片文件写入
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif'])
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/x-png',
  'image/webp',
  'image/gif',
  'application/octet-stream'
])

const BIZ_TYPES = new Set(['banner', 'route', 'activity', 'user-route', 'avatar', 'common'])

// 业务类型归一化（未知类型回退 common）
function normalizeBizType(value) {
  const raw = String(value || 'common').trim().toLowerCase()
  if (BIZ_TYPES.has(raw)) return raw
  return 'common'
}

// 资源归属：公共资源/用户私有资源
function toOwnerScope(bizType) {
  if (['banner', 'route', 'activity'].includes(bizType)) return 'public'
  return 'private'
}

// 解析登录用户（用于记录图片归属）
function parseAuthUser(req) {
  const authorization = String(req.header('Authorization') || '')
  if (!authorization.startsWith('Bearer ')) return null
  try {
    const token = authorization.slice('Bearer '.length)
    return jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key')
  } catch (error) {
    return null
  }
}

// 按业务类型动态创建上传器与落盘路径
function getUploader(req) {
  const bizType = normalizeBizType(req.query?.bizType || req.body?.bizType)
  const uploadDir = path.join(imageRootDir, bizType)
  fs.mkdirSync(uploadDir, { recursive: true })

  const storage = multer.diskStorage({
    destination: (req2, file, cb) => cb(null, uploadDir),
    filename: (req2, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg'
      const safeExt = ALLOWED_EXT.has(ext) ? ext : '.jpg'
      const stamp = Date.now()
      const rand = Math.random().toString(36).slice(2, 8)
      cb(null, `img_${stamp}_${rand}${safeExt}`)
    }
  })

  return multer({
    storage,
    limits: {
      fileSize: 15 * 1024 * 1024
    },
    fileFilter: (req2, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase()
      const mime = String(file.mimetype || '').toLowerCase()
      const extOk = ALLOWED_EXT.has(ext)
      const mimeOk = ALLOWED_MIME.has(mime)

      if (!extOk || !mimeOk) {
        cb(new Error(`仅支持 jpg/jpeg/png/webp/gif 图片，当前类型: ${mime || 'unknown'}`))
        return
      }
      cb(null, true)
    }
  }).single('file')
}

// 单图上传接口：保存文件 + 记录 media_assets 元数据
router.post('/image', (req, res) => {
  const uploader = getUploader(req)
  uploader(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: '图片超过 15MB，请压缩后重试'
        })
      }
      return res.status(400).json({
        success: false,
        message: err.message || '上传失败'
      })
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择图片文件'
      })
    }

    try {
      const bizType = normalizeBizType(req.query?.bizType || req.body?.bizType)
      const ownerScope = toOwnerScope(bizType)
      const authUser = parseAuthUser(req)
      const userId = Number(req.body?.userId || authUser?.id || 0) || 0
      const username = String(req.body?.username || authUser?.username || '').trim()
      const relatedType = String(req.body?.relatedType || '').trim()
      const relatedId = String(req.body?.relatedId || '').trim()

      const expectedDir = path.join(imageRootDir, bizType)
      fs.mkdirSync(expectedDir, { recursive: true })
      const expectedPath = path.join(expectedDir, req.file.filename)
      const currentPath = req.file.path
      if (path.resolve(currentPath) !== path.resolve(expectedPath) && fs.existsSync(currentPath)) {
        fs.renameSync(currentPath, expectedPath)
      }

      const relativePath = `/uploads/images/${bizType}/${req.file.filename}`
      const url = `${req.protocol}://${req.get('host')}${relativePath}`
      const asset = await createMediaAsset({
        userId: userId || null,
        username: username || '',
        bizType,
        ownerScope,
        relatedType: relatedType || '',
        relatedId: relatedId || '',
        filename: req.file.filename,
        originalName: req.file.originalname || '',
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: relativePath,
        url,
        createdAt: new Date().toISOString()
      })

      res.status(201).json({
        success: true,
        file: {
          assetId: asset.id,
          filename: req.file.filename,
          originalName: req.file.originalname || '',
          mimetype: req.file.mimetype,
          size: req.file.size,
          bizType,
          ownerScope,
          path: relativePath,
          url
        }
      })
    } catch (saveError) {
      res.status(500).json({
        success: false,
        message: saveError?.message || '保存图片元数据失败'
      })
    }
  })
})

// 媒体资源查询（支持按业务类型/归属/关联对象过滤）
router.get('/assets', async (req, res) => {
  const bizType = String(req.query?.bizType || '').trim().toLowerCase()
  const ownerScope = String(req.query?.ownerScope || '').trim().toLowerCase()
  const userId = Number(req.query?.userId || 0)
  const relatedType = String(req.query?.relatedType || '').trim()
  const relatedId = String(req.query?.relatedId || '').trim()

  const all = await getMediaAssets()
  const assets = all.filter((item) => {
    const bizMatch = bizType ? String(item.bizType || '').toLowerCase() === bizType : true
    const scopeMatch = ownerScope ? String(item.ownerScope || '').toLowerCase() === ownerScope : true
    const userMatch = Number.isFinite(userId) && userId > 0 ? Number(item.userId || 0) === userId : true
    const relatedTypeMatch = relatedType ? String(item.relatedType || '') === relatedType : true
    const relatedIdMatch = relatedId ? String(item.relatedId || '') === relatedId : true
    return bizMatch && scopeMatch && userMatch && relatedTypeMatch && relatedIdMatch
  })

  res.json({ success: true, assets })
})

module.exports = router
