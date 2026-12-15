/** The words of /lab/palette (design session rounds 2 and 3, 2026-12-15): candidates for the owner to pick from. */
export const PALETTE = {
  title: "Palettes | Basalt UI lab",
  description:
    "Candidate chart series palettes for basalt-ui, side by side on the same charts, with the neutral single-series default.",
  heading: "Pick a series palette",
  lead: "Six professional palettes on the same four charts, with today's last. Each keeps its source hues: in light a hue only deepens until it clears 3:1 on the canvas, and in dark every hue loses 30 % of its chroma and sits in one lightness band, so dark is calmer than light. Switch the theme in the header to compare.",
  from: "Source",
  contrast: { light: "Light", dark: "Dark" },
  neutral: {
    heading: "One series stays neutral",
    lead: "A chart with one series draws it in the neutral data ink and keeps the accent for the answer: the bar or point the headline names. Colour starts at the second series.",
  },
  inputs: {
    heading: "Input border",
    lead: "Today's border beside the owner's pick, ink at 20 %. The token change ships from the factory; this card only previews it.",
  },
} as const;
