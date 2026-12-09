import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { parseAdminSeedValues } from "../config/admin-seed.js";
import { prisma } from "../lib/prisma.js";

async function seedAdmin() {
  const { name, email, password } = parseAdminSeedValues(process.env);
  const salt = randomBytes(16).toString("base64url");
  const passwordHash = [
    "scrypt",
    "16384",
    "8",
    "1",
    salt,
    scryptSync(password, salt, 64).toString("base64url"),
  ].join("$");

  try {
    await prisma.adminUser.upsert({
      where: { email },
      create: { name, email, passwordHash },
      update: { name },
    });
    console.info(`Administrator seed is ready for ${email}.`);
  } finally {
    await prisma.$disconnect();
  }
}

async function seedPublicEvents() {
  const categories = [
    ["Arts & Culture", "arts-culture", "Exhibitions, performances and creative gatherings."],
    ["Technology", "technology", "Meetups, workshops and talks about technology."],
    ["Community", "community", "Neighbourhood and social events that bring people together."],
  ] as const;

  const categoryRecords = new Map<string, string>();
  for (const [name, slug, description] of categories) {
    const category = await prisma.eventCategory.upsert({
      where: { slug },
      create: { name, slug, description, isActive: true },
      update: { name, description, isActive: true },
    });
    categoryRecords.set(slug, category.id);
  }

  const organisers = [
    ["Lagos Creatives", "lagos-creatives", "Connecting artists, makers and creative communities across Lagos.", "Lagos"],
    ["Future Builders", "future-builders", "Practical communities for people building products and careers.", "Lagos"],
  ] as const;

  const organiserRecords = new Map<string, string>();
  for (const [name, slug, description, location] of organisers) {
    const organiser = await prisma.organiser.upsert({
      where: { slug },
      create: { name, slug, description, location, contactEmail: `hello@${slug}.example` },
      update: { name, description, location, contactEmail: `hello@${slug}.example` },
    });
    organiserRecords.set(slug, organiser.id);
  }

  const events = [
    {
      title: "Designing for Community",
      slug: "designing-for-community",
      description: "An evening of practical conversations about designing services, spaces and programmes that welcome more people.",
      shortDescription: "Creative community conversations and practical workshops.",
      categorySlug: "arts-culture",
      organiserSlug: "lagos-creatives",
      format: "IN_PERSON" as const,
      venueName: "The Civic Studio",
      venueAddress: "12 Broad Street, Lagos",
      startAt: new Date("2027-02-18T17:30:00.000Z"),
      endAt: new Date("2027-02-18T20:30:00.000Z"),
      price: 15000,
    },
    {
      title: "Build Night: From Idea to Demo",
      slug: "build-night-from-idea-to-demo",
      description: "Bring an idea, find collaborators and ship a focused demo with guidance from product and engineering mentors.",
      shortDescription: "A hands-on evening for builders, designers and founders.",
      categorySlug: "technology",
      organiserSlug: "future-builders",
      format: "HYBRID" as const,
      venueName: "Gatherly Labs",
      venueAddress: "Victoria Island, Lagos",
      onlineUrl: "https://example.test/build-night",
      startAt: new Date("2027-03-06T16:00:00.000Z"),
      endAt: new Date("2027-03-06T19:00:00.000Z"),
      price: 0,
    },
  ] as const;

  for (const event of events) {
    const organiserId = organiserRecords.get(event.organiserSlug);
    const categoryId = categoryRecords.get(event.categorySlug);
    if (!organiserId || !categoryId) continue;

    await prisma.event.upsert({
      where: { slug: event.slug },
      create: {
        title: event.title,
        slug: event.slug,
        description: event.description,
        shortDescription: event.shortDescription,
        categoryId,
        organiserId,
        format: event.format,
        status: "PUBLISHED",
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        onlineUrl: "onlineUrl" in event ? event.onlineUrl : null,
        startAt: event.startAt,
        endAt: event.endAt,
        isFeatured: event.slug === "build-night-from-idea-to-demo",
        ticketTypes: {
          create: {
            name: event.price === 0 ? "Free entry" : "General admission",
            priceMinor: event.price,
            currency: "NGN",
            quantityAvailable: 100,
            isActive: true,
          },
        },
      },
      update: {
        title: event.title,
        description: event.description,
        shortDescription: event.shortDescription,
        categoryId,
        organiserId,
        format: event.format,
        status: "PUBLISHED",
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        onlineUrl: "onlineUrl" in event ? event.onlineUrl : null,
        startAt: event.startAt,
        endAt: event.endAt,
        isFeatured: event.slug === "build-night-from-idea-to-demo",
      },
    });
  }
}

await seedAdmin();
await seedPublicEvents();
