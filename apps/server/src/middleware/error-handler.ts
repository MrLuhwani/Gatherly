import type { ErrorRequestHandler } from "express";

function isClientError(
  error: unknown,
): error is Error & { status: number } {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  );
}

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const statusCode = isClientError(error) ? error.status : 500;
  const message = isClientError(error)
    ? error.message
    : "Internal server error";

  if (statusCode >= 500) {
    console.error(error);
  }

  response.status(statusCode).json({ error: { message } });
};