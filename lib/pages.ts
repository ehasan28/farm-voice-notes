/**
 * Target Notion pages the voice notes get routed into.
 * Seeded from the 🧑🏻‍🌾 Farming hub. Adding a future page = one entry here.
 *
 * `aliases` + `description` are the cues Gemini uses to disambiguate — most importantly
 * দেশি মুরগি vs ফাউমি মুরগি, which are two separate pages.
 */
export type FarmPage = {
  pageId: string;
  name: string; // exact Notion page title
  aliases: string[]; // spoken variants that should map here
  description: string; // helps the router pick the right page
};

export const PAGES: FarmPage[] = [
  {
    pageId: "219de874-59d8-8078-9a0c-e04250cbbf86",
    name: "দেশি মুরগি পালন",
    aliases: ["দেশি মুরগি", "দেশি", "deshi murgi", "local chicken", "native chicken"],
    description:
      "Native/desi free-range chicken rearing: hens, মোরগ, বাচ্চা, ডিম, predators (বেজি/শেয়াল/খাটাশ), vaccines (রানিক্ষেত/RDV), গুটি বসন্ত, deworming. Default for generic 'মুরগি' talk UNLESS Fayoumi is named.",
  },
  {
    pageId: "219de874-59d8-807d-a33f-d82ce066b555",
    name: "ফাউমি মুরগি পালন",
    aliases: ["ফাউমি", "ফাউমি মুরগি", "fayoumi", "faumi", "foumi"],
    description:
      "Fayoumi-breed chickens specifically. ONLY use when the farmer explicitly says ফাউমি/Fayoumi.",
  },
  {
    pageId: "235de874-59d8-804a-b6ce-ceb207bb75b4",
    name: "কবুতর পালন",
    aliases: ["কবুতর", "pigeon", "kobutor"],
    description: "Pigeon rearing.",
  },
  {
    pageId: "2cbde874-59d8-802f-9891-fd6261ef93c0",
    name: "লিচু চাষ",
    aliases: ["লিচু", "lychee", "litchi"],
    description: "Lychee fruit tree cultivation.",
  },
  {
    pageId: "31ede874-59d8-8006-8f88-f27d78bb617f",
    name: "লেবু রক্ষণাবেক্ষণ",
    aliases: ["লেবু", "lemon", "lime"],
    description: "Lemon tree care/maintenance.",
  },
  {
    pageId: "332de874-59d8-80d3-adce-cd3edb346199",
    name: "কুল চাষ",
    aliases: ["কুল", "বরই", "boroi", "jujube", "plum"],
    description: "Kul / jujube (বরই) fruit cultivation.",
  },
  {
    pageId: "31ede874-59d8-8039-8023-c736074daf49",
    name: "ঘাস (Test)",
    aliases: ["ঘাস", "grass", "napier", "test", "টেস্ট"],
    description:
      "Napier/grass fodder plot. ALSO the safe test target during setup — route here when the farmer literally says 'test/টেস্ট'.",
  },
  // NOT auto-targeted: গরু-ছাগল খামার প্রশিক্ষণ (35cde874-59d8-8027-80c3-e3ec1c6e113a) is a
  // training-course log, not a daily herd journal. If you start a real cattle/goat daily log,
  // add it here with a clear description so cattle notes stop falling into the inbox.
];

/** Optional catch-all page for notes the router couldn't place. */
export const INBOX_PAGE_ID = process.env.INBOX_PAGE_ID || "";

const stripDashes = (s: string) => s.replace(/-/g, "");

/** Look up a page by id, tolerant of dashed/undashed UUIDs. */
export function pageById(id: string): FarmPage | undefined {
  if (!id) return undefined;
  const target = stripDashes(id);
  return PAGES.find((p) => stripDashes(p.pageId) === target);
}
