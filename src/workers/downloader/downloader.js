const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

function copyCookiesToWritableTemp(cookiesFile) {
    const tempPath = path.join(os.tmpdir(), `youtube-cookies-${Date.now()}.txt`);
    fs.copyFileSync(cookiesFile, tempPath);
    return tempPath;
}

function buildYtDlpCommand(videoUrl, outputPath, cookiesFile) {
    const cookiesFromBrowser = process.env.YOUTUBE_COOKIES_FROM_BROWSER;

    let cmd = `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]" --merge-output-format mp4 "${videoUrl}" -o "${outputPath}"`;

    if (cookiesFile) {
        cmd += ` --cookies "${cookiesFile}"`;
        console.log(`🔐 Using YouTube cookies from: ${cookiesFile}`);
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
    
    let tempCookiesFile = null;
        
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    try {
        const cookiesFileEnv = process.env.YOUTUBE_COOKIES_FILE;
        let cookiesFile = null;

        if (cookiesFileEnv) {
            if (!fs.existsSync(cookiesFileEnv)) {
                console.warn(`⚠️ YOUTUBE_COOKIES_FILE was set to "${cookiesFileEnv}" but the file does not exist. Continuing without cookies.`);
            } else {
                // yt-dlp may try to write back to the cookies file, so copy it to a
                // writable temp location (the config volume can be mounted read-only).
                tempCookiesFile = copyCookiesToWritableTemp(cookiesFileEnv);
                cookiesFile = tempCookiesFile;
            }
        }

        const command = buildYtDlpCommand(job.videoUrl, outputPath, cookiesFile);
        execSync(command, { stdio: 'inherit' });
        console.log(`✅ Download concluído e salvo como video.mp4 na pasta ${job.videoName}`);
    } catch (error) {
        console.error("❌ Erro ao baixar o vídeo:", error.message);
        // Throw so BullMQ can retry the job instead of killing the whole worker.
        throw new Error(`Failed to download video from ${job.videoUrl}: ${error.message}`);
    } finally {
        if (tempCookiesFile && fs.existsSync(tempCookiesFile)) {
            try {
                fs.unlinkSync(tempCookiesFile);
            } catch (cleanupError) {
                console.warn(`⚠️ Failed to clean up temp cookies file: ${cleanupError.message}`);
            }
        }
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
