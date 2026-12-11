import assert from "node:assert/strict";
import test from "node:test";
import {
  parseServerEnvironment,
  publicEnvironmentSchema,
} from "./index.js";

const validEnvironment = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/gatherly",
};

test("server environment applies safe local defaults", () => {
  assert.deepEqual(parseServerEnvironment(validEnvironment), {
    NODE_ENV: "development",
    PORT: 4000,
    WEB_ORIGIN: "http://localhost:3000",
    DATABASE_URL: validEnvironment.DATABASE_URL,
    JWT_SECRET: "development-only-secret-change-me-123456",
  });
});

test("invalid required server environment values stop startup clearly", () => {
  assert.throws(
    () => parseServerEnvironment({ ...validEnvironment, PORT: "70000" }),
    /PORT: Too big/,
  );
  assert.throws(
    () =>
      parseServerEnvironment({
        ...validEnvironment,
        DATABASE_URL: "https://example.com/database",
      }),
    /DATABASE_URL: Must be a PostgreSQL connection URL/,
  );
  assert.throws(() => parseServerEnvironment({}), /DATABASE_URL:/);
});

test("public API URL accepts HTTP origins and rejects invalid schemes", () => {
  assert.equal(
    publicEnvironmentSchema.safeParse({
      NEXT_PUBLIC_API_URL: "http://localhost:4000",
    }).success,
    true,
  );
  assert.equal(
    publicEnvironmentSchema.safeParse({
      NEXT_PUBLIC_API_URL: "ftp://localhost:4000",
    }).success,
    false,
  );
});