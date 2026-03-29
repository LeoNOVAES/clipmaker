
const mongoose = require('mongoose');

const JobSchema = new mongoose.Schema({
    videoUrl: String,
    videoName: String,
    language: String,
    channelName: String,
    globalStatus: { 
        type: String, 
        enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED'],
        default: 'PENDING'
    },
    // Objeto centralizado de Stages
    stages: {
        download: {
            status: { type: String, default: 'WAITING' },
            startedAt: Date,
            completedAt: Date,
            error: String
        },
        transcribe: {
            status: { type: String, default: 'WAITING' },
            startedAt: Date,
            completedAt: Date,
            error: String,
            deviceUsed: String // 'cuda' ou 'cpu'
        },
        analysis: {
            status: { type: String, default: 'WAITING' },
            startedAt: Date,
            completedAt: Date,
            error: String
        },
        editing: {
            status: { type: String, default: 'WAITING' },
            startedAt: Date,
            completedAt: Date,
            error: String
        }
    },
    // Clips identificados pelo Gemini
    clips: [{
        startTime: Number,
        endTime: Number,
        headline: String,
        renderStatus: { type: String, default: 'PENDING' },
        outputPath: String
    }]
}, { timestamps: true });

module.exports = mongoose.model('Job', JobSchema);