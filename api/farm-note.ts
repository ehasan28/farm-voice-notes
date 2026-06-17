import { PAGES, pageById } from "../lib/pages";
import { transcribe } from "../lib/transcribe";
import { route } from "../lib/route";
import { writeEntry } from "../lib/notion";
import { json, authorized } from "../lib/http";

/** Below this confidence the entry is sent back for a manual page pick instead of auto-saved. */
const CONFIDENCE_THRESHOLD = 0.75;

type Saved = { pageName: string; header: string };
type Pending = { text: string; suggestion?: string };

/** Pull the audio out of the request whether it's multipart form-data or a raw file body. */
async function getAudio(request: Request): Promise<File> {
  const ct = request.headers.get("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    const form = await request.formData();
    const f =
      form.get("audio") ??
      form.get("file") ??
      [...form.values()].find((v) => v instanceof File);
    if (f instanceof File) return f;
    throw new Error("no 'audio' file field in form data");
  }
  const buf = await request.arrayBuffer();
  if (!buf.byteLength) throw new Error("empty request body / no audio");
  return new File([buf], "note.m4a", { type: ct || "audio/m4a" });
}

function buildMessage(saved: Saved[], pending: Pending[]): string {
  const parts: string[] = [];
  if (saved.length) {
    parts.push("✅ যোগ হয়েছে:\n" + saved.map((s) => `• ${s.pageName} — ${s.header}`).join("\n"));
  }
  if (pending.length) {
    parts.push(
      "❓ কোন পেজে যাবে নিশ্চিত নই — বেছে দিন:\n" +
        pending.map((p) => `• ${p.text.slice(0, 40)}${p.text.length > 40 ? "…" : ""}`).join("\n")
    );
  }
  return parts.join("\n\n") || "কিছু যোগ হয়নি।";
}

/** Health check: confirms the function is up and shows the pages it knows about. */
export function GET(): Response {
  return json(200, { ok: true, pages: PAGES.map((p) => p.name) });
}

export async function POST(request: Request): Promise<Response> {
  if (!authorized(request)) return json(401, { error: "unauthorized" });

  let transcript = "";
  try {
    transcript = await transcribe(await getAudio(request));
  } catch (e: any) {
    return json(400, { error: `audio/transcription failed: ${e?.message ?? e}` });
  }
  if (!transcript) {
    return json(200, { status: "empty", message: "🔇 কিছু শুনতে পাইনি।", transcript: "" });
  }

  let entries;
  try {
    entries = await route(transcript, PAGES);
  } catch (e: any) {
    return json(500, { error: `routing failed: ${e?.message ?? e}`, transcript });
  }

  const saved: Saved[] = [];
  const pending: Pending[] = [];

  for (const entry of entries) {
    const page = pageById(entry.pageId);
    if (page && entry.confidence >= CONFIDENCE_THRESHOLD) {
      try {
        saved.push(await writeEntry(page.pageId, page.name, entry.text));
      } catch {
        pending.push({ text: entry.text, suggestion: page.name }); // write failed → let user retry via confirm
      }
    } else {
      pending.push({ text: entry.text, suggestion: page?.name });
    }
  }

  return json(200, {
    status: pending.length ? "needs_choice" : "saved",
    message: buildMessage(saved, pending),
    transcript,
    saved,
    pending,
    // Candidates for the Shortcut's "Choose from Menu" when something is pending.
    candidates: PAGES.map((p) => ({ pageId: p.pageId, name: p.name })),
  });
}
