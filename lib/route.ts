import { GoogleGenAI, Type } from "@google/genai";
import type { FarmPage } from "./pages";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export type RoutedEntry = {
  pageId: string; // a known page id, or "inbox"
  pageName: string;
  confidence: number; // 0..1
  text: string; // cleaned Bangla note
};

/**
 * Read a raw Bangla transcript and split/route it into one entry per relevant page,
 * with a confidence score. Returns structured JSON via Gemini's response schema.
 */
export async function route(transcript: string, pages: FarmPage[]): Promise<RoutedEntry[]> {
  const pageList = pages
    .map((p) => `- id="${p.pageId}" | name="${p.name}" | aliases: ${p.aliases.join(", ")} | ${p.description}`)
    .join("\n");

  const system = [
    "You route a Bangladeshi farmer's spoken daily notes (Bangla) into the correct Notion page.",
    "",
    "Available pages:",
    pageList,
    "",
    "Rules:",
    "- Derive entries ONLY from the transcript. Never invent facts.",
    "- One recording may cover several animals/crops — split it into one entry per page.",
    "- For each entry: pageId = one id above (or \"inbox\"); pageName = that page's name; text = the cleaned Bangla note for that page.",
    "- Light cleanup only: fix obvious speech-to-text slips, keep the farmer's wording and tone, do NOT translate or summarize away detail.",
    "- PRESERVE every number, weight, time, medicine name and English word exactly as spoken.",
    "- If the farmer names a page, trust it. Carefully distinguish দেশি মুরগি from ফাউমি মুরগি.",
    "- confidence = certainty about the page choice (0..1). Be honest; low confidence triggers a manual pick.",
    "- If a part fits no page, use pageId=\"inbox\", pageName=\"Inbox\", confidence=0.",
  ].join("\n");

  const res = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: transcript,
    config: {
      systemInstruction: system,
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          entries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pageId: { type: Type.STRING },
                pageName: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                text: { type: Type.STRING },
              },
              required: ["pageId", "pageName", "confidence", "text"],
              propertyOrdering: ["pageId", "pageName", "confidence", "text"],
            },
          },
        },
        required: ["entries"],
      },
    },
  });

  let parsed: { entries?: RoutedEntry[] };
  try {
    parsed = JSON.parse(res.text ?? "{}");
  } catch {
    parsed = {};
  }
  return (parsed.entries ?? []).filter((e) => e && typeof e.text === "string" && e.text.trim());
}
