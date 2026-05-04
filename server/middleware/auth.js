const jwt = require('jsonwebtoken')

const auth = (req, res, next) => {
  try {
    const authorization = req.header('Authorization')

    if (!authorization || !authorization.startsWith('Bearer ')) {
      return res.status(401).json({ status: 'error', message: 'Unauthorized' })
    }

    const token = authorization.replace('Bearer ', '')
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key')
    req.user = decoded
    next()
  } catch (error) {
    res.status(401).json({ status: 'error', message: 'Unauthorized' })
  }
}

module.exports = auth
