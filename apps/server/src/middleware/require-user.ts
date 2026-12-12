import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "./async-handler.js";

export const ATTENDEE_COOKIE = "gatherly_attendee";

export type AttendeeUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
};

export type AttendeeLookup = (id: string) => Promise<AttendeeUser | null>;

export function createRequireUser(
  jwtSecret: string,
  findUser: AttendeeLookup = async (id) =>
    prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, emailVerified: true },
    }),
): RequestHandler {
  return asyncHandler(async (request, response, next) => {
    const token = request.cookies?.[ATTENDEE_COOKIE];
    if (typeof token !== "string") {
      response.status(401).json({ error: { message: "Unauthorized" } });
      return;
    }

    let subject: string;
    try {
      const verified = jwt.verify(token, jwtSecret, {
        issuer: "gatherly",
        audience: "gatherly-attendee",
      });
      if (
        typeof verified === "string" ||
        verified.role !== "attendee" ||
        typeof verified.sub !== "string"
      ) {
        response.status(401).json({ error: { message: "Unauthorized" } });
        return;
      }
      subject = verified.sub;
    } catch {
      response.status(401).json({ error: { message: "Unauthorized" } });
      return;
    }

    const user = await findUser(subject);
    if (!user) {
      response.status(401).json({ error: { message: "Unauthorized" } });
      return;
    }

    request.attendeeUser = user;
    next();
  });
}

declare global {
  namespace Express {
    interface Request {
      attendeeUser?: AttendeeUser;
    }
  }
}
