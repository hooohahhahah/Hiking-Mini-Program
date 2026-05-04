const mongoose = require('mongoose')

function createFlexibleModel(name, collectionName) {
  const schema = new mongoose.Schema(
    {
      id: { type: Number, required: true, unique: true, index: true }
    },
    {
      strict: false,
      versionKey: false,
      collection: collectionName
    }
  )

  return mongoose.models[name] || mongoose.model(name, schema)
}

module.exports = {
  createFlexibleModel
}

