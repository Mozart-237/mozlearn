# Image minimale : Node 22 sur Alpine, aucune dépendance npm, exécution sans privilèges.
FROM node:22-alpine
ENV NODE_ENV=production DB_PATH=/data/mozlearn.db PORT=8080
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY admin ./admin
COPY scripts ./scripts
RUN mkdir -p /data /backups && chown -R node:node /data /backups /app
USER node
VOLUME ["/data", "/backups"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "src/index.mjs"]
