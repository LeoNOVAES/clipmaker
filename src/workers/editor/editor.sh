#!/bin/bash

# --- CONFIGURAÇÕES DE CONEXÃO ---
PC_PROJECT_PATH="/home/leandro-novaes/Documents/video-workers"
SSH_OPTS="-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=15"
# --- ARGUMENTOS ---
# $1: Nome do vídeo (ex: sidao_10_melhores)
# $2: Caminho absoluto do vídeo no servidor (caso precise reenviar)
VIDEO_NAME=$1
VIDEO_FILE_PATH=$2
PC_IP=$3
PC_USER=$4

if [ -z "$VIDEO_NAME" ] || [ "$VIDEO_NAME" == "undefined" ]; then
    echo "❌ ERRO: VIDEO_NAME não foi fornecido ao script de edição."
    exit 1
fi

echo "🎬 --- INICIANDO ETAPA DE EDIÇÃO REMOTA (RTX 3070) ---"

# 1. Garantir que a pasta do artefato existe no PC Gamer
ssh $SSH_OPTS $PC_USER@$PC_IP "mkdir -p $PC_PROJECT_PATH/artifacts/$VIDEO_NAME"

# 2. Enviar Metadados (JSONs gerados pela IA no servidor)
echo "📤 Enviando selected_clips.json e transcription_translated.json..."
rsync -azP -e "ssh $SSH_OPTS" \
    "artifacts/$VIDEO_NAME/selected_clips.json" \
    "artifacts/$VIDEO_NAME/transcription_translated.json" \
    $PC_USER@$PC_IP:$PC_PROJECT_PATH/artifacts/$VIDEO_NAME/

# 3. Verificar se o vídeo já está lá (evita reenvio desnecessário se a transcrição já rodou)
echo "🔍 Verificando se o vídeo original já existe no PC Gamer..."
ssh $SSH_OPTS $PC_USER@$PC_IP "[ -f $PC_PROJECT_PATH/artifacts/$VIDEO_NAME/video.mp4 ]"
if [ $? -ne 0 ]; then
    echo "📤 Vídeo não encontrado no PC. Enviando agora..."
    rsync -azP -e "ssh $SSH_OPTS" "$VIDEO_FILE_PATH" $PC_USER@$PC_IP:$PC_PROJECT_PATH/artifacts/$VIDEO_NAME/video.mp4
fi

# 4. Disparar o Editor Node.js no PC Gamer
echo "⚙️  Executando index.js via editor.sh remoto..."
ssh $SSH_OPTS $PC_USER@$PC_IP "cd $PC_PROJECT_PATH && /usr/bin/node editor/video-editor.js $VIDEO_NAME"

# --- SINCRONIZAÇÃO DE RETORNO ---
if [ $? -eq 0 ]; then
    echo "📥 Edição concluída! Trazendo clipes renderizados para o i5..."
    # O rsync vai trazer os novos .mp4 gerados e o log
    rsync -azP -e "ssh $SSH_OPTS" $PC_USER@$PC_IP:$PC_PROJECT_PATH/artifacts/$VIDEO_NAME/ ./artifacts/$VIDEO_NAME/
    
    echo "🧹 Limpando o PC Gamer para o próximo job..."
    ssh $SSH_OPTS $PC_USER@$PC_IP "rm -rf $PC_PROJECT_PATH/artifacts/$VIDEO_NAME"
    
    echo "✨ [SUCESSO] Todos os clipes estão no servidor."
else
    echo "💥 [ERRO] A renderização na GPU falhou."
    exit 1
fi