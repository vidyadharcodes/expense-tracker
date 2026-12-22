# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS ui
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY frontend/ ./
RUN npm run lint -- --deny-warnings && npm test && npm run build

FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /src/backend
COPY backend/.mvn/ .mvn/
COPY backend/mvnw backend/pom.xml ./
COPY backend/src/ src/
COPY --from=ui /src/frontend/dist/ /src/frontend/dist/
RUN --mount=type=cache,target=/root/.m2 sh mvnw -B -ntp -Pbundle-ui verify

FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /src/backend/target/expense-tracker.jar app.jar
COPY deploy/entrypoint.sh /app/entrypoint.sh
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=6 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-8080}/api/health" || exit 1
ENTRYPOINT ["sh","/app/entrypoint.sh"]
