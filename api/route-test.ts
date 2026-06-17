import { PAGES } from "../lib/pages";
import { route } from "../lib/route";
import { json, authorized } from "../lib/http";

/**
 * Dev helper: route a TYPED transcript (no audio, no Notion write) so you can sanity-check
 * Gemini's page routing fast. Body: { transcript: string }. Safe to delete in production.
 *
 *   curl -s $URL/api/route-test -H "x-farm-secret: $S" -H "content-type: application/json" \
 *     -d '{"transcript":"আজকে দেশি মুরগিরে কৃমির ওষুধ দিছি, আর একটা ফাউমি মোরগ জবাই করছি"}'
 */
export async function POST(request: Request): Promise<Response> {
  if (!authorized(request)) return json(401, { error: "unauthorized" });

  let body: { transcript?: string };
  try {
    body = (await request.json()) as { transcript?: string };
  } catch {
    return json(400, { error: "invalid json body" });
  }
  const transcript = (body.transcript ?? "").trim();
  if (!transcript) return json(400, { error: "missing transcript" });

  try {
    return json(200, { transcript, entries: await route(transcript, PAGES) });
  } catch (e: any) {
    return json(500, { error: `${e?.message ?? e}` });
  }
}
