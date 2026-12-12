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
  role?: string;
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

export function validEventStatusTransition(
  current: "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED" | "ARCHIVED",
  next: "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED" | "ARCHIVED",
): boolean {
  if (current === next) return true;
  if (current === "DRAFT") return next === "PUBLISHED" || next === "CANCELLED";
  if (current === "PUBLISHED") return next === "CANCELLED" || next === "COMPLETED" || next === "ARCHIVED";
  if (current === "CANCELLED") return next === "ARCHIVED";
  if (current === "COMPLETED") return next === "ARCHIVED";
  return false;
}

function dateValue(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date;
}

function integerValue(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) ? parsed : null;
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

  const requireAdmin: RequestHandler = asyncHandler(async (request, response, next) => {
    const token = request.cookies?.[ADMIN_COOKIE];
    if (typeof token !== "string") {
      unauthorized(response);
      return;
    }

    let payload: AdminPayload;
    try {
      payload = jwt.verify(token, jwtSecret, {
        issuer: "gatherly",
      }) as AdminPayload;
    } catch {
      unauthorized(response);
      return;
    }

    if (
      typeof payload.sub !== "string" ||
      (payload.role !== undefined && payload.role !== "admin") ||
      (payload.aud !== undefined &&
        payload.aud !== "gatherly-admin" &&
        !(Array.isArray(payload.aud) && payload.aud.includes("gatherly-admin"))) ||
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
  });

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
        { role: "admin", passwordVersion: admin.passwordVersion },
        jwtSecret,
        {
          subject: admin.id,
          expiresIn: "8h",
          issuer: "gatherly",
          audience: "gatherly-admin",
        },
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
        { role: "admin", passwordVersion: updated.passwordVersion },
        jwtSecret,
        {
          subject: updated.id,
          expiresIn: "8h",
          issuer: "gatherly",
          audience: "gatherly-admin",
        },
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

  router.get(
    "/events",
    requireAdmin,
    asyncHandler(async (_request: Request, response: Response) => {
      const events = await prisma.event.findMany({
        include: {
          category: true,
          organiser: true,
          images: { orderBy: { displayOrder: "asc" } },
          agendaItems: { orderBy: { displayOrder: "asc" } },
          ticketTypes: { orderBy: [{ priceMinor: "asc" }, { name: "asc" }] },
        },
        orderBy: [{ startAt: "asc" }, { title: "asc" }],
      });
      response.status(200).json({ events });
    }),
  );

  router.get(
    "/events/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const event = await prisma.event.findUnique({
        where: { id: request.params.id },
        include: {
          category: true,
          organiser: true,
          images: { orderBy: { displayOrder: "asc" } },
          agendaItems: { orderBy: { displayOrder: "asc" } },
          ticketTypes: { orderBy: [{ priceMinor: "asc" }, { name: "asc" }] },
        },
      });
      if (!event) {
        response.status(404).json({ error: { message: "Event not found" } });
        return;
      }
      response.status(200).json({ event });
    }),
  );

  router.post(
    "/events",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const title = textValue(request.body?.title, 200);
      const slug = normaliseSlug(request.body?.slug, request.body?.title, 220);
      const description = textValue(request.body?.description, 100000);
      const shortDescription = optionalText(request.body?.shortDescription, 300);
      const categoryId = textValue(request.body?.categoryId, 64);
      const organiserId = textValue(request.body?.organiserId, 64);
      const format =
        typeof request.body?.format === "string"
          ? request.body.format
          : "";
      const venueName = optionalText(request.body?.venueName, 180);
      const venueAddress = optionalText(request.body?.venueAddress, 5000);
      const onlineUrl = optionalText(request.body?.onlineUrl, 2048);
      const startAt = dateValue(request.body?.startAt);
      const endAt = dateValue(request.body?.endAt);
      const timeZone = textValue(request.body?.timeZone, 64) ?? "Africa/Lagos";
      const registrationOpensAt = dateValue(request.body?.registrationOpensAt);
      const registrationClosesAt = dateValue(request.body?.registrationClosesAt);
      const capacity = integerValue(request.body?.capacity);
      const isFeatured =
        typeof request.body?.isFeatured === "boolean"
          ? request.body.isFeatured
          : false;
      const cancellationPolicy = optionalText(request.body?.cancellationPolicy, 5000);
      const seoTitle = optionalText(request.body?.seoTitle, 70);
      const seoDescription = optionalText(request.body?.seoDescription, 200);

      if (!title || !slug || !description || !categoryId || !organiserId || !startAt || !endAt) {
        response.status(400).json({
          error: { message: "Title, URL name, description, category, organiser and event dates are required" },
        });
        return;
      }
      if (!["IN_PERSON", "ONLINE", "HYBRID"].includes(format)) {
        response.status(400).json({ error: { message: "Choose a valid event format" } });
        return;
      }
      if (endAt < startAt) {
        response.status(400).json({ error: { message: "The event end date must be after the start date" } });
        return;
      }
      if (
        (format === "IN_PERSON" || format === "HYBRID") &&
        (!venueName || !venueAddress)
      ) {
        response.status(400).json({
          error: { message: "Venue name and address are required for in-person events" },
        });
        return;
      }
      if ((format === "ONLINE" || format === "HYBRID") && (!onlineUrl || !validHttpUrl(onlineUrl))) {
        response.status(400).json({
          error: { message: "A valid online URL is required for online events" },
        });
        return;
      }
      if (capacity !== null && (capacity < 1 || capacity > 1000000)) {
        response.status(400).json({ error: { message: "Capacity must be between 1 and 1000000" } });
        return;
      }
      if (
        registrationOpensAt &&
        registrationClosesAt &&
        registrationClosesAt < registrationOpensAt
      ) {
        response.status(400).json({
          error: { message: "Registration closing date must be after the opening date" },
        });
        return;
      }

      const [category, organiser] = await Promise.all([
        prisma.eventCategory.findUnique({ where: { id: categoryId } }),
        prisma.organiser.findUnique({ where: { id: organiserId } }),
      ]);
      if (!category || !organiser) {
        response.status(400).json({ error: { message: "Choose a valid category and organiser" } });
        return;
      }

      try {
        const event = await prisma.event.create({
          data: {
            title,
            slug,
            description,
            shortDescription,
            categoryId,
            organiserId,
            format: format as "IN_PERSON" | "ONLINE" | "HYBRID",
            venueName: format === "ONLINE" ? null : venueName,
            venueAddress: format === "ONLINE" ? null : venueAddress,
            onlineUrl: format === "IN_PERSON" ? null : onlineUrl,
            startAt,
            endAt,
            timeZone,
            registrationOpensAt,
            registrationClosesAt,
            capacity,
            isFeatured,
            cancellationPolicy,
            seoTitle,
            seoDescription,
            status: "DRAFT",
          },
          include: {
            category: true,
            organiser: true,
            images: true,
            agendaItems: true,
            ticketTypes: true,
          },
        });

        const images = Array.isArray(request.body?.images) ? request.body.images : [];
        const agenda = Array.isArray(request.body?.agendaItems) ? request.body.agendaItems : [];
        if (images.length) {
          await prisma.eventImage.createMany({
            data: images
              .filter((image: unknown) =>
                typeof image === "object" && image !== null &&
                typeof (image as { url?: unknown }).url === "string",
              )
              .map((image: { url: string; altText?: string; displayOrder?: number }, index: number) => ({
                eventId: event.id,
                url: (image.url ?? "").trim(),
                altText: typeof image.altText === "string" ? image.altText.trim().slice(0, 250) || null : null,
                displayOrder: integerValue(image.displayOrder) ?? index,
              })),
          });
        }
        if (agenda.length) {
          await prisma.eventAgendaItem.createMany({
            data: agenda
              .filter((item: unknown) =>
                typeof item === "object" && item !== null &&
                typeof (item as { title?: unknown }).title === "string",
              )
              .map((item: { title: string; description?: string; startAt: string; endAt?: string; displayOrder?: number }, index: number) => {
                const agendaStart = dateValue(item.startAt);
                if (!agendaStart) return null;
                return {
                  eventId: event.id,
                  title: item.title.trim().slice(0, 180),
                  description: typeof item.description === "string" ? item.description.trim().slice(0, 5000) || null : null,
                  startAt: agendaStart,
                  endAt: dateValue(item.endAt),
                  displayOrder: integerValue(item.displayOrder) ?? index,
                };
              })
              .filter((item: {
                eventId: string;
                title: string;
                description: string | null;
                startAt: Date;
                endAt: Date | null;
                displayOrder: number;
              } | null): item is {
                eventId: string;
                title: string;
                description: string | null;
                startAt: Date;
                endAt: Date | null;
                displayOrder: number;
              } => item !== null),
          });
        }

        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "EVENT_CREATED",
            entityType: "Event",
            entityId: event.id,
          },
        });
        response.status(201).json({ event });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({ error: { message: "An event with that URL name already exists" } });
          return;
        }
        throw error;
      }
    }),
  );

  router.put(
    "/events/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const existing = await prisma.event.findUnique({
        where: { id: request.params.id },
        include: { ticketTypes: true },
      });
      if (!existing) {
        response.status(404).json({ error: { message: "Event not found" } });
        return;
      }

      const title = textValue(request.body?.title, 200) ?? existing.title;
      const slug = normaliseSlug(request.body?.slug, title, 220);
      const description = textValue(request.body?.description, 100000) ?? existing.description;
      const shortDescription = optionalText(request.body?.shortDescription, 300);
      const categoryId = textValue(request.body?.categoryId, 64) ?? existing.categoryId;
      const organiserId = textValue(request.body?.organiserId, 64) ?? existing.organiserId;
      const format =
        typeof request.body?.format === "string" ? request.body.format : existing.format;
      const venueName = optionalText(request.body?.venueName, 180);
      const venueAddress = optionalText(request.body?.venueAddress, 5000);
      const onlineUrl = optionalText(request.body?.onlineUrl, 2048);
      const startAt = dateValue(request.body?.startAt) ?? existing.startAt;
      const endAt = dateValue(request.body?.endAt) ?? existing.endAt;
      const timeZone = textValue(request.body?.timeZone, 64) ?? existing.timeZone;
      const registrationOpensAt =
        request.body?.registrationOpensAt === null
          ? null
          : dateValue(request.body?.registrationOpensAt) ?? existing.registrationOpensAt;
      const registrationClosesAt =
        request.body?.registrationClosesAt === null
          ? null
          : dateValue(request.body?.registrationClosesAt) ?? existing.registrationClosesAt;
      const capacity =
        request.body?.capacity === null
          ? null
          : integerValue(request.body?.capacity) ?? existing.capacity;
      const isFeatured =
        typeof request.body?.isFeatured === "boolean"
          ? request.body.isFeatured
          : existing.isFeatured;
      const cancellationPolicy = optionalText(request.body?.cancellationPolicy, 5000);
      const seoTitle = optionalText(request.body?.seoTitle, 70);
      const seoDescription = optionalText(request.body?.seoDescription, 200);

      if (!slug || endAt < startAt) {
        response.status(400).json({
          error: { message: "The URL name is required and the event end date must be after the start date" },
        });
        return;
      }
      if (!["IN_PERSON", "ONLINE", "HYBRID"].includes(format)) {
        response.status(400).json({ error: { message: "Choose a valid event format" } });
        return;
      }
      if (
        (format === "IN_PERSON" || format === "HYBRID") &&
        (!venueName && !existing.venueName || !venueAddress && !existing.venueAddress)
      ) {
        response.status(400).json({
          error: { message: "Venue name and address are required for in-person events" },
        });
        return;
      }
      if (
        (format === "ONLINE" || format === "HYBRID") &&
        ((!onlineUrl && !existing.onlineUrl) || !validHttpUrl(onlineUrl ?? existing.onlineUrl))
      ) {
        response.status(400).json({
          error: { message: "A valid online URL is required for online events" },
        });
        return;
      }
      if (capacity !== null && (capacity < 1 || capacity > 1000000)) {
        response.status(400).json({ error: { message: "Capacity must be between 1 and 1000000" } });
        return;
      }
      if (
        registrationOpensAt &&
        registrationClosesAt &&
        registrationClosesAt < registrationOpensAt
      ) {
        response.status(400).json({
          error: { message: "Registration closing date must be after the opening date" },
        });
        return;
      }

      try {
        await prisma.$transaction(async (transaction) => {
          await transaction.event.update({
            where: { id: existing.id },
            data: {
              title,
              slug,
              description,
              shortDescription,
              categoryId,
              organiserId,
              format: format as "IN_PERSON" | "ONLINE" | "HYBRID",
              venueName: format === "ONLINE" ? null : (venueName ?? existing.venueName),
              venueAddress: format === "ONLINE" ? null : (venueAddress ?? existing.venueAddress),
              onlineUrl: format === "IN_PERSON" ? null : (onlineUrl ?? existing.onlineUrl),
              startAt,
              endAt,
              timeZone,
              registrationOpensAt,
              registrationClosesAt,
              capacity,
              isFeatured,
              cancellationPolicy,
              seoTitle,
              seoDescription,
            },
          });

          if (Array.isArray(request.body?.images)) {
            await transaction.eventImage.deleteMany({ where: { eventId: existing.id } });
            await transaction.eventImage.createMany({
              data: request.body.images
                .filter((image: unknown) =>
                  typeof image === "object" && image !== null &&
                  typeof (image as { url?: unknown }).url === "string",
                )
                .map((image: { url: string; altText?: string; displayOrder?: number }, index: number) => ({
                  eventId: existing.id,
                  url: image.url.trim(),
                  altText: typeof image.altText === "string" ? image.altText.trim().slice(0, 250) || null : null,
                  displayOrder: integerValue(image.displayOrder) ?? index,
                })),
            });
          }

          if (Array.isArray(request.body?.agendaItems)) {
            await transaction.eventAgendaItem.deleteMany({ where: { eventId: existing.id } });
            await transaction.eventAgendaItem.createMany({
              data: request.body.agendaItems
                .map((item: { title?: unknown; description?: unknown; startAt?: unknown; endAt?: unknown; displayOrder?: unknown }, index: number) => {
                  if (typeof item.title !== "string" || typeof item.startAt !== "string") return null;
                  const agendaStart = dateValue(item.startAt);
                  if (!agendaStart) return null;
                  return {
                    eventId: existing.id,
                    title: item.title.trim().slice(0, 180),
                    description: typeof item.description === "string" ? item.description.trim().slice(0, 5000) || null : null,
                    startAt: agendaStart,
                    endAt: dateValue(item.endAt),
                    displayOrder: integerValue(item.displayOrder) ?? index,
                  };
                })
                .filter((item: {
                  eventId: string;
                  title: string;
                  description: string | null;
                  startAt: Date;
                  endAt: Date | null;
                  displayOrder: number;
                } | null): item is {
                  eventId: string;
                  title: string;
                  description: string | null;
                  startAt: Date;
                  endAt: Date | null;
                  displayOrder: number;
                } => item !== null),
            });
          }
        });

        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "EVENT_UPDATED",
            entityType: "Event",
            entityId: existing.id,
          },
        });
        const event = await prisma.event.findUnique({
          where: { id: existing.id },
          include: {
            category: true,
            organiser: true,
            images: { orderBy: { displayOrder: "asc" } },
            agendaItems: { orderBy: { displayOrder: "asc" } },
            ticketTypes: { orderBy: [{ priceMinor: "asc" }, { name: "asc" }] },
          },
        });
        response.status(200).json({ event });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({ error: { message: "An event with that URL name already exists" } });
          return;
        }
        throw error;
      }
    }),
  );

  router.post(
    "/events/:id/status",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const event = await prisma.event.findUnique({
        where: { id: request.params.id },
        include: { category: true, organiser: true, ticketTypes: true },
      });
      if (!event) {
        response.status(404).json({ error: { message: "Event not found" } });
        return;
      }
      const next = request.body?.status;
      if (!["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED", "ARCHIVED"].includes(next)) {
        response.status(400).json({ error: { message: "Choose a valid event status" } });
        return;
      }
      if (!validEventStatusTransition(event.status, next)) {
        response.status(409).json({
          error: { message: `Cannot change event status from ${event.status} to ${next}` },
        });
        return;
      }
      if (next === "PUBLISHED") {
        if (!event.category.isActive || !event.organiser.isActive) {
          response.status(409).json({
            error: { message: "Activate the event category and organiser before publishing" },
          });
          return;
        }
        const activeTickets = event.ticketTypes.filter((ticket) => ticket.isActive);
        if (!activeTickets.length) {
          response.status(409).json({
            error: { message: "Add at least one active ticket type before publishing" },
          });
          return;
        }
        if (
          (event.format === "ONLINE" || event.format === "HYBRID") &&
          !event.onlineUrl
        ) {
          response.status(409).json({ error: { message: "Add an online URL before publishing" } });
          return;
        }
        if (
          (event.format === "IN_PERSON" || event.format === "HYBRID") &&
          (!event.venueName || !event.venueAddress)
        ) {
          response.status(409).json({
            error: { message: "Add the venue name and address before publishing" },
          });
          return;
        }
      }

      const updated = await prisma.event.update({
        where: { id: event.id },
        data: {
          status: next,
          publishedAt: next === "PUBLISHED" ? (event.publishedAt ?? new Date()) : event.publishedAt,
        },
      });
      await prisma.auditLog.create({
        data: {
          adminUserId: request.adminUser?.id,
          action: `EVENT_STATUS_${next}`,
          entityType: "Event",
          entityId: event.id,
        },
      });
      response.status(200).json({ event: updated });
    }),
  );

  router.delete(
    "/events/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const event = await prisma.event.findUnique({ where: { id: request.params.id } });
      if (!event) {
        response.status(404).json({ error: { message: "Event not found" } });
        return;
      }
      const [bookingCount, ticketCount] = await Promise.all([
        prisma.booking.count({ where: { eventId: event.id } }),
        prisma.ticket.count({ where: { eventId: event.id } }),
      ]);
      if (bookingCount || ticketCount) {
        response.status(409).json({
          error: { message: "Events with bookings or issued tickets must be cancelled or archived instead of deleted" },
        });
        return;
      }
      await prisma.event.delete({ where: { id: event.id } });
      await prisma.auditLog.create({
        data: {
          adminUserId: request.adminUser?.id,
          action: "EVENT_DELETED",
          entityType: "Event",
          entityId: event.id,
        },
      });
      response.status(200).json({ success: true });
    }),
  );

  router.post(
    "/events/:eventId/tickets",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const event = await prisma.event.findUnique({ where: { id: request.params.eventId } });
      if (!event) {
        response.status(404).json({ error: { message: "Event not found" } });
        return;
      }
      const name = textValue(request.body?.name, 120);
      const description = optionalText(request.body?.description, 5000);
      const priceMinor = integerValue(request.body?.priceMinor);
      const quantityAvailable = integerValue(request.body?.quantityAvailable);
      const minPerBooking = integerValue(request.body?.minPerBooking) ?? 1;
      const maxPerBooking = integerValue(request.body?.maxPerBooking) ?? 10;
      const currency =
        typeof request.body?.currency === "string"
          ? request.body.currency.trim().toUpperCase()
          : "NGN";
      const saleStartsAt = dateValue(request.body?.saleStartsAt);
      const saleEndsAt = dateValue(request.body?.saleEndsAt);
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : true;

      if (!name || priceMinor === null || priceMinor < 0 || quantityAvailable === null || quantityAvailable < 1) {
        response.status(400).json({
          error: { message: "Name, a non-negative price and an available quantity are required" },
        });
        return;
      }
      if (currency.length !== 3) {
        response.status(400).json({ error: { message: "Currency must use a three-letter code" } });
        return;
      }
      if (minPerBooking < 1 || maxPerBooking < minPerBooking || maxPerBooking > 100) {
        response.status(400).json({
          error: { message: "Minimum per booking must be at least 1 and maximum must be 1 to 100" },
        });
        return;
      }
      if (saleStartsAt && saleEndsAt && saleEndsAt < saleStartsAt) {
        response.status(400).json({
          error: { message: "Ticket sale end date must be after the start date" },
        });
        return;
      }

      try {
        const ticketType = await prisma.ticketType.create({
          data: {
            eventId: event.id,
            name,
            description,
            priceMinor,
            currency,
            quantityAvailable,
            saleStartsAt,
            saleEndsAt,
            minPerBooking,
            maxPerBooking,
            isActive,
          },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "TICKET_TYPE_CREATED",
            entityType: "TicketType",
            entityId: ticketType.id,
          },
        });
        response.status(201).json({ ticketType });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "A ticket type with that name already exists for this event" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.put(
    "/ticket-types/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const existing = await prisma.ticketType.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        response.status(404).json({ error: { message: "Ticket type not found" } });
        return;
      }
      const name = textValue(request.body?.name, 120) ?? existing.name;
      const description = optionalText(request.body?.description, 5000);
      const priceMinor = integerValue(request.body?.priceMinor) ?? existing.priceMinor;
      const quantityAvailable = integerValue(request.body?.quantityAvailable) ?? existing.quantityAvailable;
      const minPerBooking = integerValue(request.body?.minPerBooking) ?? existing.minPerBooking;
      const maxPerBooking = integerValue(request.body?.maxPerBooking) ?? existing.maxPerBooking;
      const currency =
        typeof request.body?.currency === "string"
          ? request.body.currency.trim().toUpperCase()
          : existing.currency;
      const saleStartsAt =
        request.body?.saleStartsAt === null
          ? null
          : dateValue(request.body?.saleStartsAt) ?? existing.saleStartsAt;
      const saleEndsAt =
        request.body?.saleEndsAt === null
          ? null
          : dateValue(request.body?.saleEndsAt) ?? existing.saleEndsAt;
      const isActive =
        typeof request.body?.isActive === "boolean"
          ? request.body.isActive
          : existing.isActive;

      if (priceMinor < 0 || quantityAvailable < existing.quantitySold + existing.quantityReserved) {
        response.status(400).json({
          error: { message: "Price cannot be negative and quantity cannot be below sold or reserved tickets" },
        });
        return;
      }
      if (currency.length !== 3) {
        response.status(400).json({ error: { message: "Currency must use a three-letter code" } });
        return;
      }
      if (minPerBooking < 1 || maxPerBooking < minPerBooking || maxPerBooking > 100) {
        response.status(400).json({
          error: { message: "Minimum per booking must be at least 1 and maximum must be 1 to 100" },
        });
        return;
      }
      if (saleStartsAt && saleEndsAt && saleEndsAt < saleStartsAt) {
        response.status(400).json({
          error: { message: "Ticket sale end date must be after the start date" },
        });
        return;
      }

      try {
        const ticketType = await prisma.ticketType.update({
          where: { id: existing.id },
          data: {
            name,
            description,
            priceMinor,
            currency,
            quantityAvailable,
            saleStartsAt,
            saleEndsAt,
            minPerBooking,
            maxPerBooking,
            isActive,
          },
        });
        await prisma.auditLog.create({
          data: {
            adminUserId: request.adminUser?.id,
            action: "TICKET_TYPE_UPDATED",
            entityType: "TicketType",
            entityId: ticketType.id,
          },
        });
        response.status(200).json({ ticketType });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          response.status(409).json({
            error: { message: "A ticket type with that name already exists for this event" },
          });
          return;
        }
        throw error;
      }
    }),
  );

  router.delete(
    "/ticket-types/:id",
    requireAdmin,
    asyncHandler(async (request: Request, response: Response) => {
      const ticketType = await prisma.ticketType.findUnique({
        where: { id: request.params.id },
      });
      if (!ticketType) {
        response.status(404).json({ error: { message: "Ticket type not found" } });
        return;
      }
      const [bookingItemCount, ticketCount] = await Promise.all([
        prisma.bookingItem.count({ where: { ticketTypeId: ticketType.id } }),
        prisma.ticket.count({ where: { ticketTypeId: ticketType.id } }),
      ]);
      if (bookingItemCount || ticketCount || ticketType.quantitySold || ticketType.quantityReserved) {
        response.status(409).json({
          error: { message: "Ticket types with booking history must be deactivated instead of deleted" },
        });
        return;
      }
      await prisma.ticketType.delete({ where: { id: ticketType.id } });
      await prisma.auditLog.create({
        data: {
          adminUserId: request.adminUser?.id,
          action: "TICKET_TYPE_DELETED",
          entityType: "TicketType",
          entityId: ticketType.id,
        },
      });
      response.status(200).json({ success: true });
    }),
  );

  return router;
}
