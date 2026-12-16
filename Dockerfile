# Multi-stage production build for SAIGON RUSH (Vite + Three.js -> Nginx)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG RUN_TESTS=false
RUN if [ "$RUN_TESTS" = true ]; then npm test -- --maxWorkers=2; fi
RUN npm run build

FROM nginx:stable-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
