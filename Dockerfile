FROM node:20-alpine

WORKDIR /app

# Copia apenas os arquivos de dependências primeiro (otimiza o cache do Docker)
COPY package*.json ./

# Instala apenas dependências de produção
RUN npm install --production

# Copia o restante dos arquivos (incluindo a pasta src, config, etc)
COPY . .

# Expõe a porta que seu app usa
EXPOSE 3000

# Inicia o app direto da src
CMD ["npm", "start"]