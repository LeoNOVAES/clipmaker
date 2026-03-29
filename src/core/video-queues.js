const { Queue } = require('bullmq');
require('dotenv').config();

// Configuração centralizada para ser usada na Controller e no Worker
const connection = { 
    host:process.env.REDIS_URL,
    port: process.env.REDIS_PORT 
};

const videoQueue = new Queue('video-pipeline', { connection });

module.exports = { videoQueue, connection };