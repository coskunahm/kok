FROM node:20-alpine
WORKDIR /app
COPY server.js ornek.js vitrin.js lime.js ./
COPY public ./public
ENV HOST=0.0.0.0 PORT=3000 BASE_PATH=/proje DATA_DIR=/data \
    ALLOWED_HOSTS=kok.ahmetcoskun.net SECURE_COOKIE=1 TRUST_PROXY=1
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
