import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test(
  "booking item retains its commercial snapshot when its ticket type is removed",
  { skip: !testDatabaseUrl },
  async () => {
    if (!testDatabaseUrl) {
      throw new Error("TEST_DATABASE_URL is required for database integration tests.");
    }

    const databaseName = decodeURIComponent(new URL(testDatabaseUrl).pathname.slice(1));
    if (!/(^|[_-])(test|throwaway)([_-]|$)/i.test(databaseName)) {
      throw new Error("TEST_DATABASE_URL must target a database named for test or throwaway use.");
    }

    const prisma = new PrismaClient({
      datasources: { db: { url: testDatabaseUrl } },
    });
    const suffix = randomUUID().replace(/-/g, "");
    let organiserId: string | undefined;
    let categoryId: string | undefined;
    let eventId: string | undefined;
    let ticketTypeId: string | undefined;
    let bookingId: string | undefined;
    let bookingItemId: string | undefined;

    try {
      await prisma.$connect();

      const organiser = await prisma.organiser.create({
        data: { name: `Integration organiser ${suffix}`, slug: `integration-organiser-${suffix}` },
      });
      organiserId = organiser.id;

      const category = await prisma.eventCategory.create({
        data: { name: `Integration category ${suffix}`, slug: `integration-category-${suffix}` },
      });
      categoryId = category.id;

      const event = await prisma.event.create({
        data: {
          title: `Integration event ${suffix}`,
          slug: `integration-event-${suffix}`,
          description: "Database integration fixture",
          format: "IN_PERSON",
          startAt: new Date("2030-01-01T10:00:00Z"),
          endAt: new Date("2030-01-01T12:00:00Z"),
          organiserId: organiser.id,
          categoryId: category.id,
        },
      });
      eventId = event.id;

      const ticketType = await prisma.ticketType.create({
        data: {
          eventId: event.id,
          name: `Integration ticket ${suffix}`,
          priceMinor: 2500,
          quantityAvailable: 10,
        },
      });
      ticketTypeId = ticketType.id;

      const booking = await prisma.booking.create({
        data: {
          reference: `it-${suffix}`,
          eventId: event.id,
          customerName: "Integration customer",
          customerEmail: `integration-${suffix}@example.test`,
          subtotalMinor: 2500,
          totalMinor: 2500,
        },
      });
      bookingId = booking.id;

      const bookingItem = await prisma.bookingItem.create({
        data: {
          bookingId: booking.id,
          ticketTypeId: ticketType.id,
          ticketNameSnapshot: "Original ticket name",
          unitPriceMinor: 2500,
          quantity: 1,
          lineTotalMinor: 2500,
        },
      });
      bookingItemId = bookingItem.id;

      await prisma.ticketType.delete({ where: { id: ticketType.id } });
      ticketTypeId = undefined;

      const retainedItem = await prisma.bookingItem.findUniqueOrThrow({
        where: { id: bookingItem.id },
      });
      assert.equal(retainedItem.ticketTypeId, null);
      assert.equal(retainedItem.ticketNameSnapshot, "Original ticket name");
      assert.equal(retainedItem.unitPriceMinor, 2500);

      await assert.rejects(
        () => prisma.eventCategory.delete({ where: { id: category.id } }),
        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2003",
      );
      await assert.rejects(
        () => prisma.organiser.delete({ where: { id: organiser.id } }),
        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2003",
      );
    } finally {
      try {
        if (bookingItemId) {
          await prisma.bookingItem.deleteMany({ where: { id: bookingItemId } });
        }
        if (bookingId) {
          await prisma.booking.deleteMany({ where: { id: bookingId } });
        }
        if (ticketTypeId) {
          await prisma.ticketType.deleteMany({ where: { id: ticketTypeId } });
        }
        if (eventId) {
          await prisma.event.deleteMany({ where: { id: eventId } });
        }
        if (categoryId) {
          await prisma.eventCategory.deleteMany({ where: { id: categoryId } });
        }
        if (organiserId) {
          await prisma.organiser.deleteMany({ where: { id: organiserId } });
        }
      } finally {
        await prisma.$disconnect();
      }
    }
  },
);
