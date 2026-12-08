import "server-only";

import { type ZodType } from "zod";

import { env } from "@/lib/env";

import { ApiError, InvalidResponseError, NotFoundError, UpstreamError } from "./errors";

/** Upstream data is static; one hour keeps it fresh enough while sparing the API. */
export const REVALIDATE_SECONDS = 3600;

export type QueryParams = Record<string, string | number>;

export type RequestOptions<T> = {
  schema: ZodType<T>;
  method?: "GET" | "POST";
  query?: QueryParams;
  body?: unknown;
  /** Data Cache tags (GET only). */
  tags?: string[];
};

export type ApiResponse<T> = {
  data: T;
  headers: Headers;
};

export type ApiClientConfig = {
  baseUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Total attempts for idempotent requests (1 = no retry). */
  maxAttempts?: number;
  retryDelayMs?: number;
  revalidateSeconds?: number;
};

export type ApiClient = <T>(path: string, options: RequestOptions<T>) => Promise<ApiResponse<T>>;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createApiClient(config: ApiClientConfig): ApiClient {
  const {
    baseUrl,
    fetch: fetchImpl = (...args) => fetch(...args),
    timeoutMs = 8000,
    maxAttempts = 2,
    retryDelayMs = 300,
    revalidateSeconds = REVALIDATE_SECONDS,
  } = config;

  async function attempt<T>(url: string, options: RequestOptions<T>): Promise<ApiResponse<T>> {
    const method = options.method ?? "GET";
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(options.body === undefined
            ? {}
            : { "Content-Type": "application/json; charset=UTF-8" }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(timeoutMs),
        ...(method === "GET"
          ? { next: { revalidate: revalidateSeconds, tags: options.tags } }
          : { cache: "no-store" as const }),
      });
    } catch (error) {
      // DOMException is not guaranteed to extend Error in every runtime — check the name.
      const timedOut =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "TimeoutError";
      throw new UpstreamError(
        timedOut ? `Request timed out after ${timeoutMs}ms` : "Network request failed",
        url,
        undefined,
        { cause: error },
      );
    }

    if (response.status === 404) {
      throw new NotFoundError("Resource not found", url);
    }
    if (!response.ok) {
      throw new UpstreamError(`Upstream responded with ${response.status}`, url, response.status);
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch (error) {
      throw new InvalidResponseError("Response body is not valid JSON", url, { cause: error });
    }

    const parsed = options.schema.safeParse(json);
    if (!parsed.success) {
      throw new InvalidResponseError("Response does not match the expected schema", url, {
        cause: parsed.error,
      });
    }
    return { data: parsed.data, headers: response.headers };
  }

  return async function request<T>(path: string, options: RequestOptions<T>) {
    const url = buildUrl(baseUrl, path, options.query);
    const attempts = (options.method ?? "GET") === "GET" ? Math.max(1, maxAttempts) : 1;

    for (let n = 1; ; n++) {
      try {
        return await attempt(url, options);
      } catch (error) {
        const retryable = error instanceof UpstreamError && error.isRetryable;
        if (!retryable || n >= attempts) throw error;
        await wait(retryDelayMs * n);
      }
    }
  };
}

export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const url = new URL(path.replace(/^\/+/, ""), `${baseUrl}/`);
  for (const [key, value] of Object.entries(query ?? {})) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export const apiRequest: ApiClient = createApiClient({ baseUrl: env.JSONPLACEHOLDER_API_URL });

export { ApiError, InvalidResponseError, NotFoundError, UpstreamError };
