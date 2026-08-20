const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require("path");

require('dotenv').config();

const googleKey = process.env.GOOGLE_KEY;
const genAI = new GoogleGenerativeAI(googleKey);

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
    try {
        const model = await genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        const outputDir = path.join(__dirname, '../../../artifacts', job.videoName);
        const transcriptionData =  fs.readFileSync(path.join(outputDir, 'transcription.json'), 'utf8');
        const transcription = JSON.parse(transcriptionData);
        if (!fs.existsSync(path.join(outputDir, 'transcription.json'))) {
            console.error("Trancrisionis required!");
            return;
        }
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

        const result = await model.generateContent(prompt);
        const response = result.response;
        let text = response.text();

        // Limpeza de Markdown caso o Gemini retorne com ```json ... ```
        const cleanJson = text.replace(/```json|```/g, "").trim();
        const clips = JSON.parse(cleanJson);

        console.log("--- Viral Clips Found ---");
        console.table(clips);
        fs.writeFileSync(path.join(outputDir, 'selected_clips.json'), JSON.stringify(clips));
        return clips;
    } catch (error) {
        console.error("Error with Gemini API:", error);
    }
}

module.exports = getViralClips;
