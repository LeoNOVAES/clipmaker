FROM node:20-alpine

RUN apk add --no-cache \
    python3 \
    py3-pip \
    ffmpeg \
    curl

RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip3 install --no-cache-dir yt-dlp

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

RUN mkdir -p artifacts

EXPOSE 3000

CMD ["npm", "start"]