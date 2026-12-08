/** Liveness probe for Docker/orchestrators. Intentionally does not call the upstream API. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { status: "ok", uptime: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
