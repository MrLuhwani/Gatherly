import { z } from "zod";
export { slugify } from "./slug.js";

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//.test(value), {
    message: "Must be an HTTP or HTTPS URL",
  });

const databaseUrlSchema = z
  .string()
  .url()
  .refine((value) => /^postgres(?:ql)?:\/\//.test(value), {
    message: "Must be a PostgreSQL connection URL",
  });

export const publicEnvironmentSchema = z.object({
  NEXT_PUBLIC_API_URL: httpUrlSchema,
});

export const serverEnvironmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: httpUrlSchema.default("http://localhost:3000"),
  DATABASE_URL: databaseUrlSchema,
  JWT_SECRET: z.string().min(32).default("development-only-secret-change-me-123456"),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function parseServerEnvironment(
  environment: Record<string, string | undefined>,
): ServerEnvironment {
  const result = serverEnvironmentSchema.safeParse(environment);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => {
        const name = issue.path.length ? issue.path.join(".") : "environment";
        return `- ${name}: ${issue.message}`;
      })
      .join("\n");

    throw new Error(`Invalid server environment:\n${details}`);
  }

  return result.data;
}