import request from "supertest";
import { describe, expect, it } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import type { Db } from "./db/client";
import { buildApp } from "./server";
import { testConfig } from "./test-config";

describe("GET /config", () => {
  it("reports the version of the API package", async () => {
    // /config does not touch the database.
    const app = buildApp({ db: {} as Db, config: testConfig, logRequests: false });
    const res = await request(app).get("/config");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ version: packageJson.version, emailVerification: false, contactEmail: null });
    expect(packageJson.version).toBe("0.3.0-alpha.2");
  });

  it("gives the contact address of the server, when there is one", async () => {
    const config = { ...testConfig, contactEmail: "privacy@example.org" };
    const res = await request(buildApp({ db: {} as Db, config, logRequests: false })).get("/config");
    expect(res.body).toMatchObject({ contactEmail: "privacy@example.org" });
  });
});
