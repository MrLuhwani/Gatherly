import type { Prisma } from "@prisma/client";
import { EventFormat } from "@prisma/client";
import type { Request, Response } from "express";
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/async-handler.js";

export const publicEventWhere = (
  query: Record<string, unknown>,
): Prisma.EventWhereInput => {
  const search = typeof query.search === "string" ? query.search.trim() : "";
  const category =
    typeof query.category === "string" ? query.category.trim() : "";
  const format =
    typeof query.format === "string" ? query.format.trim().toUpperCase() : "";
  const date = typeof query.date === "string" ? query.date.trim() : "";
  const price = typeof query.price === "string" ? query.price.trim() : "";
  const now = new Date();

  const where: Prisma.EventWhereInput = {
    status: "PUBLISHED",
  };

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { shortDescription: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { organiser: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  if (category) {
    where.category = { is: { slug: category, isActive: true } };
  }
  where.organiser = { is: { isActive: true } };

  if (format && Object.values(EventFormat).includes(format as EventFormat)) {
    where.format = format as EventFormat;
  }

  if (date === "upcoming") {
    where.startAt = { gte: now };
  } else if (date === "past") {
    where.startAt = { lt: now };
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);
    if (!Number.isNaN(start.valueOf()) && !Number.isNaN(end.valueOf())) {
      where.startAt = { gte: start, lte: end };
    }
  }

  if (price === "free") {
    where.ticketTypes = { some: { isActive: true, priceMinor: 0 } };
  } else if (price === "paid") {
    where.ticketTypes = { some: { isActive: true, priceMinor: { gt: 0 } } };
  }

  return where;
};

const eventInclude = {
  category: true,
  organiser: true,
  images: { orderBy: { displayOrder: "asc" as const } },
  ticketTypes: {
    where: { isActive: true },
    orderBy: { priceMinor: "asc" as const },
  },
};

export function createPublicRouter() {
  const router = Router();

  router.get(
    "/categories",
    asyncHandler(async (_request: Request, response: Response) => {
      const categories = await prisma.eventCategory.findMany({
        where: { isActive: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
        },
      });
      response.status(200).json({ categories });
    }),
  );

  router.get(
    "/events",
    asyncHandler(async (request: Request, response: Response) => {
      const page = Math.max(1, Number.parseInt(String(request.query.page ?? "1"), 10) || 1);
      const pageSize = Math.min(
        50,
        Math.max(1, Number.parseInt(String(request.query.pageSize ?? "12"), 10) || 12),
      );
      const sort = String(request.query.sort ?? "startAt");
      const orderBy: Prisma.EventOrderByWithRelationInput[] =
        sort === "featured"
          ? [{ isFeatured: "desc" }, { startAt: "asc" }, { id: "asc" }]
          : sort === "newest"
            ? [{ createdAt: "desc" }, { id: "asc" }]
            : [{ startAt: "asc" }, { id: "asc" }];

      const where = publicEventWhere(request.query);
      const [events, total] = await Promise.all([
        prisma.event.findMany({
          where,
          include: eventInclude,
          orderBy,
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.event.count({ where }),
      ]);

      response.status(200).json({
        events,
        pagination: {
          page,
          pageSize,
          total,
          pageCount: Math.ceil(total / pageSize),
        },
      });
    }),
  );

  router.get(
    "/events/:slug",
    asyncHandler(async (request: Request, response: Response) => {
      const event = await prisma.event.findFirst({
        where: {
          slug: request.params.slug,
          status: "PUBLISHED",
          category: { is: { isActive: true } },
          organiser: { is: { isActive: true } },
        },
        include: {
          ...eventInclude,
          agendaItems: { orderBy: { displayOrder: "asc" } },
        },
      });

      if (!event) {
        response.status(404).json({
          error: { message: "Published event not found" },
        });
        return;
      }

      response.status(200).json({ event });
    }),
  );

  router.get(
    "/organisers/:slug",
    asyncHandler(async (request: Request, response: Response) => {
      const organiser = await prisma.organiser.findFirst({
        where: { slug: request.params.slug, isActive: true },
        include: {
          events: {
            where: {
              status: "PUBLISHED",
              category: { is: { isActive: true } },
            },
            include: eventInclude,
            orderBy: [{ startAt: "asc" }, { id: "asc" }],
          },
        },
      });

      if (!organiser) {
        response.status(404).json({
          error: { message: "Organiser not found" },
        });
        return;
      }

      response.status(200).json({ organiser });
    }),
  );

  return router;
}

