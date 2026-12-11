import bcrypt from "bcryptjs";
import type { Request, RequestHandler, Response } from "express";
import { Router } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/async-handler.js";

export const ADMIN_COOKIE = "gatherly_admin";
export type AdminPayload = JwtPayload & {
  sub: string;
  passwordVersion: number;
};

declare global {
  namespace Express {
    interface Request {
      adminUser?: { id: string; name: string; email: string };
    }
  }
}

function unauthorized(response: Response) {
  response.status(401).json({ error: { message: "Unauthorized" } });
}

export function createAdminRouter(jwtSecret: string) {
  const router = Router();

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 8 * 60 * 60 * 1000,
  };

  const requireAdmin: RequestHandler = (request, response, next) => {
    const token = request.cookies?.[ADMIN_COOKIE];
    if (typeof token !== "string") {
      unauthorized(response);
      return;
    }

    void (async () => {
      try {
        const payload = jwt.verify(token, jwtSecret) as AdminPayload;
        if (
          typeof payload.sub !== "string" ||
          typeof payload.passwordVersion !== "number"
        ) {
          unauthorized(response);
          return;
        }

        const admin = await prisma.adminUser.findUnique({
          where: { id: payload.sub },
          select: { id: true, name: true, email: true, passwordVersion: true },
        });
        if (!admin || admin.passwordVersion !== payload.passwordVersion) {
          unauthorized(response);
          return;
        }

        request.adminUser = { id: admin.id, name: admin.name, email: admin.email };
        next();
      } catch {
        unauthorized(response);
      }
    })();
  };

  router.post(
    "/login",
    asyncHandler(async (request: Request, response: Response) => {
      const email =
        typeof request.body?.email === "string"
          ? request.body.email.trim().toLowerCase()
          : "";
      const password =
        typeof request.body?.password === "string" ? request.body.password : "";

      const admin = email
        ? await prisma.adminUser.findUnique({ where: { email } })
        : null;
      const passwordMatches =
        admin !== null && (await bcrypt.compare(password, admin.passwordHash));

      if (!admin || !passwordMatches) {
        response.status(401).json({
          error: { message: "Email or password is incorrect" },
        });
        return;
      }

      const token = jwt.sign(
        { passwordVersion: admin.passwordVersion },
        jwtSecret,
        { subject: admin.id, expiresIn: "8h", issuer: "gatherly" },
      );
      response.cookie(ADMIN_COOKIE, token, cookieOptions);
      response.status(200).json({
        admin: { id: admin.id, name: admin.name, email: admin.email },
      });
    }),
  );

  router.post(
    "/logout",
    (_request: Request, response: Response) => {
      response.clearCookie(ADMIN_COOKIE, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
      response.status(200).json({ success: true });
    },
  );

  router.get(
    "/me",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      response.status(200).json({ admin: request.adminUser });
    }),
  );

  router.post(
    "/change-password",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const adminId = request.adminUser?.id;
      const currentPassword =
        typeof request.body?.currentPassword === "string"
          ? request.body.currentPassword
          : "";
      const newPassword =
        typeof request.body?.newPassword === "string"
          ? request.body.newPassword
          : "";

      if (!adminId) {
        unauthorized(response);
        return;
      }
      if (newPassword.length < 16 || newPassword.length > 256) {
        response.status(400).json({
          error: { message: "New password must contain 16 to 256 characters" },
        });
        return;
      }

      const admin = await prisma.adminUser.findUnique({ where: { id: adminId } });
      if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
        response.status(400).json({
          error: { message: "Current password is incorrect" },
        });
        return;
      }
      if (await bcrypt.compare(newPassword, admin.passwordHash)) {
        response.status(400).json({
          error: { message: "New password must be different from the current password" },
        });
        return;
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      const updated = await prisma.adminUser.update({
        where: { id: adminId },
        data: {
          passwordHash,
          passwordVersion: { increment: 1 },
        },
      });

      await prisma.auditLog.create({
        data: {
          adminUserId: adminId,
          action: "ADMIN_PASSWORD_CHANGED",
          entityType: "AdminUser",
          entityId: adminId,
        },
      });

      const token = jwt.sign(
        { passwordVersion: updated.passwordVersion },
        jwtSecret,
        { subject: updated.id, expiresIn: "8h", issuer: "gatherly" },
      );
      response.cookie(ADMIN_COOKIE, token, cookieOptions);
      response.status(200).json({ success: true });
    }),
  );

  return router;
}
