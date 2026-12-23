FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY data ./data
COPY src ./src

USER node
ENTRYPOINT ["node", "/app/src/index.mjs"]
