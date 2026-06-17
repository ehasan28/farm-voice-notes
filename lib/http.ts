/** JSON Response helper. */
export function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/** Shared-secret check. If FARM_SECRET is unset (local dev), allow everything. */
export function authorized(request: Request): boolean {
  const secret = process.env.FARM_SECRET;
  if (!secret) return true;
  return request.headers.get("x-farm-secret") === secret;
}
