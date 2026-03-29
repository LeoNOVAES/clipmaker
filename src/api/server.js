const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const videoRoutes = require('./videosRoutes');
const { setupVideoPipelineWorker } = require('../workers/video-pipeline');

const app = express();
const httpServer = createServer(app);
app.use(express.json());

// 1. Socket.io para Logs em tempo real
const io = new Server(httpServer, { cors: { origin: "*" } });

io.on('connection', (socket) => {
    socket.on('join-job-room', (jobId) => {
        socket.join(jobId.toString());
        console.log(`📡 Cliente monitorando Job: ${jobId}`);
    });
});

// 2. Conexão Banco e Inicialização do Worker
mongoose.connect(process.env.MONGO_URL)
    .then(() => {
        console.log("🍃 MongoDB Conectado");
        setupVideoPipelineWorker(io);
    });

// 3. Rotas
app.use('/api/videos', videoRoutes);

httpServer.listen(process.env.PORT, () => console.log(`🚀 Server em http://localhost:${process.env.PORT}`));