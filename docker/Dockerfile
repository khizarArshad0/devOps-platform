FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

COPY --chown=node:node server.js ./

ENV HOST=0.0.0.0
ENV PORT=4000

EXPOSE 4000

USER node

CMD ["node", "server.js"]
