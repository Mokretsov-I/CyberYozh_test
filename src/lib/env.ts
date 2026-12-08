import { z } from "zod";

const urlWithoutTrailingSlash = z.url().transform((value) => value.replace(/\/+$/, ""));

const envSchema = z.object({
  JSONPLACEHOLDER_API_URL: urlWithoutTrailingSlash.default("https://jsonplaceholder.typicode.com"),
  SITE_URL: urlWithoutTrailingSlash.default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Parses and validates environment variables. Fails fast with a readable message
 * instead of producing broken URLs at request time.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse({
    // Empty strings (e.g. `ARG` without a value in Docker) mean "use the default".
    JSONPLACEHOLDER_API_URL: source.JSONPLACEHOLDER_API_URL || undefined,
    SITE_URL: source.SITE_URL || undefined,
  });
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env: Env = parseEnv(process.env);
