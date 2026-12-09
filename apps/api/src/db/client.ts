/**
 * Database connection.
 *
 * @module
 */
import type { PgAsyncDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";

/** Drizzle database, common to node-postgres (production) and PGlite (tests). */
export type Db = PgAsyncDatabase<PgQueryResultHKT>;

/** Creates a node-postgres connection pool for the given URL. */
export const createDb = (databaseUrl: string): Db => drizzle(databaseUrl);
