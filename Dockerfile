FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY src/index.mjs ./src/index.mjs

USER node
ENTRYPOINT ["node", "/app/src/index.mjs"]
