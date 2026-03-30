const express = require('express');
const router = express.Router();
const videoController = require('./videoContoller');
const multer = require('multer'); // Certifique-se de que está importado
const path = require('path');
const fs = require('fs');

// 1. Defina o storage primeiro
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Use path.join para garantir compatibilidade com Linux/Windows
        const tempDir = path.join(__dirname, '../../artifacts/temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }
        cb(null, tempDir);
    },
    filename: (req, file, cb) => {
        // Evita caracteres estranhos no nome do arquivo temporário
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

// 2. Agora crie a instância do multer usando o storage definido acima
const upload = multer({ storage: storage });

// --- ROTAS ---

// Inicia o processo por URL (YouTube)
router.post('/start', videoController.startPipeline);

// Inicia o processo por Upload Manual
// O campo no Postman DEVE se chamar 'video'
router.post('/start-manual', upload.single('video'), videoController.uploadManualVideo);

router.post('/publish', videoController.publish);
router.post('/auth', videoController.authYoutube);
router.get('/status/:id', videoController.getJobStatus);
router.get('/jobs', videoController.getJobs);

module.exports = router;