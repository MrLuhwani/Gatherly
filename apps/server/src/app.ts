import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/error-handler.js";
import { createPublicRouter } from "./routes/public.js";
import { createAdminRouter } from "./routes/admin.js";
import { createUserRouter } from "./routes/users.js";

export function createApp(
  webOrigin: string,
  jwtSecret = "development-only-secret-change-me-123456",
) {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        callback(null, requestOrigin === webOrigin ? webOrigin : false);
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json());

  app.get("/health", (_request, response) => {
    response.status(200).json({
      status: "ok",
      service: "gatherly-api",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/public", createPublicRouter(jwtSecret));
  app.use("/api/admin", createAdminRouter(jwtSecret));
  app.use("/api/users", createUserRouter(jwtSecret));

  app.use((_request, response) => {
    response.status(404).json({ error: { message: "Route not found" } });
  });
  app.use(errorHandler);

  return app;
}