const { getRedisClient } = require('./redisClient')

async function getJson(key) {
  const client = getRedisClient()
  if (!client) return null
  const raw = await client.get(key)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function setJson(key, value, ttlSeconds = 60) {
  const client = getRedisClient()
  if (!client) return
  await client.set(key, JSON.stringify(value), { EX: ttlSeconds })
}

async function delKeys(keys = []) {
  const client = getRedisClient()
  if (!client || !keys.length) return
  await client.del(keys)
}

module.exports = {
  getJson,
  setJson,
  delKeys
}

