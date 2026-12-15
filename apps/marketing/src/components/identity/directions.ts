/**
 * The three identity directions of basalt-ui (docs/landing/identity.md): one record each, drawn by IdentityPage.astro on
 * /lab/identity-a, -b and -c. A record is what rock-id-apply moves onto the site once the owner picks one: the mark, the
 * faces, the texture, the motion and the brand-surface accent. Apps keep zinc and #0077bd; the accent is for the mark,
 * the hero ground and the share card only, never a part, and every accent is a mix of the palette's own tokens.
 */

export type DirectionId = "a" | "b" | "c";

/** A face of the pairing; `package` is set only for a face basalt-ui does not ship. */
export type Face = {
  family: string;
  /** The CSS stack the page sets; the shipped faces are their `--basalt-font-*` stacks. */
  stack: string;
  weight: number;
  /** Hubot Sans' width axis, from 75 to 125. */
  stretch?: string;
  package?: string;
  licence: string;
};

export type Direction = {
  id: DirectionId;
  name: string;
  thesis: string;
  /** On a 32 grid, every fill `currentColor`, so the mark follows the ink it sits on; it still reads at 16 px. */
  mark: string;
  markName: string;
  type: { head: Face; body: Face; numerals: Face; note: string };
  texture: {
    name: string;
    note: string;
    /** A joint pattern as an SVG data URI, used as a mask over the joint ink, so it follows the scheme. */
    mask?: { uri: string; size: string };
    /** A texture drawn in the page as inline SVG (classes in identity.css). */
    svg?: string;
  };
  motion: {
    name: string;
    note: string;
    /** Each duration is a multiple of a basalt duration token, so reduced motion (0 ms) stills it too. */
    durations: readonly { name: string; value: string; ms: number }[];
    /** One of the basalt easings, so the motion stays on the site's scale. */
    easing: { name: string; value: string };
    keyframes: readonly string[];
  };
  /**
   * The one brand-surface accent: the mark, the hero ground and the share card, never a part. A CSS value over the
   * palette's own tokens, so it switches with the scheme and the site writes no authored colour.
   */
  accent: { name: string; value: string; note: string };
  /** The hero heading's size: the site's display classes, a step per container width. */
  headSize: string;
};

const SQRT3 = Math.sqrt(3);
const fmt = (n: number): string => String(Math.round(n * 100) / 100);

/** Pointy-top hexagons, the tops of basalt columns: one tile of width √3·r and height 3·r tiles without a seam. */
function hexTile(r: number, stroke: number): { uri: string; size: string } {
  const w = SQRT3 * r;
  const h = 3 * r;
  const d =
    `M${fmt(w / 2)} 0L${fmt(w)} ${fmt(r / 2)}L${fmt(w)} ${fmt(1.5 * r)}L${fmt(w / 2)} ${fmt(2 * r)}` +
    `L0 ${fmt(1.5 * r)}L0 ${fmt(r / 2)}ZM${fmt(w / 2)} ${fmt(2 * r)}L${fmt(w / 2)} ${fmt(h)}`;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${fmt(w)}' height='${fmt(h)}' viewBox='0 0 ${fmt(w)} ${fmt(h)}'>` +
    `<path d='${d}' fill='none' stroke='black' stroke-width='${stroke}'/></svg>`;
  return {
    uri: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    size: `${fmt(w)}px ${fmt(h)}px`,
  };
}

/**
 * Direction C's texture: a row of basalt columns seen from the side, which is a bar chart. Heights are a fixed
 * profile (no data is claimed), each column capped by a prism facet, in the app palette's chart series.
 */
