FROM node:18-alpine AS builder

WORKDIR /app

# 拷贝依赖并安装
COPY package*.json ./
RUN npm install

# 拷贝源码
COPY . .

# 构建 Next.js
RUN npm run build

# -------- 构建运行镜像 --------
FROM node:18-alpine AS runner

WORKDIR /app

# 复制构建产物
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npx", "next", "start"]
