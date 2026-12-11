import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import { parseAdminSeedValues } from "./admin-seed.js";

const validValues = {
  ADMIN_SEED_NAME: "Gatherly Admin",
  ADMIN_SEED_EMAIL: "ADMIN@EXAMPLE.COM",
  ADMIN_SEED_PASSWORD: "Correct-Horse_42!Lantern",
};

test("administrator seed values are normalized before use", () => {
  assert.deepEqual(parseAdminSeedValues(validValues), {
    name: "Gatherly Admin",
    email: "admin@example.com",
    password: validValues.ADMIN_SEED_PASSWORD,
  });
});

test("administrator seed refuses missing and insecure credentials", () => {
  assert.throws(() => parseAdminSeedValues({}), /ADMIN_SEED_PASSWORD is required/);
  assert.throws(
    () =>
      parseAdminSeedValues({
        ...validValues,
        ADMIN_SEED_PASSWORD: "password123",
      }),
    /must contain 16 to 256 characters/,
  );
  assert.throws(
    () =>
      parseAdminSeedValues({
        ...validValues,
        ADMIN_SEED_PASSWORD: "GatherlyAdmin1234!",
      }),
    /common or placeholder value|email name/,
  );
});

test("administrator passwords use bcrypt comparisons", async () => {
  const hash = await bcrypt.hash("Correct-Horse_42!Lantern", 12);
  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(await bcrypt.compare("Correct-Horse_42!Lantern", hash), true);
  assert.equal(await bcrypt.compare("wrong-password", hash), false);
});