function columnChart(): string {
  const count = 18;
  const width = 640;
  const height = 240;
  const step = width / count;
  const gap = 8;
  const bars: string[] = [];
  const points: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // A ridge that climbs to the right with the irregular steps of a real column field.
    const profile = 0.28 + 0.5 * t + 0.14 * Math.sin(i * 1.7) * Math.cos(i * 0.45);
    const top = height - Math.max(0.12, Math.min(0.88, profile)) * height;
    const x0 = i * step + gap / 2;
    const x1 = (i + 1) * step - gap / 2;
    const mid = (x0 + x1) / 2;
    const series = 1 + (i % 3);
    bars.push(
      `<path class="id-c-bar" data-series="${series}" style="--i:${i}" ` +
        `d="M${fmt(x0)} ${height}V${fmt(top + 6)}L${fmt(mid)} ${fmt(top)}L${fmt(x1)} ${fmt(top + 6)}V${height}Z"/>`,
    );
    points.push(`${fmt(mid)},${fmt(top - 20)}`);
  }
  return (
    `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
    bars.join("") +
    `<polyline class="id-c-trend" pathLength="1" points="${points.join(" ")}"/></svg>`
  );
}

const svgMark = (body: string): string =>
  `<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;

const SHIPPED = {
  hubot: { family: "Hubot Sans", stack: "var(--basalt-font-head)", licence: "OFL-1.1" },
  nunito: { family: "Nunito Sans", stack: "var(--basalt-font-sans)", licence: "OFL-1.1" },
  jetbrains: { family: "JetBrains Mono", stack: "var(--basalt-font-mono)", licence: "OFL-1.1" },
} as const;

export const DIRECTIONS: Record<DirectionId, Direction> = {
  a: {
    id: "a",
    name: "Rock-solid",
    thesis:
      "Weight and calm. The basalt column is the structure: a prism for the mark, the joint grid of column tops as the ground, wide heavy type that sits still. No fire, no glow.",
    markName: "Column",
    // A hexagonal column seen from above and in front: the top face full ink, the three side faces stepped down.
    mark: svgMark(
      '<path d="M4 7 10 2h12l6 5-6 5H10z"/>' +
        '<path d="M4 7l6 5v18l-6-5z" opacity=".5"/>' +
        '<path d="M10 12h12v18H10z" opacity=".78"/>' +
        '<path d="M22 12l6-5v18l-6 5z" opacity=".36"/>',
    ),
    type: {
      head: { ...SHIPPED.hubot, weight: 800, stretch: "125%" },
      body: { ...SHIPPED.nunito, weight: 400 },
      numerals: { ...SHIPPED.hubot, weight: 600, stretch: "125%" },
      note: "Hubot Sans at its widest and heaviest for headings and figures, Nunito Sans for text: no face beyond the three basalt-ui ships.",
    },
    texture: {
      name: "Column tops",
      note: "The hexagonal joints of a column field seen from above, a hairline grid in the ink, fading out toward the text.",
      mask: hexTile(28, 1),
    },
    motion: {
      name: "Settle",
      note: "Things arrive once and come to rest: the words rise a short way and stop, the columns of the mark set one after another. Nothing loops.",
      durations: [
        { name: "settle", value: "calc(var(--basalt-dur-slow) * 1.75)", ms: 700 },
        { name: "stagger", value: "calc(var(--basalt-dur-fast) * 0.5)", ms: 75 },
      ],
      easing: { name: "enter", value: "var(--basalt-ease-enter)" },
      keyframes: ["id-a-settle", "id-a-ground"],
    },
    accent: {
      name: "Basalt slate",
      value: "color-mix(in oklab, var(--basalt-ink) 72%, var(--basalt-chart-1))",
      note: "A cold blue-grey of wet basalt: the ink with a quarter of chart blue, dark on light and pale on dark. On the mark and a faint wash of the hero ground.",
    },
    headSize: "text-hero @wide:text-masthead",
  },
  b: {
    id: "b",
    name: "Fire",
    thesis:
      "Basalt is cooled lava. The ground is basalt-black in both schemes and one ember accent lives in the joints, as if the rock were still warm underneath. The glow stays on the brand surface; the product beside it is the plain app.",
    markName: "Ember core",
    // A column top with a hot core: a hexagonal ring and the ember at its centre.
    mark: svgMark(
      '<path fill-rule="evenodd" d="M9 3h14l7 13-7 13H9L2 16zm3.5 6h7l3.5 7-3.5 7h-7L9 16z"/>' +
        '<path d="M14 13h4l2 3-2 3h-4l-2-3z"/>',
    ),
    type: {
      head: {
        family: "Bricolage Grotesque",
        stack: "'Bricolage Grotesque', var(--basalt-font-head)",
        weight: 700,
        package: "@fontsource/bricolage-grotesque@5.3.1 (latin, 700)",
        licence: "OFL-1.1",
      },
      body: { ...SHIPPED.nunito, weight: 400 },
      numerals: { ...SHIPPED.jetbrains, weight: 500 },
      note: "Bricolage Grotesque, a grotesque with ink traps and heat in its curves, for headings; Nunito Sans for text; JetBrains Mono for figures. One added face, latin 700 only.",
    },
    texture: {
      name: "Warm joints",
      note: "The same column-top joints, smaller, drawn in ember and lit only where a glow rises from below the hero.",
      mask: hexTile(18, 1.5),
    },
    motion: {
      name: "Ignite",
      note: "The joints catch from below, then breathe slowly while the page is open; the words lift once. The breathing is the one loop, slower than one cycle in four seconds.",
      durations: [
        { name: "ignite", value: "calc(var(--basalt-dur-slow) * 3)", ms: 1200 },
        { name: "lift", value: "calc(var(--basalt-dur-base) * 2)", ms: 500 },
        { name: "breathe", value: "calc(var(--basalt-dur-slow) * 15)", ms: 6000 },
      ],
      easing: { name: "standard", value: "var(--basalt-ease)" },
      keyframes: ["id-b-ignite", "id-b-breathe", "id-b-lift"],
    },
    accent: {
      name: "Ember",
      value: "color-mix(in oklch, var(--basalt-bad) 55%, var(--basalt-warn))",
      note: "The palette red and amber mixed to the orange of cooling lava, against basalt-black (the ink in light, the inset in dark). On the mark, the glow of the hero ground and the share card. A hotter ember than the palette reaches needs a brand token (docs/landing/identity.md).",
    },
    headSize: "text-hero @wide:text-masthead",
  },
  c: {
    id: "c",
    name: "Data",
    thesis:
      "A field of basalt columns seen from the side is a bar chart. The mark is three columns rising, the texture is the column field as bars and a trend, drawn in the app palette's own chart series, set in the mono face the charts read their figures in.",
    markName: "Rising columns",
    // Three prism-capped columns climbing to the right on a baseline: a column field and a bar chart at once.
    mark: svgMark(
      '<path d="M3 28V19l3.5-2 3.5 2v9z"/>' +
        '<path d="M12.5 28V12l3.5-2 3.5 2v16z"/>' +
        '<path d="M22 28V5l3.5-2L29 5v23z"/>' +
        '<path d="M2 29.5h28V31H2z"/>',
    ),
    type: {
      head: { ...SHIPPED.jetbrains, weight: 600 },
      body: { ...SHIPPED.nunito, weight: 400 },
      numerals: { ...SHIPPED.jetbrains, weight: 500 },
      note: "JetBrains Mono for headings and figures, the face the chart axes and readouts already use; Nunito Sans for text. No face beyond the three basalt-ui ships.",
    },
    texture: {
      name: "Column field",
      note: "Eighteen prism-capped columns as bars in chart series 1 to 3 on a baseline, a trend line in series 4 over them, and the gridlines of a chart behind the first screen.",
      svg: columnChart(),
    },
    motion: {
      name: "Draw",
      note: "The page draws itself like a chart: the columns grow from the baseline left to right, then the trend line traces across. Nothing loops.",
      durations: [
        { name: "grow", value: "calc(var(--basalt-dur-slow) * 1.5)", ms: 600 },
        { name: "stagger", value: "calc(var(--basalt-dur-fast) / 6)", ms: 25 },
        { name: "trace", value: "calc(var(--basalt-dur-slow) * 3)", ms: 1200 },
      ],
      easing: { name: "enter", value: "var(--basalt-ease-enter)" },
      keyframes: ["id-c-grow", "id-c-trace"],
    },
    accent: {
      name: "Chart series 1",
      value: "var(--basalt-chart-1)",
      note: "No new colour: the accent is chart series 1 of the app palette, so the brand and every chart share one hue.",
    },
    headSize: "text-hero",
  },
};

/** Every visible word of the three pages besides the records. */
export const WORDS = {
  hero: { title: "The UI framework for agents", subline: "Free and open source" },
  brand: "Basalt UI",
  nav: ["Docs", "Components", "Charts"],
  page: (d: Direction) => ({
    title: `Identity ${d.id.toUpperCase()}: ${d.name}`,
    description: `Basalt UI identity direction ${d.id.toUpperCase()}, ${d.name.toLowerCase()}: mark, type, texture, motion and accent.`,
  }),
  sections: {
    mark: "The mark",
    sizes: ["16 px", "32 px", "64 px"],
    shell: "In an app",
    shellNote: "The app keeps its own tokens; only the header carries the mark.",
    chart: "In a chart",
    numerals: "0123456789",
    record: "The direction",
  },
  record: {
    thesis: "Thesis",
    type: "Type",
    texture: "Texture",
    motion: "Motion",
    accent: "Accent",
  },
} as const;
