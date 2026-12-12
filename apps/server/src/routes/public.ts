import type { Prisma } from "@prisma/client";
import { EventFormat } from "@prisma/client";
import { createBookingSchema } from "@gatherly/shared";
import { randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { ATTENDEE_COOKIE } from "../middleware/require-user.js";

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

function bookingReference(): string {
  return `GLY-${randomBytes(6).toString("hex").toUpperCase()}`;
}

function ticketCode(): string {
  return `TKT-${randomBytes(12).toString("hex").toUpperCase()}`;
}

function optionalAttendeeId(
  request: Request,
  jwtSecret: string,
): string | undefined {
  const token = request.cookies?.[ATTENDEE_COOKIE];
  if (typeof token !== "string") return undefined;
  try {
    const verified = jwt.verify(token, jwtSecret, {
      issuer: "gatherly",
      audience: "gatherly-attendee",
    });
    return typeof verified === "string" || typeof verified.sub !== "string"
      ? undefined
      : verified.sub;
  } catch {
    return undefined;
  }
}

export function createPublicRouter(jwtSecret = "development-only-secret-change-me-123456") {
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

  router.post(
    "/bookings",
    asyncHandler(async (request: Request, response: Response) => {
      const parsed = createBookingSchema.safeParse({
        ...request.body,
        idempotencyKey:
          typeof request.headers["idempotency-key"] === "string"
            ? request.headers["idempotency-key"]
            : request.body?.idempotencyKey,
      });
      if (!parsed.success) {
        response.status(400).json({
          error: {
            message: parsed.error.issues[0]?.message ?? "Invalid booking",
          },
        });
        return;
      }

      const input = parsed.data;
      if (input.idempotencyKey) {
        const existing = await prisma.booking.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: {
            items: true,
            tickets: { select: { code: true, status: true } },
          },
        });
        if (existing) {
          response.status(200).json({
            booking: {
              reference: existing.reference,
              status: existing.status,
              customerName: existing.customerName,
              customerEmail: existing.customerEmail,
              subtotalMinor: existing.subtotalMinor,
              totalMinor: existing.totalMinor,
              currency: existing.currency,
              items: existing.items,
              tickets: existing.tickets,
            },
          });
          return;
        }
      }

      const now = new Date();
      const booking = await prisma.$transaction(async (transaction) => {
        const event = await transaction.event.findFirst({
          where: {
            id: input.eventId,
            status: "PUBLISHED",
            category: { is: { isActive: true } },
            organiser: { is: { isActive: true } },
            OR: [
              { registrationOpensAt: null },
              { registrationOpensAt: { lte: now } },
            ],
            AND: [
              {
                OR: [
                  { registrationClosesAt: null },
                  { registrationClosesAt: { gt: now } },
                ],
              },
            ],
          },
        }).catch(async (error: unknown) => {
          if (
            input.idempotencyKey &&
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
          ) {
            const existing = await prisma.booking.findUnique({
              where: { idempotencyKey: input.idempotencyKey },
              include: {
                items: true,
                tickets: { select: { code: true, status: true } },
              },
            });
            if (existing) return existing;
          }
          throw error;
        });
        if (!event) {
          const error = new Error("This event is not available for booking");
          (error as Error & { status: number }).status = 404;
          throw error;
        }

        const quantities = new Map(
          input.items.map((item) => [item.ticketTypeId, item.quantity]),
        );
        const ticketTypes: Array<{
          id: string;
          name: string;
          priceMinor: number;
          currency: string;
          quantityAvailable: number;
          quantitySold: number;
          quantityReserved: number;
          minPerBooking: number;
          maxPerBooking: number;
          saleStartsAt: Date | null;
          saleEndsAt: Date | null;
          isActive: boolean;
        }> = [];

        for (const item of input.items) {
          const locked = await transaction.$queryRaw<
            Array<{
              id: string;
              name: string;
              priceMinor: number;
              currency: string;
              quantityAvailable: number;
              quantitySold: number;
              quantityReserved: number;
              minPerBooking: number;
              maxPerBooking: number;
              saleStartsAt: Date | null;
              saleEndsAt: Date | null;
              isActive: boolean;
            }>
          >`SELECT * FROM "TicketType" WHERE "id" = ${item.ticketTypeId} FOR UPDATE`;
          const ticketType = locked[0];
          if (
            !ticketType ||
            ticketType.isActive !== true
          ) {
            const error = new Error("One or more ticket types are not available");
            (error as Error & { status: number }).status = 400;
            throw error;
          }
          if (ticketType.name === undefined) {
            const error = new Error("One or more ticket types are not available");
            (error as Error & { status: number }).status = 400;
            throw error;
          }
          const isEventTicket = await transaction.ticketType.findUnique({
            where: { id: ticketType.id },
            select: { eventId: true },
          });
          if (!isEventTicket || isEventTicket.eventId !== event.id) {
            const error = new Error("One or more ticket types are not available");
            (error as Error & { status: number }).status = 400;
            throw error;
          }
          if (
            ticketType.priceMinor !== 0 ||
            item.quantity < ticketType.minPerBooking ||
            item.quantity > ticketType.maxPerBooking
          ) {
            const error = new Error(
              ticketType.priceMinor !== 0
                ? "This booking flow is only available for free tickets"
                : `Quantity must be between ${ticketType.minPerBooking} and ${ticketType.maxPerBooking}`,
            );
            (error as Error & { status: number }).status = 400;
            throw error;
          }
          if (
            (ticketType.saleStartsAt && ticketType.saleStartsAt > now) ||
            (ticketType.saleEndsAt && ticketType.saleEndsAt <= now)
          ) {
            const error = new Error("Ticket sales are not currently open");
            (error as Error & { status: number }).status = 400;
            throw error;
          }
          const remaining =
            ticketType.quantityAvailable -
            ticketType.quantitySold -
            ticketType.quantityReserved;
          if (item.quantity > remaining) {
            const error = new Error(
              `Only ${Math.max(0, remaining)} ticket(s) remain for ${ticketType.name}`,
            );
            (error as Error & { status: number }).status = 409;
            throw error;
          }
          ticketTypes.push(ticketType);
        }

        const userId = optionalAttendeeId(request, jwtSecret);
        if (userId) {
          const user = await transaction.user.findUnique({
            where: { id: userId },
            select: { id: true },
          });
          if (!user) {
            const error = new Error("The logged-in attendee is no longer available");
            (error as Error & { status: number }).status = 401;
            throw error;
          }
        }

        const subtotalMinor = ticketTypes.reduce((total, ticketType) => {
          const quantity = quantities.get(ticketType.id) ?? 0;
          return total + ticketType.priceMinor * quantity;
        }, 0);

        const created = await transaction.booking.create({
          data: {
            reference: bookingReference(),
            idempotencyKey: input.idempotencyKey,
            eventId: event.id,
            userId,
            customerName: input.customerName,
            customerEmail: input.customerEmail,
            customerPhone: input.customerPhone || null,
            subtotalMinor,
            discountMinor: 0,
            feesMinor: 0,
            totalMinor: subtotalMinor,
            currency: ticketTypes[0].currency,
            status: "CONFIRMED",
            paymentStatus: "NONE",
          },
        });

        const attendeeRecords: Array<{ id: string }> = [];
        if (input.attendees?.length) {
          for (const attendee of input.attendees) {
            attendeeRecords.push(
              await transaction.attendee.create({
                data: {
                  bookingId: created.id,
                  userId: attendeeRecords.length === 0 ? userId : null,
                  name: attendee.name,
                  email: attendee.email || null,
                },
              }),
            );
          }
        } else {
          attendeeRecords.push(
            await transaction.attendee.create({
              data: {
                bookingId: created.id,
                userId,
                name: input.customerName,
                email: input.customerEmail,
              },
            }),
          );
        }

        let attendeeIndex = 0;
        for (const ticketType of ticketTypes) {
          const quantity = quantities.get(ticketType.id) ?? 0;
          const bookingItem = await transaction.bookingItem.create({
            data: {
              bookingId: created.id,
              ticketTypeId: ticketType.id,
              ticketNameSnapshot: ticketType.name,
              unitPriceMinor: ticketType.priceMinor,
              quantity,
              lineTotalMinor: ticketType.priceMinor * quantity,
            },
          });
          await transaction.ticketType.update({
            where: { id: ticketType.id },
            data: { quantitySold: { increment: quantity } },
          });
          for (let index = 0; index < quantity; index += 1) {
            const attendee =
              attendeeRecords[Math.min(attendeeIndex, attendeeRecords.length - 1)];
            attendeeIndex += 1;
            await transaction.ticket.create({
              data: {
                bookingId: created.id,
                bookingItemId: bookingItem.id,
                eventId: event.id,
                ticketTypeId: ticketType.id,
                attendeeId: attendee.id,
                code: ticketCode(),
                status: "ACTIVE",
              },
            });
          }
        }

        return transaction.booking.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            items: true,
            tickets: { select: { code: true, status: true } },
          },
        });
      });

      response.status(201).json({
        booking: {
          reference: booking.reference,
          status: booking.status,
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          subtotalMinor: booking.subtotalMinor,
          totalMinor: booking.totalMinor,
          currency: booking.currency,
          items: booking.items,
          tickets: booking.tickets,
        },
      });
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

