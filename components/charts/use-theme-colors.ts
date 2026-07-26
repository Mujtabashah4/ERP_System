"use client";

import { useEffect, useState } from "react";

// Recharts renders `fill`/`stroke` as plain SVG presentation attributes, not
// CSS properties — `var(--token)` only resolves inside an actual style
// context, so passing it straight to `fill`/`stroke` silently renders
// nothing. Resolve the design tokens to their computed values once on
// mount instead. Fallbacks match :root's light-theme values so there's no
// flash of missing color before the effect runs; they self-correct for
// dark mode once resolved.
const THEME_TOKENS = [
  "--income",
  "--expense",
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--muted-foreground",
] as const;

const FALLBACK_COLORS: Record<(typeof THEME_TOKENS)[number], string> = {
  "--income": "oklch(42.4% 0.087 156.6)",
  "--expense": "oklch(57.0% 0.137 42.1)",
  "--chart-1": "oklch(48% 0.09 156.6)",
  "--chart-2": "oklch(68% 0.15 73.1)",
  "--chart-3": "oklch(57% 0.137 42.1)",
  "--chart-4": "oklch(55% 0.09 220)",
  "--chart-5": "oklch(40% 0.06 50)",
  "--muted-foreground": "oklch(50.6% 0.019 79.3)",
};

export type ThemeToken = (typeof THEME_TOKENS)[number];

export function useThemeColors() {
  const [colors, setColors] = useState(FALLBACK_COLORS);

  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const resolved = { ...FALLBACK_COLORS };
    for (const token of THEME_TOKENS) {
      const value = styles.getPropertyValue(token).trim();
      if (value) resolved[token] = value;
    }
    // Reading getComputedStyle is a genuine external-system read (the
    // rendered DOM/CSSOM), not state derived from props — the textbook
    // correct use of an effect, unlike deriving state from other state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors(resolved);
  }, []);

  return colors;
}
