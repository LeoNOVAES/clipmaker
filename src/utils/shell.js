const { spawn } = require('child_process');
const path = require('path');

/**
 * Executa um script shell e repassa os logs via Socket.io
 * @param {string} command - Caminho do script (ex: './script.sh')
 * @param {string[]} args - Argumentos para o script (ex: [videoName])
 * @param {object} io - Instância do Socket.io
 * @param {string} jobId - ID do Job para a sala do Socket
 * @param {string} stage - Nome do estágio para o log (ex: 'TRANSCRIBE')
 */
const execShellWithLogs = (command, args, io, jobId, stage) => {
    console.log(`🎬 Iniciando script: ${command} para o job ${jobId}`);
    
    return new Promise((resolve, reject) => {
        // Resolve o caminho para evitar erro de 'file not found'
        const resolvedPath = path.resolve(command);

        // 'shell: true' ajuda a resolver problemas de ambiente e permissão
        const child = spawn('bash', [resolvedPath, ...args], {
            shell: false, // Usamos 'bash' explicitamente como comando
            cwd: process.cwd() // Garante que o diretório de trabalho seja a raiz
        });

        child.stdout.on('data', (data) => {
            const message = data.toString().trim();
            console.log(`[STDOUT - ${stage}]: ${message}`); // Log no terminal do VSCode
            if (message) {
                io.to(jobId.toString()).emit('pipeline-log', { stage, message, type: 'info' });
            }
        });

        child.stderr.on('data', (data) => {
            const errorMsg = data.toString().trim();
            console.error(`[STDERR - ${stage}]: ${errorMsg}`);
            if (errorMsg) {
                io.to(jobId.toString()).emit('pipeline-log', { stage, message: errorMsg, type: 'error' });
            }
        });

        child.on('close', (code) => {
            console.log(`🏁 Processo ${stage} finalizado com código: ${code}`);
            if (code === 0) resolve();
            else reject(new Error(`O processo ${stage} falhou com código ${code}`));
        });

        child.on('error', (err) => {
            console.error(`💥 Falha ao iniciar processo: ${err.message}`);
            reject(err);
        });
    });
};

module.exports = { execShellWithLogs };