// Potluck — single fixed palette, no theme system.
// Built on Savor's Tangerine/default gradient: orange brand + teal cabinet.
// This is the ONE colour source. No local BRAND objects, no inline hexes.

export const colors = {
  // Orange / brand gradient
  gradientStart: "#FF5722",
  gradientEnd:   "#FF9800",
  primary:       "#FF6D00",
  orange:        "#FF9800",
  gold:          "#FFB300", // gold win-row markers

  // Teal family (cabinet, text, shadows). teal === rgb(20, 40, 41).
  teal:          "#142829",
  tealDark:      "#0d1c1d",
  tealLight:     "#1a3536",

  // Neutrals
  white:         "#FFFFFF",
  offWhite:      "#FFF8F4",
  cardBg:        "#FFFFFF",
  border:        "#f0ebe6",
  textDark:      "#1a1a1a",
  textMid:       "#555555",
  textLight:     "#999999",
  black:         "#000000",
  error:         "#c0392b",
};

// Teal tint helper for the rgba(20,40,41,x) washes used across the cabinet UI.
export const tealAlpha = (a) => `rgba(20,40,41,${a})`;

// Teal cabinet gradient + shadow, derived from the family above.
export const TEAL_GRADIENT = [colors.tealLight, colors.tealDark];
export const TEAL_SHADOW   = colors.teal;
export const PRIMARY_GRADIENT = [colors.gradientStart, colors.gradientEnd];
export const PRIMARY_SHADOW   = colors.gradientStart;

// Savor Originals. The same golds as the web jackpot (website potluck.css), so
// a find looks the same wherever it lands: the reel's rim, the badge, the
// header dots while an Original is on screen, and the Originals tab.
export const ORIGINAL_GOLD = {
  deep:  "#c77700", // banner text, dot 1
  amber: "#FFB300", // the rim, dot 2 (= colors.gold)
  pale:  "#ffd54f", // dot 3, shimmer
  ink:   "#3a2200", // text on a gold badge
};
export const ORIGINAL_GRADIENT = ["#ffcf40", "#ff9800"];
export const goldAlpha = (a) => `rgba(255,179,0,${a})`;

// The void. Shared by the 86 moment on the reel and The Void tab, so banishing
// and reviewing a banishment speak the same visual language.
export const VOID_GRADIENT = [colors.tealLight, colors.black];