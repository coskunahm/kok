FROM node:20-alpine
WORKDIR /app
COPY server.js ornek.js vitrin.js lime.js arama.js ./
COPY public ./public
ENV HOST=0.0.0.0 PORT=3000 BASE_PATH=/proje DATA_DIR=/data \
    ALLOWED_HOSTS=kok.ahmetcoskun.net SECURE_COOKIE=1 TRUST_PROXY=1
ENV ID_OZET_ADMIN=4a3fac6c0396504352047b4802f29cea26f14a96a8675f2ed6849fc703809238 \
    ID_OZET_EKIP=6891cad77eba8126365168620dee81dffc26d20902fcca73fbdcedeacd587dcf
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
