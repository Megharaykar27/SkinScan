// Unit tests for the routine builder and written summary (run: npm test in server/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRoutine, dermatologistNotes, ruleSummary } from "../lib/advice.js";

const scan = (overall, extra = {}) => ({
  skin_score: 70, overall, skin_type_guess: "normal",
  concerns: Object.entries(overall).filter(([, v]) => v >= 25).map(([metric, score]) => ({ metric, score, level: score >= 50 ? "moderate" : "mild", worst_zone: "left_cheek" })),
  zones: { forehead: { scores: overall }, left_cheek: { scores: overall } },
  ...extra,
});

test("every routine ends the morning with sunscreen", () => {
  for (const p of [{}, { skin_type: "oily" }, { skin_type: "dry", sensitive: true }]) {
    assert.equal(buildRoutine(p).am.at(-1).type, "sunscreen");
  }
});

test("sensitive skin gets mineral sunscreen and fragrance on the avoid lists", () => {
  const r = buildRoutine({ skin_type: "combination", sensitive: true });
  assert.match(r.am.at(-1).title, /Mineral/);
  assert.ok(r.am[0].avoid.includes("Fragrance"));
});

test("pregnancy never gets a retinoid", () => {
  const r = buildRoutine({ pregnant: true, concerns: ["aging", "texture"] });
  const all = JSON.stringify([r.am, r.pm, r.weekly]);
  assert.ok(!/Retinol|Adapalene|Retinal/.test(all));
  assert.match(r.rules[0], /pregnant/);
});

test("acne focus gives salicylic acid at night", () => {
  const r = buildRoutine({ skin_type: "oily" }, scan({ blemishes: 55, oiliness: 40, redness: 5, spots: 5, texture: 5 }));
  assert.ok(r.focus.includes("acne"));
  assert.ok(r.pm.some((s) => s.look_for.includes("Salicylic Acid")));
});

test("dark spots get a brightening serum in the morning", () => {
  const r = buildRoutine({}, scan({ spots: 60, redness: 5, oiliness: 5, texture: 5, blemishes: 5 }));
  assert.ok(r.am.some((s) => /Vitamin C/.test(s.title)));
});

test("each step has a product search with a fallback category", () => {
  for (const s of [...buildRoutine({ skin_type: "oily", concerns: ["texture"] }).am, ...buildRoutine({}).pm]) {
    assert.ok(s.search && s.fallback, s.title);
  }
});

test("dermatologist note is always present, and highlighted for strong redness", () => {
  assert.equal(dermatologistNotes({ redness: 10, blemishes: 10 }).length, 1);
  assert.equal(dermatologistNotes({ redness: 70, blemishes: 10 })[0].level, "suggest");
});

test("summary names the main concern and the user's first name", () => {
  const text = ruleSummary(scan({ oiliness: 64, redness: 5, spots: 5, texture: 5, blemishes: 5 }), "Megha Raykar");
  assert.match(text, /^Megha,/);
  assert.match(text, /oiliness \(moderate/);
});

import { REMEDIES, remediesFor } from "../lib/remedies.js";

test("every finding type the analyzer can report has a complete remedy card", () => {
  for (const type of ["freckles", "breakouts", "dark_marks", "redness", "shine", "texture", "dark_circles"]) {
    const r = REMEDIES[type];
    assert.ok(r, type);
    for (const key of ["title", "what", "best", "how", "timeline", "home", "skip", "doctor"]) assert.ok(r[key]?.length, `${type}.${key}`);
  }
});

test("remedies follow the findings in order and skip unknown types", () => {
  const out = remediesFor([{ type: "breakouts", level: "moderate" }, { type: "mystery" }, { type: "freckles", level: "mild" }]);
  assert.deepEqual(out.map((r) => r.title), ["Breakouts (pimples)", "Freckles"]);
  assert.equal(out[0].finding.level, "moderate");
});

test("dark circles add an eye-care step to the morning", () => {
  const r = buildRoutine({ concerns: ["dark_circles"] });
  assert.ok(r.am.some((s) => s.type === "eye care"));
  assert.ok(!buildRoutine({}).am.some((s) => s.type === "eye care"));
});
