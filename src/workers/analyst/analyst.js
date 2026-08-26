const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require("path");
const { retryWithBackoff } = require("../../utils/retry");

require('dotenv').config();

const googleKey = process.env.GOOGLE_KEY;
const genAI = new GoogleGenerativeAI(googleKey);

// Models are tried in order when the previous one returns a transient error.
// Configure via GEMINI_MODELS env var, comma-separated.
const GEMINI_MODELS = (process.env.GEMINI_MODELS || "gemini-flash-latest")
    .split(",")
    .map(m => m.trim())
    .filter(Boolean);

if (GEMINI_MODELS.length === 1) {
    console.warn(`⚠️ Only one Gemini model configured (${GEMINI_MODELS[0]}). Set GEMINI_MODELS with multiple models to enable fallback on 503/429 errors.`);
}

// Retries are per-model before falling back to the next model.
const GEMINI_MAX_RETRIES = parseInt(process.env.GEMINI_MAX_RETRIES || "3", 10);
const GEMINI_BASE_DELAY_MS = parseInt(process.env.GEMINI_BASE_DELAY_MS || "1000", 10);
const GEMINI_MAX_DELAY_MS = parseInt(process.env.GEMINI_MAX_DELAY_MS || "30000", 10);

function isRetryableError(error) {
    if (!error) return false;

    // GoogleGenerativeAIFetchError exposes status / statusText
    const status = error.status || error.statusCode;
    if (status) {
        // 429 Too Many Requests, 5xx Service Unavailable / Internal Server
        return status === 429 || (status >= 500 && status < 600);
    }

    const message = (error.message || "").toLowerCase();
    return (
        message.includes("fetch") ||
        message.includes("network") ||
        message.includes("timeout") ||
        message.includes("econnrefused") ||
        message.includes("etimedout")
    );
}

async function generateWithModel(modelName, prompt) {
    const model = genAI.getGenerativeModel({ model: modelName });
    const result = await model.generateContent(prompt);
    return result.response.text();
}

async function generateWithRetryAndFallback(prompt) {
    let lastError;

    for (const modelName of GEMINI_MODELS) {
        try {
            const text = await retryWithBackoff(
                () => generateWithModel(modelName, prompt),
                {
                    maxRetries: GEMINI_MAX_RETRIES,
                    baseDelayMs: GEMINI_BASE_DELAY_MS,
                    maxDelayMs: GEMINI_MAX_DELAY_MS,
                    shouldRetry: isRetryableError,
                    operationName: `Gemini ${modelName}`
                }
            );

            // If we retried on a previous model and eventually succeeded,
            // log which model worked.
            if (modelName !== GEMINI_MODELS[0]) {
                console.log(`✅ Gemini fallback succeeded with model: ${modelName}`);
            }

            return text;
        } catch (error) {
            lastError = error;
            console.warn(`❌ Model ${modelName} failed after retries: ${error.message}`);
        }
    }

    throw lastError;
}

async function getViralClips(job, channel) {
    const defaultPrompt = `
     Analise a transcrição e extraia os 5 momentos mais virais.
                
                --- 🧠 MATRIZ DE RETENÇÃO POR NICHO ---
                Use a lógica abaixo para definir o 'start' e 'end':
                - **Gameplays / E-sports:** Foque em momentos de alta tensão, gritos, reviravoltas ou jogadas geniais. Duração ideal: 15 a 30 segundos (curto e explosivo).
                - **Podcasts / Entrevistas:** Foque em histórias completas, confissões ou opiniões polêmicas. Duração ideal: 40 a 60 segundos (precisa de contexto para prender).
                - **Tutoriais / Dicas:** Foque no momento da "revelação" ou no resultado final. Duração ideal: 30 a 50 segundos.
                - **Vlogs / Storytelling:** Foque em reações emocionais ou picos de curiosidade. Duração dinâmica conforme o ápice da história.

                --- ⚡ REGRAS DE OURO ---
                1. **O Gancho (Hook):** O 'start' deve começar exatamente no segundo 0 de uma frase de impacto. Sem silêncio inicial.
                2. **Duração Inteligente:** Se o assunto for foda, estique até 60s. Se for uma piada rápida, corte com 20s.
                3. **Idioma:** ${job.language}

                Para cada clipe, preencha:
                1. headline: Título curto com emoji chamativo.
                2. caption: Legenda viral com CTA (Call to Action) implícito.
                3. hashtags: 5 hashtags (incluir sempre #shorts e o nicho).
                4. reference: "Reference ${job.videoUrl}"
                5. category: Categoria ID (ex: 20 para Games, 22 para Pessoas/Vlogs, 27 para Educação).
    `;

    const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
    const transcriptionPath = path.join(outputDir, 'transcription.json');

    if (!fs.existsSync(transcriptionPath)) {
        throw new Error("Transcription is required for analysis!");
    }

    const transcriptionData = fs.readFileSync(transcriptionPath, 'utf8');
    const transcription = JSON.parse(transcriptionData);
    const fullText = transcription.map(t => `[${t.start}-${t.end}] ${t.text}`).join(' ');
    const promptDesc = channel.prompt ?? defaultPrompt;
    const prompt = `
                ${promptDesc}
                
                --- FORMATO JSON ---
                [
                {
                    "start": float, 
                    "end": float, 
                    "headline": "string", 
                    "caption": "string", 
                    "hashtags": "string", 
                    "reference": "string", 
                    "category": "string"
                }
                ]
                
                Transcrição: ${fullText}
        `;

    console.log("--- Gemini is identifying viral gold... ---");
    console.log(`--- Models in use: ${GEMINI_MODELS.join(", ")} ---`);

    const text = await generateWithRetryAndFallback(prompt);

    // Limpeza de Markdown caso o Gemini retorne com ```json ... ```
    const cleanJson = text.replace(/```json|```/g, "").trim();
    const clips = JSON.parse(cleanJson);

    console.log("--- Viral Clips Found ---");
    console.table(clips);
    fs.writeFileSync(path.join(outputDir, 'selected_clips.json'), JSON.stringify(clips));
    return clips;
}

module.exports = getViralClips;
