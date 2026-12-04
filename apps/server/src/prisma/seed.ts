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

await seedAdmin();
