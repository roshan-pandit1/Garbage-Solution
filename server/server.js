const http = require('http');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const Redis = require('ioredis');

dotenv.config();

const app = require('./app');
const { initRedis, isRedisReady, closeRedis } = require('./config/redis');

const PORT = process.env.PORT || 5000;
const mongoUri =
  process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cleanmap';
const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log('Socket connected:', socket.id);
  }
});

let pubClient = null;
let subClient = null;

const attachRedisAdapter = async () => {
  if (!isRedisReady()) return;

  try {
    pubClient = new Redis(redisUrl, { maxRetriesPerRequest: null });
    subClient = pubClient.duplicate();

    pubClient.on('error', (err) => console.warn('Redis pub error:', err.message));
    subClient.on('error', (err) => console.warn('Redis sub error:', err.message));

    await Promise.all([
      new Promise((resolve, reject) => {
        if (pubClient.status === 'ready') return resolve();
        pubClient.once('ready', resolve);
        pubClient.once('error', reject);
      }),
      new Promise((resolve, reject) => {
        if (subClient.status === 'ready') return resolve();
        subClient.once('ready', resolve);
        subClient.once('error', reject);
      }),
    ]);

    io.adapter(createAdapter(pubClient, subClient));
    console.log('Socket.IO Redis adapter attached');
  } catch (err) {
    console.warn('Socket.IO falling back to in-memory adapter:', err.message);
    if (pubClient) pubClient.disconnect();
    if (subClient) subClient.disconnect();
    pubClient = null;
    subClient = null;
  }
};

mongoose
  .connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(async () => {
    console.log('Connected to MongoDB');
    await initRedis();
    await attachRedisAdapter();
    httpServer.listen(PORT, () => {
      console.log('Server is running on port ' + PORT);
    });
  })
  .catch((error) => console.error('MongoDB connection error:', error));

const shutdown = async () => {
  io.close();
  await Promise.allSettled([
    pubClient ? pubClient.quit() : Promise.resolve(),
    subClient ? subClient.quit() : Promise.resolve(),
    closeRedis(),
  ]);
  httpServer.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = app;