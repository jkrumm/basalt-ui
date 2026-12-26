import { lazy, Suspense } from "react";
import type { ReactElement } from "react";
import { isApp, isChart, isRecipe } from "../../lib/previews";

const FRAME = "min-w-0 rounded-card border border-border bg-card p-4";

/** What stands where a preview is loading: a box of a chart's height. */
export function PreviewFallback(): ReactElement {
  return <div className={`h-64 ${FRAME}`} />;
}

type Body = { name: string };

const Charts = lazy(async () => ({ default: (await import("./charts")).ChartPreview }));

const Data = lazy(async () => {
  const { PREVIEWS } = await import("./data");
  return {
    default: ({ name }: Body): ReactElement => (
      <Framed {...PREVIEWS[name as keyof typeof PREVIEWS]} />
    ),
  };
});

const App = lazy(async () => {
  const { PREVIEWS } = await import("./app");
  return {
    default: ({ name }: Body): ReactElement => (
      <Framed {...PREVIEWS[name as keyof typeof PREVIEWS]} />
    ),
  };
});

/** A wall's preview by itself: framed, unless the part is a card of its own. */
function Framed({ bare, body: Part }: { bare?: boolean; body: () => ReactElement }): ReactElement {
  return bare === true ? (
    <Part />
  ) : (
    <div className={`flex flex-col gap-3 ${FRAME}`}>
      <Part />
    </div>
  );
}

/** One part or chart recipe, working: the island of a part page. It loads only the module that draws `name`. */
export function PartPreview({ name }: { name: string }): ReactElement {
  const Module = isChart(name) || isRecipe(name) ? Charts : isApp(name) ? App : Data;
  return (
    <Suspense fallback={<PreviewFallback />}>
      <Module name={name} />
    </Suspense>
  );
}
