# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY public ./public
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/server/data/recordings /app/server/data/portfolio
EXPOSE 3001
VOLUME ["/app/server/data"]
CMD ["node", "server/index.js"]
