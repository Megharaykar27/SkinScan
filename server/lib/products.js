// Real product suggestions from Open Beauty Facts (https://world.openbeautyfacts.org),
// a free, open database of cosmetics. Every product's ingredient list is then checked
// by the Python analyzer against this user's skin profile and ranked.
import { checkProducts } from "./analyzer.js";

const OBF = process.env.OBF_URL || "https://world.openbeautyfacts.org";
const UA = "SkinScan/1.0 (open-source portfolio project)";
const TTL = 24 * 60 * 60 * 1000;
const cache = new Map(); // search term -> { at, items }

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function search(term, size = 40) {
  const hit = cache.get(term);
  if (hit && Date.now() - hit.at < TTL) return hit.items;
  const url = `${OBF}/cgi/search.pl?` + new URLSearchParams({
    search_terms: term, search_simple: "1", action: "process", json: "1", page_size: String(size),
    fields: "code,product_name,product_name_en,brands,image_front_small_url,image_url,ingredients_text,ingredients_text_en",
  });
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`Open Beauty Facts ${res.status}`);
  const data = await res.json();
  const items = (data.products || [])
    .map((p) => ({
      id: String(p.code),
      name: clean(p.product_name_en || p.product_name),
      brand: clean(String(p.brands || "").split(",")[0]),
      image: p.image_front_small_url || p.image_url || null,
      ingredients: clean(p.ingredients_text_en || p.ingredients_text),
      url: `${OBF}/product/${p.code}`,
    }))
    .filter((p) => p.name && p.ingredients.length > 20);
  cache.set(term, { at: Date.now(), items });
  return items;
}

// Search + score + rank. Tries the specific term first, then a broad category, keeps
// products that contain the step's key ingredients, and ranks them for this person's skin.
// Returns { products, source, error? }
export async function suggest(term, profile, { fallback = "", mustContain = [], limit = 6 } = {}) {
  let items = [];
  try {
    for (const t of [term, fallback].filter(Boolean)) {
      const seen = new Set(items.map((p) => p.id));
      items.push(...(await search(t)).filter((p) => !seen.has(p.id)));
      if (items.length >= 12) break;
    }
  } catch (err) {
    if (!items.length) return { products: [], source: "Open Beauty Facts", error: "Product search is unavailable right now. The ingredient tips above still apply." };
  }
  const want = mustContain.map((w) => w.toLowerCase());
  const contains = (p) => want.filter((w) => p.ingredients.toLowerCase().includes(w));
  if (want.length) {
    const match = items.filter((p) => contains(p).length);
    if (match.length >= 2) items = match;
  }
  items = items.slice(0, 40);
  if (!items.length) return { products: [], source: "Open Beauty Facts" };
  const { results } = await checkProducts(items.map((p) => ({ id: p.id, ingredients_text: p.ingredients })), profile);
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  const ranked = items
    .map((p) => ({ ...p, check: byId[p.id], has: contains(p) }))
    .filter((p) => p.check && p.check.score !== null && !p.check.avoid.length) // never suggest something with an "avoid" ingredient
    .map((p) => ({ ...p, rank: p.check.score + 8 * Math.min(p.has.length, 2) }))
    .sort((a, b) => b.rank - a.rank);
  return {
    products: ranked.slice(0, limit).map(({ ingredients, rank, ...p }) => p),
    source: "Open Beauty Facts",
  };
}

// Free-text product lookup for the label checker ("CeraVe moisturising cream")
export async function findProducts(q) {
  try {
    return { products: (await search(q, 20)).slice(0, 12), source: "Open Beauty Facts" };
  } catch {
    return { products: [], source: "Open Beauty Facts", error: "Product search is unavailable right now. Try a photo of the label instead." };
  }
}
