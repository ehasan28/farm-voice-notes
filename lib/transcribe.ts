import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Seed Whisper with the farm's recurring vocabulary (medicine names, diseases, animals)
 * so they survive transcription instead of being "corrected" into common words.
 * Whisper uses this `prompt` only as a bias hint — it is not added to the output.
 */
const VOCAB_PROMPT =
  "খামারের দৈনিক নোট। প্রাণী/ফসল: দেশি মুরগি, ফাউমি মুরগি, কবুতর, লিচু, লেবু, কুল, ঘাস। " +
  "রোগ ও চিকিৎসা: রানিক্ষেত, গুটি বসন্ত, কৃমির ওষুধ, ঠান্ডা, ঝিমানো, জবাই। " +
  "ওষুধ: Lisovet, Sefa-1, Megazinc, Glucose, Vit B-Complex, calcium, electrolytes, RDV vaccine. " +
  "অন্যান্য: ডিম, বাচ্চা, মোরগ, খাঁচা, তাওয়া, বেজি, শেয়াল, ওজন, গ্রাম।";

/**
 * Transcribe a Bangla audio clip with Groq's free-tier Whisper-large-v3.
 * @param file  the recorded audio (m4a/mp3/wav/…) as a web File
 * @param model "whisper-large-v3" (most accurate) or "whisper-large-v3-turbo" (faster)
 */
export async function transcribe(
  file: File,
  model: "whisper-large-v3" | "whisper-large-v3-turbo" = "whisper-large-v3"
): Promise<string> {
  const res = await groq.audio.transcriptions.create({
    file,
    model,
    language: "bn",
    prompt: VOCAB_PROMPT,
    temperature: 0,
  });
  return (res.text ?? "").trim();
}
