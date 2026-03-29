const { cleanString } = require('../../utils/object.utils') 
const path = require("path");
const fs = require('fs');

class UploaderAdapter {
    _channel;
    _clips;

    constructor(channel) {
        console.log('constructorrr ', channel)
        this._channel = channel;
    }

    async upload(filePath, clip) {
        throw new Error("Método upload() deve ser implementado");
    }

    async processVideos(job) {
        try {
            console.log('processing clips')
            const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
            const clips = JSON.parse(fs.readFileSync(path.join(outputDir, 'selected_clips.json'), 'utf8'));
            for (let clip of clips) {
                const video = path.join(outputDir, `${cleanString(clip.headline)}.mp4`);
                console.log('video clips', video)
        
                if (fs.existsSync(video)) {
                    await this.upload(video, clip);
                }
            }
            await this.cleanupArtifacts(job.videoName);
        } catch (error) {
            console.error(`❌ Erro to laucnh videos to social media`);
            throw error;
        }
    }

    async cleanupArtifacts(videoName) {        
        console.log(`🧹 Iniciando limpeza para: ${videoName}`);

        const localPath = path.join(__dirname, `../../artifacts/${videoName}`);
        try {
            if (await fs.pathExists(localPath)) {
                await fs.remove(localPath);
                console.log(`✅ Artifacts locais removidos: ${localPath}`);
            }
        } catch (err) {
            console.error(`❌ Erro ao apagar local: ${err.message}`);
        }
    }
}
module.exports = UploaderAdapter;