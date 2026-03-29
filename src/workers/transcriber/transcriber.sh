#!/bin/bash
# /home/leandro-novaes/Documents/clipmaker/src/scripts/remote_worker.sh
SSH_OPTS="-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=15"
# --- CONFIGURAÇÕES ---
PC_PROJECT_PATH="/home/leandro-novaes/Documents/video-workers"
VIDEO_NAME=$1
VIDEO_FILE_PATH=$2
PC_IP=$3
PC_USER=$4

# Opções para evitar travamentos de interação (yes/no)

echo "IPPPPPPPPPPPPPPPPPP: $PC_IP"

echo "PC_USER: $PC_USER"

echo "📦 [1/4] Criando ambiente remoto no PC Gamer..."
ssh $SSH_OPTS $PC_USER@$PC_IP "mkdir -p $PC_PROJECT_PATH/artifacts/$VIDEO_NAME"

echo "📤 [2/4] Enviando vídeo para a RTX 3070..."
# rsync envia o vídeo para a pasta do artefato no PC Gamer
rsync -azP -e "ssh $SSH_OPTS" "$VIDEO_FILE_PATH" $PC_USER@$PC_IP:$PC_PROJECT_PATH/artifacts/$VIDEO_NAME/video.mp4

echo "⚙️ [3/4] Executando Transcrição via Executor SH no PC Gamer..."
# IMPORTANTE: Aqui chamamos o seu transcriber.sh que você criou no PC Gamer
ssh $SSH_OPTS $PC_USER@$PC_IP "bash $PC_PROJECT_PATH/transcriber/transcriber.sh $VIDEO_NAME"

# Captura o status da execução do SSH antes de prosseguir
STATUS=$?

if [ $STATUS -eq 0 ]; then
    echo "📥 [4/4] Trazendo resultados de volta para o Servidor..."
    # Puxa tudo o que foi gerado no PC Gamer de volta para a pasta artifacts do servidor
    rsync -azP -e "ssh $SSH_OPTS" $PC_USER@$PC_IP:$PC_PROJECT_PATH/artifacts/$VIDEO_NAME/ ./artifacts/$VIDEO_NAME/

    echo "✅ [OK] Processamento concluído via GPU Remota!"
else
    echo "❌ [ERRO] O processamento no PC Gamer falhou (Código $STATUS)."
    exit 1
fi