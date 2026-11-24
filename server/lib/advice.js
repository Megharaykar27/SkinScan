// Plain-English advice: what each measure means, everyday tips, a written summary,
// when to see a dermatologist, and a personalised AM / PM routine.
// Everything here is general skincare guidance, not medical advice.

export const METRIC_INFO = {
  redness:   { label: "Redness",    concern: "redness",      short: "pink or flushed areas",                    good: "little redness" },
  oiliness:  { label: "Oiliness",   concern: "oiliness",     short: "shine from extra oil",                     good: "very little shine" },
  spots:     { label: "Dark spots", concern: "pigmentation", short: "patches darker than the skin around them", good: "very few dark spots" },
  texture:   { label: "Texture",    concern: "texture",      short: "visible bumps and pores",                  good: "smooth-looking texture" },
  blemishes: { label: "Blemishes",  concern: "acne",         short: "small red bumps, like breakouts",          good: "very few blemishes" },
  dark_circles: { label: "Dark circles", concern: "dark_circles", short: "darker skin under the eyes",          good: "bright under-eyes" },
};
export const ZONE_LABEL = { forehead: "forehead", nose: "nose", left_cheek: "left cheek", right_cheek: "right cheek", chin: "chin", under_eyes: "under-eyes" };
export const CONCERNS = ["acne", "oiliness", "redness", "pigmentation", "texture", "dryness", "aging", "dark_circles"];

export const TIPS = {
  redness: [
    "Wash with lukewarm, not hot, water and pat dry.",
    "Choose fragrance-free products and add one new product at a time.",
    "Heat, spicy food, alcohol and strong sun can trigger flushing. Notice what sets yours off.",
  ],
  oiliness: [
    "Don't over-wash: twice a day is enough. Stripping skin can make it produce more oil.",
    "Still moisturise, with a light, oil-free gel.",
    "Blotting papers during the day are kinder than extra washing.",
  ],
  pigmentation: [
    "Sunscreen every day (SPF 50) is the single biggest help. Dark spots darken in the sun.",
    "Reapply sunscreen every 2-3 hours when you're outdoors.",
    "Don't pick at spots or pimples: picking leaves marks that last longer.",
  ],
  texture: [
    "Exfoliate gently 2-3 times a week, not every day.",
    "Keep skin hydrated: dry skin looks rougher.",
    "Results take 4-8 weeks. Stick with one routine before switching.",
  ],
  acne: [
    "Hands off: picking spreads bacteria and causes marks.",
    "Change your pillowcase twice a week and clean your phone screen.",
    "Look for 'non-comedogenic' on moisturisers and sunscreens.",
  ],
  dryness: [
    "Apply moisturiser on slightly damp skin to lock in water.",
    "Avoid foaming cleansers with SLS; use a cream cleanser.",
    "A humidifier helps in air-conditioned rooms.",
  ],
  dark_circles: [
    "Sleep 7-8 hours and treat allergies: rubbing itchy eyes darkens the skin.",
    "A cold compress for 5 minutes in the morning reduces puffiness.",
    "Use sunscreen right up to the eye area.",
  ],
  aging: [
    "Daily sunscreen prevents most visible ageing.",
    "A retinoid at night is the best-studied ingredient for fine lines (not during pregnancy).",
    "Sleep and not smoking make a visible difference.",
  ],
};

// When to see a dermatologist. Always shown in short form; highlighted when scores are high.
export function dermatologistNotes(overall) {
  const notes = [{
    level: "info",
    text: "See a dermatologist soon if any spot or mole changes size, shape or colour, has uneven edges, bleeds, itches or doesn't heal.",
  }];
  if (overall.blemishes >= 60) notes.unshift({ level: "suggest",
    text: "If your breakouts are painful, deep, or leave marks or scars, a dermatologist can prescribe treatments that work much better than shop products." });
  if (overall.redness >= 60) notes.unshift({ level: "suggest",
    text: "Redness that stays for weeks, burns, or comes with flushing or bumps can be a condition like rosacea. A dermatologist can confirm it and treat it." });
  return notes;
}

const fmtList = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

