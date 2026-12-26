import type { ReactElement, ReactNode } from "react";

/** A part name to the page that documents it. */
export type PartLinks = Readonly<Record<string, string>>;

const FRAME = "m-0 flex min-w-0 flex-col overflow-hidden";
const CARD = "rounded-card border border-border bg-card";

/** The caption's words: each part name a link to its page, the rest as written. */
function caption(name: string, links: PartLinks): ReactNode[] {
  return name.split(/( · | on one height)/).map((word) => {
    const href = links[word];
    return href === undefined ? (
      word
    ) : (
      <a
        key={word}
        href={href}
        className="focus-ring rounded-chip text-foreground underline underline-offset-4 hover:text-brand"
      >
        {word}
      </a>
    );
  });
}

/** One live part of a wall, at its real size, named under it. */
export function Tile({
  name,
  links = {},
  wide,
  bare,
  children,
}: {
  name: string;
  links?: PartLinks | undefined;
  /** Two columns wherever the wall has at least two. */
  wide?: boolean | undefined;
  /** For a part that is a card itself: no frame around it. */
  bare?: boolean | undefined;
  children: ReactNode;
}): ReactElement {
  const span = wide === true ? " @regular:col-span-2" : "";
  return (
    <figure data-tile={name} className={`${FRAME}${bare === true ? "" : ` ${CARD}`}${span}`}>
      <div
        className={`flex min-w-0 flex-1 flex-col justify-start gap-3${bare === true ? "" : " p-4 @regular:p-5"}`}
      >
        {children}
      </div>
      <figcaption
        className={`font-mono text-xs text-muted-foreground${bare === true ? " px-1 py-2" : " border-t border-border px-4 py-2"}`}
      >
        {caption(name, links)}
      </figcaption>
    </figure>
  );
}
