# Estágio 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Copia arquivos de dependências
COPY package*.json ./

# Instala TODAS as dependências (incluindo as de desenvolvimento para fazer o build)
RUN npm install

# Copia o restante do código
COPY . .

# Gera a pasta dist (executa o script de build do package.json)
RUN npm run build

# Estágio 2: Produção
FROM node:20-alpine
WORKDIR /app

# Copia apenas o que é estritamente necessário para rodar
COPY package*.json ./
COPY --from=builder /app/dist ./dist

# Instala apenas as dependências de produção para manter a imagem leve
RUN npm install --production

# Define a porta (ajuste se necessário)
EXPOSE 3000

CMD ["npm", "start"]