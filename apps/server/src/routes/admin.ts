import bcrypt from "bcryptjs";
import type { Request, RequestHandler, Response } from "express";
import { Router } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { slugify } from "@gatherly/shared";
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

function textValue(value: unknown, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  return text.length <= maximum ? text : null;
}

function optionalText(value: unknown, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length <= maximum ? (text || null) : null;
}

function normaliseSlug(value: unknown, name: unknown, maximum: number): string | null {
  const supplied = typeof value === "string" ? value : "";
  const source = supplied.trim() || (typeof name === "string" ? name : "");
  const slug = slugify(source);
  return slug && slug.length <= maximum ? slug : null;
}

function validEmail(value: string | null): boolean {
  return value === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validHttpUrl(value: string | null): boolean {
  if (value === null) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error
    ? error.code === code
    : false;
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

  router.get(
    "/categories",
    requireAdmin,
    asyncHandler(async (_request: Request, response: Response) => {
      const categories = await prisma.eventCategory.findMany({
        orderBy: [{ name: "asc" }, { id: "asc" }],
      });
      response.status(200).json({ categories });
    }),
  );

  router.post(
    "/categories",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const name = textValue(request.body?.name, 120);
      const slug = normaliseSlug(request.body?.slug, request.body?.name, 140);
      const description = optionalText(request.body?.description, 5000);
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : true;

      if (!name || !slug) {
        response.status(400).json({
          error: { message: "Name is required and slug must contain 140 characters or fewer" },
        });
        return;
      }

      try {
        const category = await prisma.eventCategory.create({
          data: { name, slug, description, isActive },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "CATEGORY_CREATED",
            entityType: "EventCategory",
            entityId: category.id,
          },
        });
        response.status(201).json({ category });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "A category with that name or slug already exists" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.put(
    "/categories/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const existing = await prisma.eventCategory.findUnique({
        where: { id: request.params.id },
      });
      if (!existing) {
        response.status(404).json({ error: { message: "Category not found" } });
        return;
      }

      const name = textValue(request.body?.name, 120);
      const slug = normaliseSlug(request.body?.slug, request.body?.name, 140);
      const description = optionalText(request.body?.description, 5000);
      if (!name || !slug) {
        response.status(400).json({
          error: { message: "Name is required and slug must contain 140 characters or fewer" },
        });
        return;
      }
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : existing.isActive;

      try {
        const category = await prisma.eventCategory.update({
          where: { id: existing.id },
          data: { name, slug, description, isActive },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "CATEGORY_UPDATED",
            entityType: "EventCategory",
            entityId: category.id,
          },
        });
        response.status(200).json({ category });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "A category with that name or slug already exists" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.delete(
    "/categories/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const category = await prisma.eventCategory.findUnique({
        where: { id: request.params.id },
      });
      if (!category) {
        response.status(404).json({ error: { message: "Category not found" } });
        return;
      }
      const eventCount = await prisma.event.count({
        where: { categoryId: category.id },
      });
      if (eventCount > 0) {
        response.status(409).json({
          error: {
            message: `Category is used by ${eventCount} event${eventCount === 1 ? "" : "s"} and cannot be deleted`,
          },
        });
        return;
      }
      await prisma.eventCategory.delete({ where: { id: category.id } });
      await prisma.auditLog.create({
        data: {
          adminUserId: request.adminUser?.id,
          action: "CATEGORY_DELETED",
          entityType: "EventCategory",
          entityId: category.id,
        },
      });
      response.status(200).json({ success: true });
    }),
  );

  router.get(
    "/organisers",
    requireAdmin,
    asyncHandler(async (_request: Request, response: Response) => {
      const organisers = await prisma.organiser.findMany({
        orderBy: [{ name: "asc" }, { id: "asc" }],
      });
      response.status(200).json({ organisers });
    }),
  );

  router.post(
    "/organisers",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const name = textValue(request.body?.name, 160);
      const slug = normaliseSlug(request.body?.slug, request.body?.name, 180);
      const description = optionalText(request.body?.description, 5000);
      const logoUrl = optionalText(request.body?.logoUrl, 2048);
      const contactEmail = optionalText(request.body?.contactEmail, 254);
      const website = optionalText(request.body?.website, 2048);
      const location = optionalText(request.body?.location, 180);
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : true;

      if (!name || !slug) {
        response.status(400).json({
          error: { message: "Name is required and slug must contain 180 characters or fewer" },
        });
        return;
      }
      if (!validEmail(contactEmail) || !validHttpUrl(logoUrl) || !validHttpUrl(website)) {
        response.status(400).json({
          error: { message: "Email and website fields must contain valid values" },
        });
        return;
      }

      try {
        const organiser = await prisma.organiser.create({
          data: { name, slug, description, logoUrl, contactEmail, website, location, isActive },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "ORGANISER_CREATED",
            entityType: "Organiser",
            entityId: organiser.id,
          },
        });
        response.status(201).json({ organiser });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "An organiser with that name or slug already exists" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.put(
    "/organisers/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const existing = await prisma.organiser.findUnique({
        where: { id: request.params.id },
      });
      if (!existing) {
        response.status(404).json({ error: { message: "Organiser not found" } });
        return;
      }

      const name = textValue(request.body?.name, 160);
      const slug = normaliseSlug(request.body?.slug, request.body?.name, 180);
      const description = optionalText(request.body?.description, 5000);
      const logoUrl = optionalText(request.body?.logoUrl, 2048);
      const contactEmail = optionalText(request.body?.contactEmail, 254);
      const website = optionalText(request.body?.website, 2048);
      const location = optionalText(request.body?.location, 180);
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : existing.isActive;

      if (!name || !slug) {
        response.status(400).json({
          error: { message: "Name is required and slug must contain 180 characters or fewer" },
        });
        return;
      }
      if (!validEmail(contactEmail) || !validHttpUrl(logoUrl) || !validHttpUrl(website)) {
        response.status(400).json({
          error: { message: "Email and website fields must contain valid values" },
        });
        return;
      }

      try {
        const organiser = await prisma.organiser.update({
          where: { id: existing.id },
          data: { name, slug, description, logoUrl, contactEmail, website, location, isActive },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "ORGANISER_UPDATED",
            entityType: "Organiser",
            entityId: organiser.id,
          },
        });
        response.status(200).json({ organiser });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "An organiser with that name or slug already exists" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.delete(
    "/organisers/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const organiser = await prisma.organiser.findUnique({
        where: { id: request.params.id },
      });
      if (!organiser) {
        response.status(404).json({ error: { message: "Organiser not found" } });
        return;
      }
      const eventCount = await prisma.event.count({
        where: { organiserId: organiser.id },
      });
      if (eventCount > 0) {
        response.status(409).json({
          error: {
            message: `Organiser is used by ${eventCount} event${eventCount === 1 ? "" : "s"} and cannot be deleted`,
          },
        });
        return;
      }
      await prisma.organiser.delete({ where: { id: organiser.id } });
      await prisma.auditLog.create({
        data: {
          adminUserId: request.adminUser?.id,
          action: "ORGANISER_DELETED",
          entityType: "Organiser",
          entityId: organiser.id,
        },
      });
      response.status(200).json({ success: true });
    }),
  );

  return router;
}
