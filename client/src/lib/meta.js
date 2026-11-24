// Labels and colours shared across pages
export const METRICS = [
  { key: "redness", label: "Redness", short: "Pink or flushed areas", color: "#E05A76" },
  { key: "oiliness", label: "Oiliness", short: "Shine from extra oil", color: "#F3CC6B" },
  { key: "spots", label: "Dark spots", short: "Patches darker than the skin around them", color: "#A0745E" },
  { key: "texture", label: "Texture", short: "Visible bumps and pores", color: "#9D88E0" },
  { key: "blemishes", label: "Blemishes", short: "Small red bumps, like breakouts", color: "#EE8466" },
  { key: "dark_circles", label: "Dark circles", short: "Darker skin under the eyes", color: "#5C6BC0" },
];
export const ZONE_METRICS = METRICS.slice(0, 5); // dark circles are measured under the eyes, not per zone
export const METRIC = Object.fromEntries(METRICS.map((m) => [m.key, m]));
export const ZONE_LABEL = { forehead: "Forehead", nose: "Nose", left_cheek: "Left cheek", right_cheek: "Right cheek", chin: "Chin", under_eyes: "Under-eyes" };
export const LEVEL = {
  clear: { label: "Clear", cls: "bg-mint-100 text-mint-600" },
  mild: { label: "Mild", cls: "bg-butter-100 text-[#9A7414]" },
  moderate: { label: "Moderate", cls: "bg-peach-100 text-peach-600" },
  high: { label: "High", cls: "bg-rose-100 text-rose-500" },
};
export const levelOf = (s) => (s < 25 ? "clear" : s < 50 ? "mild" : s < 75 ? "moderate" : "high");
export const VERDICT = {
  good: { label: "Good for you", cls: "bg-mint-100 text-mint-600 border-mint-200", dot: "bg-mint-500" },
  neutral: { label: "Fine", cls: "bg-pearl-100 text-ink-soft border-pearl-300", dot: "bg-ink-faint" },
  caution: { label: "Watch", cls: "bg-butter-100 text-[#9A7414] border-butter-400/40", dot: "bg-butter-400" },
  avoid: { label: "Avoid", cls: "bg-rose-100 text-rose-500 border-rose-400/30", dot: "bg-rose-500" },
  unknown: { label: "Unknown", cls: "bg-white text-ink-faint border-dashed border-pearl-300", dot: "bg-pearl-300" },
};
export const CONCERNS = [
  { key: "acne", label: "Breakouts" }, { key: "oiliness", label: "Oiliness" }, { key: "redness", label: "Redness" },
  { key: "pigmentation", label: "Dark spots" }, { key: "texture", label: "Texture & pores" },
  { key: "dryness", label: "Dryness" }, { key: "aging", label: "Fine lines" }, { key: "dark_circles", label: "Dark circles" },
];
export const SKIN_TYPES = [
  { key: "oily", label: "Oily", hint: "Shiny all over by midday" },
  { key: "combination", label: "Combination", hint: "Oily T-zone, normal or dry cheeks" },
  { key: "normal", label: "Normal", hint: "Comfortable most of the day" },
  { key: "dry", label: "Dry", hint: "Feels tight or flaky" },
];
export const fmtDate = (s) => new Date(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z")).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
