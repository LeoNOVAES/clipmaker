// src/workers/mainWorker.js
const { Worker } = require('bullmq');
const jobService = require('../core/jobs/service');
const { connection } = require('../core/video-queues');
const Translator = require('./translator/translator');
const Analisys = require('./analyst/analyst');
const path = require("path");
const fs = require('fs');
require('dotenv').config();

const { downloadVideo } = require('./downloader/downloader')
const { execShellWithLogs } = require('../utils/shell');

const setupVideoPipelineWorker = (io) => {
    const worker = new Worker('video-pipeline', async (job) => {
        const { jobId, stage } = job.data;
        const jobDoc = await jobService.findById(jobId);
        const CONFIG_PATH = path.join(__dirname, '../../config/channels', jobDoc.channelName);
        const outputDir = path.join(__dirname, `../../artifacts/${jobDoc.videoName}/video.mp4`);

        const channel = JSON.parse(fs.readFileSync(path.join(CONFIG_PATH, 'info.json'), 'utf8'));

        if (!channel) {
            console.log('canal nao existe')
            return;
        } 

        let nextStage = null;

        if (!jobDoc) throw new Error("Job não encontrado no MongoDB");

        try {
            switch (stage) {
                case 'DOWNLOAD':
                    await updateStage(jobId, 'download', 'RUNNING');
                    await downloadVideo(jobDoc);
                    await updateStage(jobId, 'download', 'SUCCESS');
                    nextStage = 'TRANSCRIBE';
                    break;
                case 'TRANSCRIBE':
                    console.log('transcribing')
                    await updateStage(jobId, 'transcribe', 'RUNNING');
                    await execShellWithLogs(
                        'src/workers/transcriber/transcriber.sh', 
                        [jobDoc.videoName, outputDir], 
                        io, 
                        jobId,
                        'TRANSCRIBE',
                        process.env.PC_GAMER_IP,
                        process.env.PC_GAMER_USER,
                    );

                    await updateStage(jobId, 'transcribe', 'SUCCESS');
                    nextStage = 'ANALYSIS';
                    break;
                case 'ANALYSIS':
                    await updateStage(jobId, 'analysis', 'RUNNING');
                    const clips = await Analisys(jobDoc, channel);
                    io.to(jobId.toString()).emit('pipeline-log', {
                        stage: 'ANALYSIS',
                        message: `✅ IA identificou momentos virais.`,
                        type: 'success'
                    });

                    await jobService.findByIdAndUpdate(jobId, { 
                        clips, 
                        'stages.analysis.status': 'SUCCESS' 
                    });
                    nextStage = 'TRANSLATING';
                    break;
                case 'TRANSLATING':
                    await updateStage(jobId, 'TRANSLATING', 'RUNNING');
                    await Translator(jobDoc);
                    
                    io.to(jobId.toString()).emit('pipeline-log', {
                        stage: 'TRANSLATING',
                        message: `✅ IA translatou`,
                        type: 'success'
                    });

                    await jobService.findByIdAndUpdate(jobId, { 
                        'stages.translating.status': 'SUCCESS' 
                    });
    
                    nextStage = 'EDITING';
                    break;
                case 'EDITING':
                    await updateStage(jobId, 'EDITING', 'RUNNING');

                    await execShellWithLogs(
                        'src/workers/editor/editor.sh', 
                        [jobDoc.videoName, outputDir], 
                        io, 
                        jobId,
                        'EDITOR',
                        process.env.PC_GAMER_IP,
                        process.env.PC_GAMER_USER,
                    );
        
                    io.to(jobId.toString()).emit('pipeline-log', {
                        stage: 'EDITING',
                        message: `✅ IA editou`,
                        type: 'success'
                    });

                    await jobService.findByIdAndUpdate(jobId, { 
                        'stages.editing.status': 'SUCCESS' 
                    });
                    nextStage = null;
                    break;
            }

            // O SEGREDO ESTÁ AQUI:
            if (nextStage) {
                const { videoQueue } = require('../core/video-queues');

                if (!nextStage) {
                    console.log(`➡️ Processamento terminado`);
                    return;
                }

                await videoQueue.add('process-video', { 
                    jobId, 
                    stage: nextStage 
                });
                console.log(`➡️ Indo para o estágio: ${nextStage}`);
            }
        } catch (error) {
            await handleFailure(jobId, stage, error);
            throw error; // Faz o BullMQ tentar o 'retry'
        }
    }, { 
        connection,
        lockDuration: 60000 * 5 // 5 minutos de trava (transcrições demoram)
    });

    worker.on('ready', () => console.log('👷 Worker conectado e pronto para trabalhar!'));
    worker.on('active', (job) => console.log(`🏃 Processando agora: ${job.id}`));
    worker.on('error', (err) => console.error('❌ Erro crítico no Worker:', err));
    worker.on('failed', (job, err) => console.error(`💀 Job ${job?.id} falhou:`, err.message));

    return worker;
}

async function handleFailure(id, stageName, error) {
    console.error(`❌ Erro no Stage [${stageName}] - Job ${id}:`, error.message);
    
    const update = {};
    const stageKey = stageName.toLowerCase(); 
    
    update[`stages.${stageKey}.status`] = 'FAILED';
    update[`stages.${stageKey}.error`] = error.message;
    update.globalStatus = 'FAILED';

    // Importante usar o seu jobService aqui para persistir o erro no banco
    await jobService.findByIdAndUpdate(id, update);
}

// Helper para manter o Mongo atualizado
async function updateStage(id, stageName, status) {
    const update = {};
    update[`stages.${stageName}.status`] = status;
    if (status === 'RUNNING') update[`stages.${stageName}.startedAt`] = new Date();
    if (status === 'SUCCESS') update[`stages.${stageName}.completedAt`] = new Date();
    await jobService.findByIdAndUpdate(id, update);
}

module.exports = {setupVideoPipelineWorker}