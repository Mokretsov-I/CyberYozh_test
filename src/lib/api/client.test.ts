import { z } from "zod";

import { jsonResponse } from "@/test/fixtures";

import { buildUrl, createApiClient } from "./client";
import { InvalidResponseError, NotFoundError, UpstreamError } from "./errors";

const BASE = "https://api.test";
const schema = z.object({ ok: z.boolean() });

function setup(...responses: Array<Response | Error | DOMException>) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Response) fetchMock.mockResolvedValueOnce(response);
    else fetchMock.mockRejectedValueOnce(response);
  }
  const request = createApiClient({ baseUrl: BASE, fetch: fetchMock, retryDelayMs: 0 });
  return { request, fetchMock };
}

describe("createApiClient", () => {
  it("returns validated data and response headers", async () => {
    const { request, fetchMock } = setup(
      jsonResponse({ ok: true }, { headers: { "x-total-count": "100" } }),
    );

    const result = await request("/posts", {
      schema,
      query: { _start: 0, _limit: 12 },
      tags: ["posts"],
    });

    expect(result.data).toEqual({ ok: true });
    expect(result.headers.get("x-total-count")).toBe("100");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE}/posts?_start=0&_limit=12`);
    expect(init).toMatchObject({ method: "GET", next: { revalidate: 3600, tags: ["posts"] } });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("sends JSON bodies for POST without caching", async () => {
    const { request, fetchMock } = setup(jsonResponse({ ok: true }, { status: 201 }));

    await request("/posts/1/comments", { schema, method: "POST", body: { a: 1 } });

    const init = fetchMock.mock.calls[0]![1]!;
    expect(init).toMatchObject({ method: "POST", body: '{"a":1}', cache: "no-store" });
    expect(init.headers).toMatchObject({ "Content-Type": "application/json; charset=UTF-8" });
    expect(init).not.toHaveProperty("next");
  });

  it("maps 404 to NotFoundError without retrying", async () => {
    const { request, fetchMock } = setup(jsonResponse({}, { status: 404 }));

    await expect(request("/posts/999", { schema })).rejects.toBeInstanceOf(NotFoundError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries an idempotent GET once on 5xx and succeeds", async () => {
    const { request, fetchMock } = setup(
      jsonResponse({}, { status: 503 }),
      jsonResponse({ ok: true }),
    );

    await expect(request("/posts", { schema })).resolves.toMatchObject({ data: { ok: true } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up after the configured attempts", async () => {
    const { request, fetchMock } = setup(
      new TypeError("fetch failed"),
      new TypeError("fetch failed"),
    );

    const error = await request("/posts", { schema }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UpstreamError);
    expect((error as UpstreamError).message).toBe("Network request failed");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry 4xx errors", async () => {
    const { request, fetchMock } = setup(jsonResponse({}, { status: 429 }));

    const error = await request("/posts", { schema }).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 429, isRetryable: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never retries POST requests", async () => {
    const { request, fetchMock } = setup(jsonResponse({}, { status: 500 }));

    await expect(request("/x", { schema, method: "POST", body: {} })).rejects.toBeInstanceOf(
      UpstreamError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports timeouts distinctly", async () => {
    const timeout = new DOMException("The operation timed out.", "TimeoutError");
    const { request } = setup(timeout, timeout);

    await expect(request("/posts", { schema })).rejects.toThrow("Request timed out after 8000ms");
  });

  it("rejects payloads that do not match the schema", async () => {
    const { request } = setup(jsonResponse({ ok: "yes" }));

    await expect(request("/posts", { schema })).rejects.toBeInstanceOf(InvalidResponseError);
  });

  it("rejects non-JSON bodies", async () => {
    const { request } = setup(new Response("<html>", { status: 200 }));

    await expect(request("/posts", { schema })).rejects.toThrow("not valid JSON");
  });
});

describe("buildUrl", () => {
  it("joins base and path without duplicate slashes", () => {
    expect(buildUrl("https://a.test", "/posts/1")).toBe("https://a.test/posts/1");
    expect(buildUrl("https://a.test/api", "posts")).toBe("https://a.test/api/posts");
  });
});
