const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require("path");
require('dotenv').config();

const googleKey = process.env.GOOGLE_KEY;
const genAI = new GoogleGenerativeAI(googleKey);

async function translateOnlyClips(job) {
    const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
    const clips = JSON.parse(fs.readFileSync(path.join(outputDir, 'selected_clips.json'), 'utf8'));
    const transcription = JSON.parse(fs.readFileSync(path.join(outputDir, 'transcription.json'), 'utf8'));
    const model = await genAI.getGenerativeModel({ model: "gemini-flash-latest" });
    
    if (job.language.toLowerCase() === 'pt') {
        fs.copyFileSync(path.join(outputDir, 'transcription.json'), path.join(outputDir, 'transcription_translated.json'));
        return;
    }
    
    console.log(`\n[Tradução] Disparando tradução paralela de ${clips.length} cortes...`);

    // Criamos uma lista de promessas para rodar tudo ao mesmo tempo
    const translationPromises = clips.map(async (clip, index) => {
        const linesToTranslate = transcription.filter(t => t.start >= clip.start && t.end <= clip.end);
        if (linesToTranslate.length === 0) return;

        const textBlock = linesToTranslate.map((l, i) => `[${i}] ${l.text}`).join('\n');
        const prompt = `Translate to ${targetLanguage} (maintain tone, return ONLY lines with [i]):\n${textBlock}`;

        try {
            const result = await model.generateContent(prompt);
            const translatedLines = result.response.text().split('\n');

            linesToTranslate.forEach((line, i) => {
                const match = translatedLines.find(tl => tl.includes(`[${i}]`));
                if (match) line.text = match.replace(`[${i}]`, "").trim();
            });
            console.log(`✅ Corte ${index + 1} traduzido.`);
        } catch (err) {
            console.error(`❌ Erro no corte ${index + 1}:`, err.message);
        }
    });

    // Espera todas as traduções voltarem juntas
    await Promise.all(translationPromises);

    fs.writeFileSync(path.join(outputDir, 'transcription_translated.json'), JSON.stringify(transcription, null, 4));
    console.log("✨ Tradução concluída em tempo recorde.");
}

module.exports = translateOnlyClips