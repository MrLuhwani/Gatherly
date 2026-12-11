import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import express from "express";
import { createApp } from "./app.js";
import { asyncHandler } from "./middleware/async-handler.js";
import { errorHandler } from "./middleware/error-handler.js";
import { publicEventWhere } from "./routes/public.js";
import { validEventStatusTransition } from "./routes/admin.js";

const webOrigin = "http://localhost:3000";

function isHealthPayload(
  value: unknown,
): value is { status: string; service: string; timestamp: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    typeof value.status === "string" &&
    "service" in value &&
    typeof value.service === "string" &&
    "timestamp" in value &&
    typeof value.timestamp === "string"
  );
}

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  assert(address && typeof address !== "string");

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("health returns application status without checking the database", async () => {
  await withServer(createApp(webOrigin), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    const body: unknown = await response.json();

    assert.equal(response.status, 200);
    assert.ok(isHealthPayload(body));
    assert.deepEqual(Object.keys(body).sort(), [
      "service",
      "status",
      "timestamp",
    ]);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "gatherly-api");
    assert.equal(
      new Date(body.timestamp).toISOString(),
      body.timestamp,
    );
  });
});

test("CORS permits only the configured origin and allows credentials", async () => {
  await withServer(createApp(webOrigin), async (baseUrl) => {
    const allowed = await fetch(`${baseUrl}/health`, {
      headers: { Origin: webOrigin },
    });
    assert.equal(allowed.headers.get("access-control-allow-origin"), webOrigin);
    assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");

    const rejected = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://not-gatherly.example" },
    });
    assert.equal(rejected.headers.get("access-control-allow-origin"), null);
  });
});

test("JSON parser and async route failures use the shared error response", async () => {
  await withServer(createApp(webOrigin), async (baseUrl) => {
    const invalidJson = await fetch(`${baseUrl}/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    assert.equal(invalidJson.status, 400);
    const invalidJsonBody: unknown = await invalidJson.json();
    assert.ok(
      typeof invalidJsonBody === "object" &&
        invalidJsonBody !== null &&
        "error" in invalidJsonBody,
    );
    const parserError = invalidJsonBody.error;
    if (
      typeof parserError !== "object" ||
      parserError === null ||
      !("message" in parserError) ||
      typeof parserError.message !== "string"
    ) {
      throw new Error("Parser error response did not contain a message.");
    }
    assert.match(parserError.message, /JSON/i);
  });

  const failingApp = express();
  failingApp.get(
    "/async-failure",
    asyncHandler(async () => {
      throw new Error("private failure detail");
    }),
  );
  failingApp.use(errorHandler);

  await withServer(failingApp, async (baseUrl) => {
    const failure = await fetch(`${baseUrl}/async-failure`);
    assert.equal(failure.status, 500);
    assert.deepEqual(await failure.json(), {
      error: { message: "Internal server error" },
    });
  });
});

test("public event filters always retain the published status constraint", () => {
  for (const query of [
    {},
    { search: "design" },
    { category: "technology" },
    { format: "ONLINE" },
    { date: "upcoming" },
    { price: "free" },
  ]) {
    const where = publicEventWhere(query);
    assert.equal(where.status, "PUBLISHED");
  }

  assert.equal(
    publicEventWhere({ format: "INVALID" }).format,
    undefined,
  );
});

test("event status transitions reject unsafe changes", () => {
  assert.equal(validEventStatusTransition("DRAFT", "PUBLISHED"), true);
  assert.equal(validEventStatusTransition("PUBLISHED", "CANCELLED"), true);
  assert.equal(validEventStatusTransition("PUBLISHED", "COMPLETED"), true);
  assert.equal(validEventStatusTransition("CANCELLED", "ARCHIVED"), true);
  assert.equal(validEventStatusTransition("COMPLETED", "ARCHIVED"), true);
  assert.equal(validEventStatusTransition("DRAFT", "ARCHIVED"), false);
  assert.equal(validEventStatusTransition("ARCHIVED", "PUBLISHED"), false);
  assert.equal(validEventStatusTransition("CANCELLED", "PUBLISHED"), false);
});

test("unknown routes return a consistent not-found response", async () => {
  await withServer(createApp(webOrigin), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: { message: "Route not found" },
    });
  });

  test("admin management routes require an authenticated administrator", async () => {
    await withServer(createApp(webOrigin), async (baseUrl) => {
      for (const path of [
        "/api/admin/categories",
        "/api/admin/organisers",
        "/api/admin/events",
      ]) {
        const response = await fetch(`${baseUrl}${path}`);
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
          error: { message: "Unauthorized" },
        });
      }
    });
  });

  test("admin session and login routes reject missing credentials", async () => {
    await withServer(createApp(webOrigin), async (baseUrl) => {
      const me = await fetch(`${baseUrl}/api/admin/me`);
      assert.equal(me.status, 401);
      assert.deepEqual(await me.json(), {
        error: { message: "Unauthorized" },
      });

      const login = await fetch(`${baseUrl}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "", password: "" }),
      });
      assert.equal(login.status, 401);
      assert.deepEqual(await login.json(), {
        error: { message: "Email or password is incorrect" },
      });
    });
  });
});