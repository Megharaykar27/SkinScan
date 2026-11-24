// Optional Gemini features (free key from https://aistudio.google.com).
// Without a key SkinScan uses its own rule-based writing and in-browser text reading.
import { GoogleGenAI } from "@google/genai";

const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ai = KEY ? new GoogleGenAI({ apiKey: KEY }) : null;
export const geminiOn = !!ai;

// A warm, specific 3-4 sentence summary of a scan. The numbers come from our own
// analyzer; Gemini only writes them up, so it can't invent results.
export async function writeSummary(result, profile, name) {
  if (!ai) return null;
  const facts = {
    skin_score: result.skin_score, levels: result.levels, overall: result.overall,
    worst_zones: Object.fromEntries(result.concerns.map((c) => [c.metric, c.worst_zone])),
    skin_type_guess: result.skin_type_guess, user_says: profile, photo_warnings: result.quality.warnings,
  };
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts: [{ text:
`You are a kind, practical skincare guide inside an app called SkinScan.
Write 3-4 short sentences for ${name || "the user"} about this cosmetic skin scan.
Use ONLY these measured facts; do not add new findings or diagnose any condition:
${JSON.stringify(facts)}
Mention the main 1-2 things to work on and one positive. Plain, warm, simple English. No lists, no emojis, no medical terms.` }] }],
    config: { temperature: 0.5, maxOutputTokens: 220 },
  });
  return (res.text || "").trim() || null;
}

// Read the ingredient list from a label photo (better than OCR on curved or glossy bottles)
export async function readLabel(jpeg) {
  if (!ai) return null;
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts: [
      { inlineData: { mimeType: "image/jpeg", data: jpeg.toString("base64") } },
      { text: 'This is a cosmetic product label. Copy ONLY the ingredient list exactly as printed, comma-separated, starting with "Ingredients:". If you cannot see an ingredient list, reply with just NONE. Also, on the first line, write "Product: <name>" if the product name is visible.' },
    ] }],
    config: { temperature: 0 },
  });
  const text = (res.text || "").trim();
  if (!text || /^none$/i.test(text)) return null;
  const product = text.match(/^Product:\s*(.+)$/im)?.[1]?.trim();
  return { text: text.replace(/^Product:.*$/im, "").trim(), product };
}
