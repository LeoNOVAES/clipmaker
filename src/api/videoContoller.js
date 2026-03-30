const JobService = require('../core/jobs/service');
const { videoQueue } = require('../core/video-queues');
const YoutubeUploader = require('../workers/uploader/youtube');
const ChannelService = require('../core/channel/service');
const fs = require('fs');
const path = require('path');

exports.startPipeline = async (req, res) => {
    try {
        const { url, videoName, language = 'pt', channelName } = req.body;
        if (!url || !videoName) return res.status(400).json({ error: "URL é obrigatória" });

        // 1. Cria o registro no Mongo (Estado Inicial)
        const jobDoc = await JobService.saveJob({
            url,
            videoName,
            language,
            channelName,
        });

        // 2. Coloca na fila do BullMQ para o primeiro Stage (DOWNLOAD)
        await videoQueue.add('process-video', { 
            jobId: jobDoc._id, 
            stage: 'DOWNLOAD' 
        });

        // 3. Responde rápido para o usuário (O resto é background)
        res.status(201).json({ 
            success: true, 
            jobId: jobDoc._id,
            videoName: videoName 
        });
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.uploadManualVideo = async (req, res) => {
    try {
        const { videoName, language, channelName } = req.body;
        const tempFile = req.file;

        if (!videoName || !tempFile) {
            return res.status(400).json({ error: "videoName ou arquivo ausentes." });
        }

        // 1. Criar a pasta definitiva
        const targetDir = path.join(__dirname, '../../artifacts', videoName.toLowerCase());
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

        // 2. Mover o arquivo para o nome padrão 'video.mp4'
        const finalPath = path.join(targetDir, 'video.mp4');
        await fs.promises.rename(req.file.path, finalPath);

        // 3. Criar o Job no MongoDB
        const jobDoc = await JobService.saveJob({
            videoName,
            language: language || 'pt',
            videoUrl: 'manual_upload',
            channelName,
            globalStatus: 'RUNNING'
        });

        // 4. Iniciar Worker na fase de Transcrição
        await videoQueue.add('process-video', { jobId: jobDoc._id, stage: 'TRANSCRIBE' });
        res.status(201).json({ success: true, jobId: jobDoc._id });
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ error: error.message });
    }
};

exports.publish = async (req, res) => {
    try {
        const { platform, jobId } = req.body;
        if (!platform || !jobId) return res.status(400).json({ error: "platform é obrigatória" });

        const jobDoc = await JobService.findById(jobId);
        const channel = await ChannelService.findByName(jobDoc.channelName);
        const uploader = uploaderFactory(platform, channel);
        await uploader.processVideos(jobDoc);

        res.status(200).json({ 
            message: 'all videos was published'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.authYoutube = async (req, res) => {
    try {
        const { channelName } = req.body;
        if (!channelName) return res.status(400).json({ error: "channelName é obrigatória" });

        const channel = await ChannelService.findByName(channelName);
        const uploader = uploaderFactory('youtube', channel);
        await uploader.createToken();

        res.status(200).json({ 
            message: 'auth tokenized'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getJobs = async (req, res) => {
    const jobs = await JobService.findAll();
    res.json(jobs);
};

exports.getJobStatus = async (req, res) => {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: "Job não encontrado" });
    res.json(job);
};

const uploaderFactory = (platform, channel) => {
    console.log('chanell', channel)
    if (platform === 'youtube') {
        return new YoutubeUploader(channel);
    }

    return new YoutubeUploader(channel);
}