// Remedy plan for each kind of finding. Mainstream, conservative skincare guidance:
// what it is, the best-studied ingredients, how to use them, how long results take,
// safe home care, popular DIY "remedies" to skip, and when to see a doctor.
// General information, not medical advice.

export const REMEDIES = {
  freckles: {
    title: "Freckles",
    what: "Small clusters of extra pigment, mostly decided by your genes. Sun makes them darker and brings out new ones. They are harmless and many people love them.",
    best: [
      { name: "Sunscreen SPF 50, broad spectrum", why: "The most important step: stops freckles darkening and new ones forming." },
      { name: "Vitamin C serum (10-15%)", why: "Gently evens tone and boosts sun protection, in the morning." },
      { name: "Niacinamide (4-5%) or alpha arbutin (2%)", why: "Slowly softens how dark they look, if you want that." },
    ],
    how: ["Sunscreen every morning, two finger-lengths for face and neck; reapply every 2-3 hours outdoors.", "A hat and sunglasses on sunny days help more than any cream."],
    timeline: "Sun protection keeps them lighter within one summer. Fading products only lighten them a little, over 8-12 weeks.",
    home: ["Shade and a wide-brimmed hat between 11 am and 3 pm."],
    skip: ["Lemon juice, raw potato or 'bleaching' DIY masks: they irritate and can make pigment worse in the sun."],
    doctor: "See a dermatologist if one spot looks different from the rest, grows, changes colour, has uneven edges, itches or bleeds.",
  },
  breakouts: {
    title: "Breakouts (pimples)",
    what: "Pores clogged with oil and dead skin; bacteria then cause red, swollen bumps.",
    best: [
      { name: "Salicylic acid 2% (BHA)", why: "Clears inside pores to stop new pimples and blackheads." },
      { name: "Benzoyl peroxide 2.5%", why: "Kills acne bacteria; use as a wash or a thin layer on spots." },
      { name: "Adapalene 0.1% gel (a retinoid)", why: "The best-studied for preventing breakouts. Sold over the counter in some countries; in India ask a doctor or pharmacist. Not in pregnancy." },
      { name: "Azelaic acid (10-15%) or niacinamide", why: "Gentler options that calm redness and fade the marks pimples leave." },
    ],
    how: ["Start with ONE active, 3 nights a week, and build up slowly.", "Use a non-comedogenic moisturiser and sunscreen every day: actives dry the skin.", "Benzoyl peroxide bleaches towels and pillowcases; use white ones."],
    timeline: "Expect 6-12 weeks for a clear difference. Retinoids can cause a short 'purge' (more pimples) in the first 2-4 weeks.",
    home: ["Hands off: don't squeeze or pick.", "Change your pillowcase twice a week and wipe your phone screen.", "A cold compress for 1-2 minutes calms a painful spot."],
    skip: ["Toothpaste, baking soda, lemon, garlic or neat tea tree oil on spots: they burn the skin and can leave dark marks.", "Harsh scrubs and coconut oil on the face (clogs pores)."],
    doctor: "See a dermatologist for painful, deep or cyst-like pimples, any scarring, no improvement after 12 weeks, or sudden adult acne with irregular periods or extra hair growth (can be hormonal).",
  },
  dark_marks: {
    title: "Dark marks",
    what: "Patches darker than the skin around them, often left behind by pimples or caused by sun. They fade on their own, slowly.",
    best: [
      { name: "Sunscreen SPF 50, every day", why: "Without it, marks keep darkening and nothing else works well." },
      { name: "Azelaic acid (10-15%)", why: "Fades marks and calms skin; gentle enough for most." },
      { name: "Niacinamide, vitamin C or tranexamic acid", why: "Even out tone; pick one for the morning." },
      { name: "A retinoid at night", why: "Speeds up skin renewal so marks fade faster (not in pregnancy)." },
    ],
    how: ["One brightening serum in the morning under sunscreen, one treatment at night.", "Be patient and consistent: stopping and starting resets progress."],
    timeline: "Usually 8-12 weeks to see marks lighten; deeper marks can take 6 months.",
    home: ["Don't pick at pimples: that's the main cause of new marks."],
    skip: ["Lemon, turmeric pastes left on for long, or 'whitening' creams of unknown origin: some contain steroids or mercury."],
    doctor: "See a dermatologist for marks that don't fade after 6 months, large patches on both cheeks (could be melasma), or any spot that changes shape, size or colour.",
  },
  redness: {
    title: "Redness",
    what: "Pink or flushed areas, often from a weakened skin barrier, irritation or sensitivity.",
    best: [
      { name: "Barrier moisturiser with ceramides and panthenol", why: "Repairs the skin's protective layer so it reacts less." },
      { name: "Azelaic acid (10-15%)", why: "Calms redness and bumps." },
      { name: "Niacinamide or centella (cica)", why: "Soothing and strengthening." },
      { name: "Mineral sunscreen (zinc oxide)", why: "Protects without stinging sensitive skin." },
    ],
    how: ["Keep the routine short: gentle cleanser, one calming serum, moisturiser, sunscreen.", "Patch test anything new on your jaw for 2 days."],
    timeline: "A calmer barrier usually shows in 2-4 weeks.",
    home: ["Lukewarm water, pat dry, no rubbing.", "Pure aloe vera gel can feel soothing (patch test first).", "Notice your triggers: heat, spicy food, alcohol, strong sun."],
    skip: ["Fragrance, alcohol toners, hot water, face scrubs and DIY masks with spices or citrus."],
    doctor: "See a dermatologist if redness lasts for weeks, burns or stings, comes with flushing or small bumps (could be rosacea), or a rash spreads.",
  },
  shine: {
    title: "Shine (oiliness)",
    what: "Your skin makes more oil, usually on the forehead and nose (the T-zone). It's common and not unhealthy.",
    best: [
      { name: "Niacinamide (5-10%)", why: "Helps balance oil over a few weeks." },
      { name: "Salicylic acid 2% (BHA)", why: "Keeps oily pores clear." },
      { name: "Oil-free gel moisturiser", why: "Skipping moisturiser makes skin produce more oil." },
      { name: "Clay mask once a week", why: "Soaks up excess oil from the T-zone." },
    ],
    how: ["Wash twice a day, not more.", "Mattifying sunscreen or primer for the day."],
    timeline: "4-8 weeks for a noticeable change in shine.",
    home: ["Blotting papers during the day.", "Change your pillowcase often."],
    skip: ["Alcohol toners and over-washing: they make skin oilier in the long run."],
    doctor: "Rarely needed. See one if oiliness comes with many breakouts or flaky, itchy patches near the nose and brows.",
  },
  texture: {
    title: "Texture and pores",
    what: "Visible bumps, rough patches or enlarged-looking pores, often from dead skin build-up or dehydration.",
    best: [
      { name: "Lactic or mandelic acid (AHA)", why: "Gently smooths the surface; 1-3 times a week." },
      { name: "Salicylic acid 2% (BHA)", why: "Clears pores so they look smaller." },
      { name: "Retinoid at night", why: "The best-studied for smoother skin over time (not in pregnancy)." },
      { name: "Hydrating moisturiser", why: "Plump, hydrated skin looks smoother straight away." },
    ],
    how: ["Use an exfoliating acid OR a retinoid on a given night, never both.", "Always follow with moisturiser, and sunscreen in the morning."],
    timeline: "4-12 weeks for smoother-looking skin.",
    home: ["Drink enough water and moisturise on slightly damp skin."],
    skip: ["Daily scrubs, sugar or walnut scrubs: tiny tears make texture worse."],
    doctor: "For deep acne scars or pits, a dermatologist can offer peels, microneedling or laser.",
  },
  dark_circles: {
    title: "Dark circles",
    what: "Darker skin under the eyes, from genes, thin skin showing veins, pigment, tiredness or allergies.",
    best: [
      { name: "Caffeine eye serum", why: "Temporarily reduces puffiness and darkness." },
      { name: "Vitamin C or niacinamide eye cream", why: "Helps with brownish, pigment-type circles." },
      { name: "Gentle retinol eye cream", why: "Thickens thin skin over time (not in pregnancy)." },
      { name: "Sunscreen around the eyes", why: "Stops pigment-type circles getting darker." },
    ],
    how: ["Tap a tiny amount around the eye bone with your ring finger, morning and night."],
    timeline: "Weeks to months; genetic circles change only a little. Concealer gives instant results.",
    home: ["7-8 hours of sleep, and a cold compress or chilled spoons for 5 minutes.", "Treat allergies (rubbing itchy eyes darkens the skin)."],
    skip: ["Potato, cucumber or lemon slices won't fade pigment (cucumber only cools). Never use lemon near the eyes."],
    doctor: "See a doctor if darkness or swelling is sudden, only on one side, or comes with other symptoms.",
  },
};

export const remediesFor = (findings = []) =>
  findings.filter((f) => REMEDIES[f.type]).map((f) => ({ ...REMEDIES[f.type], finding: f }));
