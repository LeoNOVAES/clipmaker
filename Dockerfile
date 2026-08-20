FROM node:20-alpine

# 1. Instala dependências do sistema e ferramentas de rede/edição
RUN apk add --no-cache \
    python3 \
    py3-pip \
    ffmpeg \
    curl \
    bash \
    dos2unix \
    openssh-client \
    rsync

# 2. Instala o yt-dlp em um ambiente virtual para evitar conflitos
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip3 install --no-cache-dir --upgrade yt-dlp

WORKDIR /app

# 3. Instala dependências do Node separadamente para aproveitar o cache
COPY package*.json ./
RUN npm install --production

# 4. Copia o restante do código
COPY . .

# 5. Correção de permissões e formato em lote (Nuclear Option)
# Isso limpa todos os scripts de uma vez só
RUN find src/workers -name "*.sh" -exec dos2unix {} + && \
    find src/workers -name "*.sh" -exec chmod +x {} +

# 6. Cria a pasta de artifacts caso ela não venha no COPY (importante para o primeiro mkdir)
RUN mkdir -p artifacts

EXPOSE 3001

CMD ["npm", "start"]
