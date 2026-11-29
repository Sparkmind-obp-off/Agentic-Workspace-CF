import { ZodError } from "zod";
import { DomainError } from "../domain/types.js";
import { AuthError } from "../security/auth.js";

export interface ErrorPayload {
  status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500 | 503;
  body: { error: { code: string; message: string; issues?: unknown } };
}

/** Maps internal errors to safe client payloads. Unknown errors never leak details. */
export function toErrorPayload(error: unknown): ErrorPayload {
  if (error instanceof AuthError) {
    return {
      status: error.status,
      body: { error: { code: error.status === 401 ? "unauthorized" : "forbidden", message: error.message } }
    };
  }
  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: {
          code: "invalid_request",
          message: "Request validation failed",
          issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
        }
      }
    };
  }
  if (error instanceof DomainError) {
    const status = ({ not_found: 404, conflict: 409, invalid: 400, forbidden: 403, unavailable: 503 } as const)[error.code];
    return { status, body: { error: { code: error.code, message: error.message } } };
  }
  return { status: 500, body: { error: { code: "internal_error", message: "Internal error" } } };
}
