# Ba chặng: build web, build server, rồi image chạy.
# Image chạy vẫn cần bộ Go và Node, vì bộ chấm phải biên dịch và chạy bài của người học.

FROM node:26-slim AS web
WORKDIR /src/app
# Chép package trước, code sau: đổi code thì layer npm ci vẫn dùng lại được.
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
# tracks.json và mã nguồn đủ để build, bài học được đọc lúc chạy.
RUN npm run build

FROM golang:1.27-bookworm AS server
WORKDIR /src/server
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -o /out/santap ./cmd/santap

FROM golang:1.27-bookworm
COPY --from=node:26-slim /usr/local/bin/node /usr/local/bin/node
RUN useradd --create-home --uid 10001 hoc && mkdir -p /data && chown hoc /data
WORKDIR /srv
COPY --from=server /out/santap ./santap
COPY --from=web /src/app/dist ./web
COPY content/ ./content/
ENV ADDR=0.0.0.0:8088 CONTENT_DIR=/srv/content WEB_DIR=/srv/web DB_PATH=/data/santap.db
USER hoc
EXPOSE 8088
CMD ["./santap"]
