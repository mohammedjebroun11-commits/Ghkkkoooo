FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /fitcombat-server .

FROM alpine:3.20
RUN adduser -D -u 10001 appuser
USER appuser
WORKDIR /app
COPY --from=build /fitcombat-server /app/fitcombat-server
ENV PORT=8080 DB_PATH=/data/fitcombat.db
VOLUME ["/data"]
EXPOSE 8080
ENTRYPOINT ["/app/fitcombat-server"]
