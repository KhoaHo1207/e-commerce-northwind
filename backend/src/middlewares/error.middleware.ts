import type { NextFunction, Request, Response } from "express";
import { AppError } from "@/utils/app-error.js";
import { getEnv } from "@/lib/env.js";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const env = getEnv();

  const statusCode =
    err instanceof AppError
      ? err.statusCode
      : err instanceof Error &&
          "statusCode" in err &&
          typeof err.statusCode === "number"
        ? err.statusCode
        : 500;

  const message =
    err instanceof AppError
      ? err.message
      : statusCode < 500 && err instanceof Error
        ? err.message
        : "Internal server error";

  const details = err instanceof AppError ? err.details : undefined;

  if (statusCode >= 500) {
    console.error("Unhandled error:", err);
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(details !== undefined ? { details } : {}),
    ...(env.NODE_ENV !== "production" &&
      err instanceof Error && { stack: err.stack }),
  });
}
