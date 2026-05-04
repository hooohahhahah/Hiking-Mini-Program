const { createClient } = require('redis')

let client = null
let redisReady = false

async function connectRedis() {
  if (String(process.env.REDIS_ENABLED || 'true').toLowerCase() === 'false') {
    console.log('[redis] disabled by REDIS_ENABLED=false')
    return false
  }

  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379'
  try {
    client = createClient({
      url,
      socket: {
        connectTimeout: Number(process.env.REDIS_TIMEOUT_MS || 3000),
        reconnectStrategy: () => false
      }
    })
    client.on('error', (error) => {
      redisReady = false
      console.warn(`[redis] runtime error: ${error.message}`)
    })
    await client.connect()
    redisReady = true
    console.log(`[redis] connected: ${url}`)
    return true
  } catch (error) {
    redisReady = false
    client = null
    console.warn(`[redis] unavailable, continue without cache: ${error.message}`)
    return false
  }
}

function isRedisReady() {
  return redisReady && client && client.isOpen
}

function getRedisClient() {
  return isRedisReady() ? client : null
}

module.exports = {
  connectRedis,
  isRedisReady,
  getRedisClient
}
