const mongoose = require('mongoose')

let mongoReady = false

async function connectMongo() {
  if (String(process.env.MONGODB_ENABLED || 'true').toLowerCase() === 'false') {
    console.log('[mongo] disabled by MONGODB_ENABLED=false')
    return false
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hiking'
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS || 3000),
      connectTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS || 3000)
    })
    mongoReady = true
    console.log(`[mongo] connected: ${uri}`)
    return true
  } catch (error) {
    mongoReady = false
    console.warn(`[mongo] unavailable, fallback to in-memory store: ${error.message}`)
    return false
  }
}

function isMongoReady() {
  return mongoReady && mongoose.connection.readyState === 1
}

module.exports = {
  connectMongo,
  isMongoReady
}
