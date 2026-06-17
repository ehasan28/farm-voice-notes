import { Client } from "@notionhq/client";

const notion = new Client({ auth: process.env.NOTION_TOKEN });

// ── Bangla ⇄ ASCII digits ────────────────────────────────────────────────────
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
const toBangla = (s: string) => s.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);

/** Today in Asia/Dhaka (UTC+6, no DST). */
function todayDhaka(): { d: number; m: number; y: number; ms: number } {
  const now = new Date(Date.now() + 6 * 3600 * 1000);
  return {
    d: now.getUTCDate(),
    m: now.getUTCMonth() + 1,
    y: now.getUTCFullYear(),
    ms: Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  };
}

/** Parse a header line like `13/5/26 — 229` (digits may be Bangla). */
function parseHeader(line: string): { dateMs?: number; number?: number } | undefined {
  const a = toAscii(line);
  const date = a.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/);
  if (!date) return undefined;
  let year = Number(date[3]);
  if (year < 100) year += 2000;
  const dateMs = Date.UTC(year, Number(date[2]) - 1, Number(date[1]));
  const num = a.match(/[—–-]\s*(\d{1,5})\b/); // the running day-counter after the dash
  return { dateMs, number: num ? Number(num[1]) : undefined };
}

type Latest = { dividerId?: string; lastNumber?: number; lastDateMs?: number; bangla: boolean };

function blockText(b: any): string {
  return (b?.paragraph?.rich_text ?? []).map((r: any) => r.plain_text ?? "").join("").trim();
}

/**
 * Read the top of a page: locate the first divider (the log starts right after it) and
 * parse the newest entry's date + running number so we can continue the series.
 */
async function readLatest(pageId: string): Promise<Latest> {
  const res = await notion.blocks.children.list({ block_id: pageId, page_size: 40 });
  const blocks = res.results as any[];

  let dividerId: string | undefined;
  let headerLine: string | undefined;

  const dividerIdx = blocks.findIndex((b) => b.type === "divider");
  if (dividerIdx >= 0) {
    dividerId = blocks[dividerIdx].id;
    for (let i = dividerIdx + 1; i < blocks.length; i++) {
      const txt = blockText(blocks[i]);
      if (txt) {
        headerLine = txt;
        break;
      }
    }
  }
  // Fallback: no divider — find the first dated line anywhere, just to copy its number style.
  if (headerLine === undefined) {
    for (const b of blocks) {
      const txt = blockText(b);
      if (txt && /\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}/.test(toAscii(txt))) {
        headerLine = txt;
        break;
      }
    }
  }

  const parsed = headerLine ? parseHeader(headerLine) : undefined;
  return {
    dividerId,
    lastNumber: parsed?.number,
    lastDateMs: parsed?.dateMs,
    bangla: headerLine ? /[০-৯]/.test(headerLine) : false,
  };
}

/** Build today's header line, continuing the running day-counter and digit style. */
function buildHeader(latest: Latest): string {
  const t = todayDhaka();
  let header = `${t.d}/${t.m}/${String(t.y).slice(2)}`;
  if (latest.lastNumber !== undefined && latest.lastDateMs !== undefined) {
    const dayDiff = Math.max(0, Math.round((t.ms - latest.lastDateMs) / 86_400_000));
    header = `${header} — ${latest.lastNumber + dayDiff}`;
  }
  return latest.bangla ? toBangla(header) : header;
}

const MAX_LEN = 1900; // Notion rich-text content cap is 2000 chars
function splitLong(line: string): string[] {
  if (line.length <= MAX_LEN) return [line];
  const out: string[] = [];
  for (let i = 0; i < line.length; i += MAX_LEN) out.push(line.slice(i, i + MAX_LEN));
  return out;
}

function paragraph(text: string) {
  return {
    object: "block",
    type: "paragraph",
    paragraph: { rich_text: [{ type: "text", text: { content: text } }] },
  };
}

/**
 * Prepend a dated entry to the top of a page's log (right after its first divider, or at the
 * very top if there is no divider). Returns the header line that was written.
 */
export async function writeEntry(
  pageId: string,
  pageName: string,
  body: string
): Promise<{ header: string; pageName: string }> {
  const latest = await readLatest(pageId);
  const header = buildHeader(latest);

  const bodyLines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .flatMap(splitLong);

  const children = [paragraph(header), ...bodyLines.map(paragraph)];

  const position = latest.dividerId
    ? { type: "after_block" as const, after_block: { id: latest.dividerId } }
    : { type: "start" as const };

  await notion.blocks.children.append({
    block_id: pageId,
    children: children as any,
    position,
  });

  return { header, pageName };
}
