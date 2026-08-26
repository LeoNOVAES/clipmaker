const { Queue } = require('bullmq');
require('dotenv').config();

// Configuração centralizada para ser usada na Controller e no Worker
const connection = { 
    host:process.env.REDIS_URL,
    port: process.env.REDIS_PORT 
};

const videoQueue = new Queue('video-pipeline', {
    connection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 5000 // 5s, 10s, 20s
        },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 }
    }
});

module.exports = { videoQueue, connection };