// A friendly written summary built from the numbers (used when no AI key is set, and as a fallback)
export function ruleSummary(result, name = "") {
  const { skin_score: score, concerns, skin_type_guess: type, zones } = result;
  const hi = name ? `${name.split(" ")[0]}, your` : "Your";
  const opener = score >= 85 ? `${hi} skin looks calm and clear today` :
    score >= 70 ? `${hi} skin looks healthy overall, with a couple of things to work on` :
    score >= 55 ? `${hi} scan shows a few areas that could use some care` :
    `${hi} scan shows several areas that need some care`;
  if (!concerns.length) return `${opener}. No measure came out above the "clear" range. Keep up a simple routine with daily sunscreen.`;
  const top = concerns.slice(0, 2).map((c) => `${METRIC_INFO[c.metric].label.toLowerCase()} (${c.level}, mostly on your ${ZONE_LABEL[c.worst_zone]})`);
  const typeLine = type === "normal" ? "" : ` The pattern of shine suggests ${type === "combination" ? "combination" : type} skin.`;
  const best = Object.entries(result.overall).filter(([k]) => k !== "dark_circles").sort((a, b) => a[1] - b[1])[0][0];
  const bestZone = Object.entries(zones).sort((a, b) => sum(a[1].scores) - sum(b[1].scores))[0][0];
  return `${opener}. The main things we noticed are ${fmtList(top)}.${typeLine} The good news: ${METRIC_INFO[best].good}, and your ${ZONE_LABEL[bestZone]} looks the clearest.`;
}
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- routine
// Scan concerns (mild or worse) + what the user told us -> a simple AM / PM routine
export function buildRoutine(profile = {}, scan = null) {
  const scanConcerns = (scan?.concerns || []).filter((c) => c.score >= 30).map((c) => METRIC_INFO[c.metric].concern);
  const focus = [...new Set([...(profile.concerns || []), ...scanConcerns, ...(profile.acne_prone ? ["acne"] : [])])];
  const skin = profile.skin_type || scan?.skin_type_guess || "normal";
  const sensitive = !!profile.sensitive;
  const pregnant = !!profile.pregnant;
  const has = (c) => focus.includes(c);
  const oilyish = skin === "oily" || skin === "combination";
  const fragranceFree = sensitive || has("redness");

  const cleanser = oilyish
    ? { title: "Gentle gel cleanser", type: "cleanser", search: "gel cleanser",
        why: "Removes oil and sweat without stripping your skin.",
        look_for: has("acne") ? ["Salicylic Acid", "Decyl Glucoside"] : ["Decyl Glucoside", "Glycerin"],
        avoid: ["Sodium Lauryl Sulfate", ...(fragranceFree ? ["Fragrance"] : [])] }
    : { title: "Cream or milky cleanser", type: "cleanser", search: "cream cleanser",
        why: "Cleans while keeping your skin's natural moisture.",
        look_for: ["Glycerin", "Ceramide NP"], avoid: ["Sodium Lauryl Sulfate", "Alcohol Denat.", ...(fragranceFree ? ["Fragrance"] : [])] };

  const moisturiser = skin === "oily"
    ? { title: "Oil-free gel moisturiser", type: "moisturiser", search: "gel moisturizer",
        why: "Hydrates without adding shine or clogging pores.",
        look_for: ["Glycerin", "Hyaluronic Acid", "Niacinamide"], avoid: ["Coconut Oil", "Isopropyl Myristate"] }
    : skin === "dry"
      ? { title: "Rich barrier cream", type: "moisturiser", search: "ceramide cream",
          why: "Repairs and seals in moisture on dry skin.",
          look_for: ["Ceramide NP", "Cholesterol", "Squalane", "Shea Butter"], avoid: ["Alcohol Denat.", "Fragrance"] }
      : { title: "Light lotion moisturiser", type: "moisturiser", search: "ceramide",
          why: "Keeps your barrier healthy without feeling heavy.",
          look_for: ["Ceramide NP", "Glycerin", "Niacinamide"], avoid: fragranceFree ? ["Fragrance"] : [] };

  const sunscreen = {
    title: sensitive ? "Mineral sunscreen SPF 50" : oilyish ? "Gel or fluid sunscreen SPF 50" : "Sunscreen SPF 50",
    type: "sunscreen", search: sensitive ? "mineral sunscreen spf 50" : "sunscreen spf 50",
    why: "Protects from UV, the biggest cause of dark spots and ageing. Use it every day, even indoors near windows.",
    how: "Two finger-lengths for face and neck. Reapply every 2-3 hours outdoors.",
    look_for: sensitive ? ["Zinc Oxide", "Titanium Dioxide"] : ["Bemotrizinol", "Zinc Oxide", "Avobenzone"],
    avoid: sensitive ? ["Fragrance", "Oxybenzone"] : [] };

  // one morning treatment, picked by the strongest need
  let amTreat = null;
  if (has("pigmentation")) amTreat = sensitive
    ? { title: "Alpha arbutin or niacinamide serum", look_for: ["Alpha Arbutin", "Niacinamide", "Tranexamic Acid"], search: "arbutin",
        why: "Gently fades dark spots without the sting of strong vitamin C." }
    : { title: "Vitamin C serum", look_for: ["Ascorbic Acid", "Ascorbyl Glucoside", "Ferulic Acid"], search: "vitamin c serum",
        why: "Brightens dark spots and boosts your sunscreen's protection." };
  else if (has("redness")) amTreat = { title: "Calming niacinamide or centella serum", look_for: ["Niacinamide", "Centella Asiatica", "Panthenol"], search: "cica",
    why: "Calms redness and strengthens the skin barrier." };
  else if (has("acne") || has("oiliness") || has("texture")) amTreat = { title: "Niacinamide serum (5-10%)", look_for: ["Niacinamide", "Zinc PCA"], search: "niacinamide serum",
    why: "Helps balance oil, calm breakouts and refine the look of pores." };
  else if (skin === "dry" || has("dryness")) amTreat = { title: "Hydrating serum", look_for: ["Hyaluronic Acid", "Glycerin", "Panthenol"], search: "hyaluronic acid serum",
    why: "Adds a layer of water-holding hydration under your moisturiser." };

  // one evening treatment
  let pmTreat = null;
  const canRetinoid = !pregnant && !sensitive;
  if (has("acne") || has("oiliness")) pmTreat = { title: "Salicylic acid (BHA) 2%", look_for: ["Salicylic Acid"], search: "salicylic acid",
    why: "Clears inside the pores to prevent breakouts and blackheads.", how: "Start 2-3 nights a week. Skip it on nights your skin stings." };
  else if (has("texture") || has("aging")) pmTreat = canRetinoid
    ? { title: "Retinoid (retinol or adapalene)", look_for: ["Retinol", "Retinal", "Adapalene"], search: "retinol serum",
        why: "Speeds up skin renewal for smoother texture and fewer fine lines.", how: "Pea-sized amount, 2 nights a week at first, then build up. Expect mild dryness for the first weeks." }
    : { title: "Gentle renewal serum", look_for: ["Bakuchiol", "Gluconolactone", "Niacinamide"], search: "bakuchiol",
        why: pregnant ? "A pregnancy-friendly alternative to retinoids for smoother skin." : "Smooths texture with less irritation than retinoids." };
  else if (has("pigmentation") || has("redness")) pmTreat = { title: "Azelaic acid", look_for: ["Azelaic Acid"], search: "azelaic acid",
    why: "Fades marks and calms redness; gentle enough for most skin." };
  else if (skin === "dry" || has("dryness")) pmTreat = { title: "Barrier repair serum", look_for: ["Ceramide NP", "Panthenol", "Squalane"], search: "ceramide serum",
    why: "Rebuilds the barrier overnight." };

  // broad search used when the specific term finds too few products
  const FALLBACK = { cleanser: "cleanser", moisturiser: "moisturizer", sunscreen: "sunscreen", serum: "serum", treatment: "serum", weekly: "exfoliant", "eye care": "eye cream" };
  const step = (o, extra = {}) => ({ avoid: [], how: "", ...o, ...extra, fallback: FALLBACK[o.type] || "serum" });
  const eyeStep = has("dark_circles") && step({ type: "eye care", title: "Eye cream with caffeine or niacinamide", search: "eye cream",
    why: "Reduces puffiness and evens out under-eye darkness over time.", look_for: ["Caffeine", "Niacinamide", "Peptide"],
    avoid: ["Fragrance"], how: "A rice-grain amount, tapped along the eye bone." });
  const am = [step(cleanser, { how: "Massage for 30 seconds, rinse with lukewarm water." }),
    amTreat && step({ type: "serum", ...amTreat }, { how: amTreat.how || "2-3 drops on dry skin." }),
    eyeStep,
    step(moisturiser, { how: "A pea-to-almond-sized amount." }), step(sunscreen)].filter(Boolean);
  const pm = [step(cleanser, { title: `${cleanser.title} (twice if you wore sunscreen or makeup)`, how: "First wash removes sunscreen; second cleans the skin." }),
    pmTreat && step({ type: "treatment", ...pmTreat }, { how: pmTreat.how || "A thin layer, then wait a minute." }),
    step(moisturiser, { how: "Seal everything in." })].filter(Boolean);

  const weekly = [];
  if ((has("texture") || has("pigmentation")) && !sensitive && !(pmTreat?.look_for || []).includes("Retinol"))
    weekly.push({ type: "weekly", fallback: "exfoliant", title: "Gentle AHA exfoliant, once a week", look_for: ["Lactic Acid", "Mandelic Acid"], search: "exfoliant",
      why: "Lifts dull surface cells for smoother, brighter skin. Not on the same night as other actives." });
  if (oilyish) weekly.push({ type: "weekly", fallback: "mask", title: "Clay mask, once a week", look_for: ["Kaolin", "Bentonite"], search: "clay mask",
    why: "Soaks up excess oil from the T-zone." });

  const rules = [
    "Add one new product at a time and wait 1-2 weeks before the next.",
    "Patch test new products on your jaw or inner arm for 2 days.",
    "Only one strong active per night (acid OR retinoid), never both.",
    "Give a routine 6-8 weeks before judging it. Rescan every 2 weeks to track progress.",
  ];
  if (pregnant) rules.unshift("You said you're pregnant: we left out retinoids. Check any new product with your doctor.");
  if (sensitive) rules.unshift("Sensitive skin: we kept actives gentle and chose fragrance-free steps.");

  return { skin_type: skin, sensitive, focus, am, pm, weekly, rules,
    tips: focus.flatMap((c) => (TIPS[c] || []).slice(0, 2)).slice(0, 6) };
}
