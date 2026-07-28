import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "password",
      "*.password",
      "user.password",
      "body.password",
      "token",
      "*.token",
      "body.token",
      "secret",
      "*.secret",
      "apiKey",
      "*.apiKey",
      "api_key",
      "*.api_key",
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "authorization",
      "headers.authorization",
    ],
    censor: "[REDACTED]",
  },
  base: {
    env: process.env.NODE_ENV || "development",
  },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: { colorize: true },
        },
      }),
});
