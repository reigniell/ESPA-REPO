import type { ErrorRequestHandler } from 'express';

/** An error that carries the HTTP status and message to send back to the client. */
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Express error handler: turns thrown errors into `{ error }` JSON responses. */
export const handleErrors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
  } else if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON' });
  } else {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  }
};

function fieldOf(body: unknown, field: string): unknown {
  return typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[field] : undefined;
}

/** Reads a required, non-empty string field from a request body, or throws a 400. */
export function requireString(body: unknown, field: string): string {
  const value = fieldOf(body, field);
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, `"${field}" is required and must be text`);
  }
  return value.trim();
}

/** Reads a required password from a request body as typed: unlike `requireString`, spaces are kept. */
export function requirePassword(body: unknown, field = 'password'): string {
  const value = fieldOf(body, field);
  if (typeof value !== 'string' || value === '') throw new HttpError(400, `"${field}" is required and must be text`);
  return value;
}

/** Reads a required whole-number field within [min, max] from a request body, or throws a 400. */
export function requireInteger(body: unknown, field: string, min: number, max: number): number {
  const value = fieldOf(body, field);
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw new HttpError(400, `"${field}" must be a whole number from ${min} to ${max}`);
  }
  return value as number;
}
