/** The words of /lab/palette (design session round 2, 2026-12-15): candidates for the owner to pick from. */
export const PALETTE = {
  title: "Palettes | Basalt UI lab",
  description:
    "Candidate chart series palettes and input borders for basalt-ui, side by side on the same charts and form.",
  heading: "Pick a series palette",
  lead: "Four palettes on the same four charts: today's, Blueprint's, Tremor's and a tuned one. Each swatch shows its light and dark value on its canvas, with its contrast; a series mark needs 3:1. Switch the theme in the header to see the charts in dark. Nothing here changes the shipped tokens.",
  contrast: { light: "Light", dark: "Dark" },
  inputs: {
    heading: "Pick an input border",
    lead: "The same form with three borders. Today's is ink at 52 % in light; the softer two sit closer to the hairline and let the focus ring carry the active field.",
  },
} as const;
