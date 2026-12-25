FROM node:20-alpine AS base
RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ ./packages/
COPY apps/api/ ./apps/api/

RUN pnpm install --frozen-lockfile=false

RUN pnpm --filter @autopilot/shared run build
RUN pnpm --filter @autopilot/config run build
RUN pnpm --filter @autopilot/database run generate
RUN pnpm --filter @autopilot/database run build
RUN pnpm --filter @autopilot/workflow-engine run build
RUN pnpm --filter @autopilot/ai run build
RUN pnpm --filter @autopilot/nodes run build
RUN pnpm --filter @autopilot/api run build

EXPOSE 4000

CMD ["pnpm", "--filter", "@autopilot/api", "start"]
