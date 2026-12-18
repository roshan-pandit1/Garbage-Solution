FROM node:26-slim AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

ARG VITE_SERVER_ORIGIN=http://localhost:5000
ENV VITE_SERVER_ORIGIN=$VITE_SERVER_ORIGIN

COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]