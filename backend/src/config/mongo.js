const mongoose = require('mongoose');
const env = require('./env');

async function conectarMongo() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log('MongoDB conectado');
}

module.exports = { conectarMongo };
