/**
 * HTTP routes of the `/applications` module. Every route requires a session.
 *
 * @module
 */
import {
  CreateApplicationRequest,
  ListApplicationsQuery,
  UpdateApplicationRequest,
  Uuid,
} from "@jobist/shared";
import { Router, type RequestHandler } from "express";
import { Compile } from "typebox/compile";
import { HttpError } from "../../lib/http-error";
import { validateBody, validateQuery } from "../../lib/validate";
import type { ApplicationsService } from "./applications.service";

/** Options of {@link applicationsRoutes}. */
export interface ApplicationsRoutesOptions {
  service: ApplicationsService;
  /** Session middleware (`requireAuth`), which sets `res.locals.auth`. */
  requireAuth: RequestHandler;
}

const uuid = Compile(Uuid);

/** Rejects an `:id` that is not a UUID with a 404, like an unknown application (and before reaching PostgreSQL). */
const checkId: RequestHandler<{ id: string }> = (req, _res, next) => {
  next(uuid.Check(req.params.id) ? undefined : new HttpError(404, "not_found"));
};

/**
 * Creates the router of the application routes:
 *
 * - `GET /`: applications of the user, most recently updated first (`?urlIndex=` to look for a URL).
 * - `POST /`: creates an application (201).
 * - `PUT /:id`: replaces its encrypted content, with optimistic locking on `revision`.
 * - `DELETE /:id`: deletes it, permanently (204).
 */
export const applicationsRoutes = ({ service, requireAuth }: ApplicationsRoutesOptions) => {
  const router = Router();
  router.use(requireAuth);

  router.get("/", validateQuery(ListApplicationsQuery), async (req, res) => {
    res.json(await service.list(res.locals.auth, req.query.urlIndex));
  });

  router.post("/", validateBody(CreateApplicationRequest), async (req, res) => {
    res.status(201).json(await service.create(res.locals.auth, req.body));
  });

  router.put("/:id", checkId, validateBody(UpdateApplicationRequest), async (req, res) => {
    res.json(await service.update(res.locals.auth, req.params.id, req.body));
  });

  router.delete("/:id", checkId, async (req, res) => {
    await service.remove(res.locals.auth, req.params.id);
    res.status(204).end();
  });

  return router;
};
