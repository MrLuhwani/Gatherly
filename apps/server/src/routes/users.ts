import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { Router } from "express";
import jwt from "jsonwebtoken";
import type { User } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { createRequireUser, ATTENDEE_COOKIE, type AttendeeUser } from "../middleware/require-user.js";
import { asyncHandler } from "../middleware/async-handler.js";

type UserAccount = Pick<
  User,
  "id" | "name" | "email" | "passwordHash" | "emailVerified"
>;

export interface UserAuthRepository {
  findByEmail(email: string): Promise<UserAccount | null>;
  findById(id: string): Promise<AttendeeUser | null>;
  create(data: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<UserAccount>;
}

const prismaUserRepository: UserAuthRepository = {
  findByEmail: (email) =>
    prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        emailVerified: true,
      },
    }),
  findById: (id) =>
    prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, emailVerified: true },
    }),
  create: (data) => prisma.user.create({ data }),
};

function isPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error
    ? error.code === code
    : false;
}

function publicUser(user: UserAccount): AttendeeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
  };
}

function issueCookie(response: Response, user: UserAccount, jwtSecret: string) {
  const token = jwt.sign(
    { role: "attendee" },
    jwtSecret,
    {
      subject: user.id,
      expiresIn: "8h",
      issuer: "gatherly",
      audience: "gatherly-attendee",
    },
  );
  response.cookie(ATTENDEE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000,
  });
}

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function createUserRouter(
  jwtSecret: string,
  users: UserAuthRepository = prismaUserRepository,
) {
  const router = Router();
  const requireUser = createRequireUser(jwtSecret, users.findById);

  router.post(
    "/register",
    asyncHandler(async (request: Request, response: Response) => {
      const name =
        typeof request.body?.name === "string" ? request.body.name.trim() : "";
      const email =
        typeof request.body?.email === "string"
          ? request.body.email.trim().toLowerCase()
          : "";
      const password =
        typeof request.body?.password === "string" ? request.body.password : "";

      if (name.length < 2 || name.length > 120) {
        response.status(400).json({
          error: { message: "Name must contain 2 to 120 characters" },
        });
        return;
      }
      if (!validEmail(email)) {
        response.status(400).json({
          error: { message: "Enter a valid email address" },
        });
        return;
      }
      if (password.length < 8 || password.length > 256) {
        response.status(400).json({
          error: { message: "Password must contain 8 to 256 characters" },
        });
        return;
      }

      if (await users.findByEmail(email)) {
        response.status(409).json({
          error: { message: "An account with that email already exists" },
        });
        return;
      }

      try {
        const passwordHash = await bcrypt.hash(password, 12);
        const user = await users.create({ name, email, passwordHash });
        issueCookie(response, user, jwtSecret);
        response.status(201).json({ user: publicUser(user) });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "An account with that email already exists" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.post(
    "/login",
    asyncHandler(async (request: Request, response: Response) => {
      const email =
        typeof request.body?.email === "string"
          ? request.body.email.trim().toLowerCase()
          : "";
      const password =
        typeof request.body?.password === "string" ? request.body.password : "";
      const user = email ? await users.findByEmail(email) : null;
      const passwordMatches =
        user !== null && (await bcrypt.compare(password, user.passwordHash));

      if (!user || !passwordMatches) {
        response.status(401).json({
          error: { message: "Email or password is incorrect" },
        });
        return;
      }

      issueCookie(response, user, jwtSecret);
      response.status(200).json({ user: publicUser(user) });
    }),
  );

  router.post("/logout", (_request, response) => {
    response.clearCookie(ATTENDEE_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    response.status(200).json({ success: true });
  });

  router.get(
    "/me",
    requireUser,
    asyncHandler(async (request: Request, response: Response) => {
      response.status(200).json({ user: request.attendeeUser });
    }),
  );

  return router;
}
