/**
 * Request validation with TypeBox schemas.
 *
 * @module
 */
import type { RequestHandler } from "express";
import type { Static, TSchema } from "typebox";
import { Compile } from "typebox/compile";
import { HttpError } from "./http-error";

/**
 * Middleware that checks `req.body` against a schema, and types it for the next handlers.
 *
 * @throws {@link HttpError} 400 `invalid_request` with the list of errors in `details`.
 *
 * @example
 * ```ts
 * router.post("/login", validateBody(LoginRequest), (req, res) => { req.body.email; });
 * ```
 */
export const validateBody = <T extends TSchema>(schema: T): RequestHandler<Record<string, string>, unknown, Static<T>> => {
  const validator = Compile(schema);
  return (req, _res, next) => {
    if (validator.Check(req.body)) {
      next();
      return;
    }
    const details = validator.Errors(req.body).map(({ instancePath, message }) => ({ path: instancePath, message }));
    next(new HttpError(400, "invalid_request", details));
  };
};

/**
 * Middleware that checks `req.query` against a schema, and types it for the next handlers.
 *
 * @throws {@link HttpError} 400 `invalid_request` with the list of errors in `details`.
 */
export const validateQuery = <T extends TSchema>(
  schema: T,
): RequestHandler<Record<string, string>, unknown, unknown, Static<T>> => {
  const validator = Compile(schema);
  return (req, _res, next) => {
    if (validator.Check(req.query)) {
      next();
      return;
    }
    const details = validator.Errors(req.query).map(({ instancePath, message }) => ({ path: instancePath, message }));
    next(new HttpError(400, "invalid_request", details));
  };
};
