const { execSync } = require('child_process');
const fs = require('fs');
const { processVideos } = require('./publisher-agent');
const path = require('path');

async function runPipeline() {
    const videoUrl = process.argv[2];
    const channelId = process.argv[3] || "respawntv";

    if (!videoUrl) {
        console.error("❌ Error: Missing video URL.");
        console.log("Usage: node main.js <URL> <CHANNEL_ID>");
        return;
    }

    // Load channel configuration
    const config = JSON.parse(fs.readFileSync('accounts.json', 'utf8'));
    const channel = config.channels.find(c => c.id === channelId);
    if (!channel) {
        console.error(`❌ Error: Channel ID '${channelId}' not found.`);
        return;
    }

    try {
        // console.log(`\n🚀 [PIPELINE START] Channel: ${channel.id.toUpperCase()}`);
        // console.log(`🌍 Target Language: ${channel.language}`);

        // Step 1: Download Source
        // console.log("\n[1/5] Downloading source video...");
        // execSync(`node download-agent.js "${videoUrl}"`, { stdio: 'inherit' });

        // // Step 2: Local Transcription (AI GPU)
        // console.log("\n[2/5] Running Faster-Whisper transcription...");
        // const pyPath = path.join(__dirname, 'venv', 'bin', 'python3');
        // execSync(`${pyPath} trans.py`, 
        //     { stdio: 'inherit' }
        // );

        // // Step 3: AI Curation (Gemini)
        // console.log("\n[3/5] Gemini analyzing viral segments...");
        // execSync(`node editor-agent.js "${channel.language}" "${videoUrl}"`, { stdio: 'inherit' });

        // // Step 4: Selective Translation
        // console.log(`\n[4/5] Translating selected subtitles to ${channel.language}...`);
        // execSync(`node translator-agent.js "${channel.language}"`, { stdio: 'inherit' });

        // // Step 5: GPU Rendering (NVENC)
        // console.log("\n[5/5] Rendering clips with customized branding...");
        // execSync(`node processor-agent.js`, { stdio: 'inherit' });

        // console.log("\n✅ [SUCCESS] All clips generated in /artifacts");
        // console.log(`📅 Scheduled upload times: ${channel.upload_schedule.join(', ')}`);

        console.log("\n--- [STEP 6] TESTING UPLOAD ---");
        await processVideos(channel);
    } catch (error) {
        console.error("\n💥 [PIPELINE CRASH]:", error.message);
    }
}

runPipeline();