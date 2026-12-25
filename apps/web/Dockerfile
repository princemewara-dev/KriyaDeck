FROM node:20-alpine AS base
RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ ./packages/
COPY apps/web/ ./apps/web/

RUN pnpm install --frozen-lockfile=false

RUN pnpm --filter @autopilot/shared run build
RUN pnpm --filter @autopilot/web run build

EXPOSE 3000

CMD ["pnpm", "--filter", "@autopilot/web", "start"]
