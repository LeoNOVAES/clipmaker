const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function buildYtDlpCommand(videoUrl, outputPath) {
    const cookiesFile = process.env.YOUTUBE_COOKIES_FILE;
    const cookiesFromBrowser = process.env.YOUTUBE_COOKIES_FROM_BROWSER;

    let cmd = `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]" --merge-output-format mp4 "${videoUrl}" -o "${outputPath}"`;

    if (cookiesFile) {
        if (!fs.existsSync(cookiesFile)) {
            console.warn(`⚠️ YOUTUBE_COOKIES_FILE was set to "${cookiesFile}" but the file does not exist. Continuing without cookies.`);
        } else {
            cmd += ` --cookies "${cookiesFile}"`;
            console.log(`🔐 Using YouTube cookies from: ${cookiesFile}`);
        }
    } else if (cookiesFromBrowser) {
        cmd += ` --cookies-from-browser ${cookiesFromBrowser}`;
        console.log(`🔐 Using YouTube cookies from browser: ${cookiesFromBrowser}`);
    }

    return cmd;
}

async function downloadVideo(job) {
    console.log('jobbbb ', job)
    console.log(`\n📥 Baixando vídeo da URL: ${job.videoUrl}`);
    const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
    const outputPath = path.join(outputDir, 'video.mp4');
        
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    try {
        const command = buildYtDlpCommand(job.videoUrl, outputPath);
        execSync(command, { stdio: 'inherit' });
        console.log(`✅ Download concluído e salvo como video.mp4 na pasta ${job.videoName}`);
    } catch (error) {
        console.error("❌ Erro ao baixar o vídeo:", error.message);
        // Throw so BullMQ can retry the job instead of killing the whole worker.
        throw new Error(`Failed to download video from ${job.videoUrl}: ${error.message}`);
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
