import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import test from "node:test";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import type { UserAuthRepository } from "./routes/users.js";
import { createUserRouter } from "./routes/users.js";
import { createAdminRouter } from "./routes/admin.js";
import { ATTENDEE_COOKIE, type AttendeeUser } from "./middleware/require-user.js";
import { errorHandler } from "./middleware/error-handler.js";

const jwtSecret = "test-attendee-auth-secret-with-enough-entropy";

type TestUser = AttendeeUser & { passwordHash: string };

function createRepository(): UserAuthRepository {
  const users = new Map<string, TestUser>();
  const byEmail = new Map<string, string>();

  return {
    async findByEmail(email) {
      const id = byEmail.get(email);
      return id ? users.get(id) ?? null : null;
    },
    async findById(id) {
      const user = users.get(id);
      if (!user) return null;
      const { id: userId, name, email, emailVerified } = user;
      return { id: userId, name, email, emailVerified };
    },
    async create(data) {
      if (byEmail.has(data.email)) {
        throw Object.assign(new Error("Unique constraint failed"), {
          code: "P2002",
        });
      }
      const user: TestUser = {
        id: `attendee-${users.size + 1}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        emailVerified: false,
      };
      users.set(user.id, user);
      byEmail.set(user.email, user.id);
      return user;
    },
  };
}

function createTestApp(repository: UserAuthRepository) {
  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use("/api/users", createUserRouter(jwtSecret, repository));
  app.use("/api/admin", createAdminRouter(jwtSecret));
  app.use(errorHandler);
  return app;
}

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>,
) {
  const server: Server = createServer(app);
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

function cookieFrom(response: Response) {
  const cookie = response.headers.get("set-cookie");
  assert.ok(cookie);
  return cookie.split(";", 1)[0];
}

test("registration validates fields, normalizes email, and never returns hashes", async () => {
  await withServer(createTestApp(createRepository()), async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "A",
        email: "not-an-email",
        password: "short",
      }),
    });
    assert.equal(invalid.status, 400);

    const registration = await fetch(`${baseUrl}/api/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Gatherly Attendee",
        email: "ATTENDEE@EXAMPLE.COM",
        password: "safe-password-123",
      }),
    });
    assert.equal(registration.status, 201);
    assert.match(cookieFrom(registration), new RegExp(`^${ATTENDEE_COOKIE}=`));
    assert.match(registration.headers.get("set-cookie") ?? "", /HttpOnly/i);

    const body = await registration.json();
    assert.deepEqual(body.user, {
      id: "attendee-1",
      name: "Gatherly Attendee",
      email: "attendee@example.com",
      emailVerified: false,
    });
    assert.equal("passwordHash" in body.user, false);

    const duplicate = await fetch(`${baseUrl}/api/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Another Attendee",
        email: "attendee@example.com",
        password: "safe-password-123",
      }),
    });
    assert.equal(duplicate.status, 409);
    assert.deepEqual(await duplicate.json(), {
      error: { message: "An account with that email already exists" },
    });
  });
});

test("login failures are generic and session endpoints log in, inspect, and log out", async () => {
  const repository = createRepository();
  const user = await repository.create({
    name: "Gatherly Attendee",
    email: "attendee@example.com",
    passwordHash: await bcrypt.hash("safe-password-123", 4),
  });

  await withServer(createTestApp(repository), async (baseUrl) => {
    for (const credentials of [
      { email: "missing@example.com", password: "safe-password-123" },
      { email: user.email, password: "wrong-password-123" },
    ]) {
      const response = await fetch(`${baseUrl}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {
        error: { message: "Email or password is incorrect" },
      });
    }

    const login = await fetch(`${baseUrl}/api/users/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ATTENDEE@EXAMPLE.COM",
        password: "safe-password-123",
      }),
    });
    assert.equal(login.status, 200);
    const attendeeCookie = cookieFrom(login);
    assert.equal("passwordHash" in (await login.json()).user, false);

    const me = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Cookie: attendeeCookie },
    });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: false,
      },
    });

    const logout = await fetch(`${baseUrl}/api/users/logout`, {
      method: "POST",
      headers: { Cookie: attendeeCookie },
    });
    assert.equal(logout.status, 200);
    assert.match(
      logout.headers.get("set-cookie") ?? "",
      /Expires=Thu, 01 Jan 1970/i,
    );
    assert.deepEqual(await logout.json(), { success: true });
  });
});

test("admin and attendee JWT audiences cannot be used in place of each other", async () => {
  await withServer(createTestApp(createRepository()), async (baseUrl) => {
    const attendeeToken = jwt.sign(
      { role: "attendee" },
      jwtSecret,
      {
        subject: "attendee-1",
        issuer: "gatherly",
        audience: "gatherly-attendee",
        expiresIn: "1h",
      },
    );
    const attendeeAsAdmin = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { Cookie: `gatherly_admin=${attendeeToken}` },
    });
    assert.equal(attendeeAsAdmin.status, 401);

    const adminToken = jwt.sign(
      { role: "admin", passwordVersion: 0 },
      jwtSecret,
      {
        subject: "admin-1",
        issuer: "gatherly",
        audience: "gatherly-admin",
        expiresIn: "1h",
      },
    );
    const adminAsAttendee = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Cookie: `${ATTENDEE_COOKIE}=${adminToken}` },
    });
    assert.equal(adminAsAttendee.status, 401);
  });
});
