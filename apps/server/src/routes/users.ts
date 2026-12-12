import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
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
  createEmailVerificationToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  confirmEmailVerificationToken(tokenHash: string, now: Date): Promise<boolean>;
  resetPasswordWithToken(tokenHash: string, passwordHash: string, now: Date): Promise<boolean>;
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
  createEmailVerificationToken: async (userId, tokenHash, expiresAt) => {
    await prisma.$transaction([
      prisma.emailVerificationToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      }),
      prisma.emailVerificationToken.create({
        data: { userId, tokenHash, expiresAt },
      }),
    ]);
  },
  createPasswordResetToken: async (userId, tokenHash, expiresAt) => {
    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: { userId, tokenHash, expiresAt },
      }),
    ]);
  },
  confirmEmailVerificationToken: async (tokenHash, now) =>
    prisma.$transaction(async (transaction) => {
      const token = await transaction.emailVerificationToken.findUnique({
        where: { tokenHash },
      });
      if (!token || token.consumedAt !== null || token.expiresAt <= now) {
        return false;
      }
      await transaction.emailVerificationToken.update({
        where: { id: token.id },
        data: { consumedAt: now },
      });
      await transaction.user.update({
        where: { id: token.userId },
        data: { emailVerified: true },
      });
      return true;
    }),
  resetPasswordWithToken: async (tokenHash, passwordHash, now) =>
    prisma.$transaction(async (transaction) => {
      const token = await transaction.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (!token || token.consumedAt !== null || token.expiresAt <= now) {
        return false;
      }
      await transaction.passwordResetToken.update({
        where: { id: token.id },
        data: { consumedAt: now },
      });
      await transaction.passwordResetToken.updateMany({
        where: { userId: token.userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await transaction.user.update({
        where: { id: token.userId },
        data: { passwordHash },
      });
      return true;
    }),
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

export type EmailService = (
  to: string,
  subject: string,
  text: string,
) => Promise<void>;

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

function rawToken(): string {
  return randomBytes(32).toString("base64url");
}

async function resendEmail(
  emailService: EmailService,
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  try {
    await emailService(to, subject, text);
  } catch (error) {
    console.error("Transactional email delivery failed", error);
  }
}

const defaultEmailService: EmailService = async (to, subject, text) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL ?? "Gatherly <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend returned status ${response.status}`);
  }
};

export function createUserRouter(
  jwtSecret: string,
  users: UserAuthRepository = prismaUserRepository,
  emailService: EmailService = defaultEmailService,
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
        const verificationToken = rawToken();
        await users.createEmailVerificationToken(
          user.id,
          hashToken(verificationToken),
          new Date(Date.now() + 24 * 60 * 60 * 1000),
        );
        const webUrl =
          process.env.WEB_ORIGIN ?? "http://localhost:3000";
        void resendEmail(
          emailService,
          user.email,
          "Verify your Gatherly email",
          `Verify your email address: ${webUrl.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(verificationToken)}`,
        );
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

  router.post(
    "/verification/resend",
    requireUser,
    asyncHandler(async (request: Request, response: Response) => {
      const user = request.attendeeUser;
      if (user && !user.emailVerified) {
        const verificationToken = rawToken();
        await users.createEmailVerificationToken(
          user.id,
          hashToken(verificationToken),
          new Date(Date.now() + 24 * 60 * 60 * 1000),
        );
        const webUrl = process.env.WEB_ORIGIN ?? "http://localhost:3000";
        void resendEmail(
          emailService,
          user.email,
          "Verify your Gatherly email",
          `Verify your email address: ${webUrl.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(verificationToken)}`,
        );
      }
      response.status(200).json({
        success: true,
        message: "If a verification request is needed, it has been sent",
      });
    }),
  );

  router.post(
    "/verify-email",
    asyncHandler(async (request: Request, response: Response) => {
      const token =
        typeof request.body?.token === "string" ? request.body.token.trim() : "";
      if (!token) {
        response.status(400).json({
          error: { message: "Enter the verification token" },
        });
        return;
      }

      const confirmed = await users.confirmEmailVerificationToken(
        hashToken(token),
        new Date(),
      );
      if (!confirmed) {
        response.status(400).json({
          error: { message: "This verification link is invalid or has expired" },
        });
        return;
      }
      response.status(200).json({ success: true });
    }),
  );

  router.post(
    "/password-reset/request",
    asyncHandler(async (request: Request, response: Response) => {
      const email =
        typeof request.body?.email === "string"
          ? request.body.email.trim().toLowerCase()
          : "";
      const user = email ? await users.findByEmail(email) : null;

      if (user) {
        const resetToken = rawToken();
        await users.createPasswordResetToken(
          user.id,
          hashToken(resetToken),
          new Date(Date.now() + 60 * 60 * 1000),
        );
        const webUrl = process.env.WEB_ORIGIN ?? "http://localhost:3000";
        void resendEmail(
          emailService,
          user.email,
          "Reset your Gatherly password",
          `Reset your password: ${webUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(resetToken)}`,
        );
      }

      response.status(200).json({
        success: true,
        message: "If an account exists, password reset instructions have been sent",
      });
    }),
  );

  router.post(
    "/password-reset/confirm",
    asyncHandler(async (request: Request, response: Response) => {
      const token =
        typeof request.body?.token === "string" ? request.body.token.trim() : "";
      const password =
        typeof request.body?.password === "string" ? request.body.password : "";

      if (!token) {
        response.status(400).json({
          error: { message: "Enter the password reset token" },
        });
        return;
      }
      if (password.length < 8 || password.length > 256) {
        response.status(400).json({
          error: { message: "Password must contain 8 to 256 characters" },
        });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const reset = await users.resetPasswordWithToken(
        hashToken(token),
        passwordHash,
        new Date(),
      );
      if (!reset) {
        response.status(400).json({
          error: { message: "This reset link is invalid or has expired" },
        });
        return;
      }
      response.status(200).json({ success: true });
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
