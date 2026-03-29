const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

async function downloadVideo(job) {
    console.log('jobbbb ', job)
    console.log(`\n📥 Baixando vídeo da URL: ${job.videoUrl}`);
    const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
    const outputPath = path.join(outputDir, 'video.mp4');
        
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    try {
        execSync(`yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]" --merge-output-format mp4 "${job.videoUrl}" -o "${outputPath}"`, { stdio: 'inherit' });
        console.log(`✅ Download concluído e salvo como video.mp4 na pasta ${job.videoName}`);
    } catch (error) {
        console.error("❌ Erro ao baixar o vídeo:", error.message);
        process.exit(1);
    }
}

async function deleteVideo() {
    try {
        await fs.promises.unlink('video.mp4');
        console.log("Arquivo deletado com sucesso!");
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.log("Arquivo não encontrado, nada para deletar.");
        } else {
            console.error("Erro ao deletar:", error.message);
        }
    }
}

module.exports = { downloadVideo }