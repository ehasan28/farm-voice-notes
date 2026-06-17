import { pageById, INBOX_PAGE_ID } from "../lib/pages";
import { writeEntry } from "../lib/notion";
import { json, authorized } from "../lib/http";

/**
 * Write a note to a user-chosen page. Used by the iPhone Shortcut after the farmer picks a
 * page from the menu (the "ask if unsure" path). Body: { text: string, pageId: string }.
 * pageId "inbox" (or empty) routes to INBOX_PAGE_ID if configured.
 */
export async function POST(request: Request): Promise<Response> {
  if (!authorized(request)) return json(401, { error: "unauthorized" });

  let body: { text?: string; pageId?: string };
  try {
    body = (await request.json()) as { text?: string; pageId?: string };
  } catch {
    return json(400, { error: "invalid json body" });
  }

  const text = (body.text ?? "").trim();
  if (!text) return json(400, { error: "missing text" });

  let pageId = (body.pageId ?? "").trim();
  let pageName = "Inbox";

  if (!pageId || pageId === "inbox") {
    if (!INBOX_PAGE_ID) return json(400, { error: "no inbox page configured (set INBOX_PAGE_ID)" });
    pageId = INBOX_PAGE_ID;
  } else {
    const page = pageById(pageId);
    if (!page) return json(400, { error: `unknown pageId: ${pageId}` });
    pageId = page.pageId;
    pageName = page.name;
  }

  try {
    const r = await writeEntry(pageId, pageName, text);
    return json(200, { status: "saved", message: `✅ ${r.pageName} — ${r.header}`, saved: [r] });
  } catch (e: any) {
    return json(500, { error: `notion write failed: ${e?.message ?? e}` });
  }
}
