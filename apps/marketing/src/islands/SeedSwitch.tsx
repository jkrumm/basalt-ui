import {
  appearanceSnapshot,
  isAccentName,
  serverAppearance,
  setAppearance,
  subscribeAppearance,
} from "basalt-ui/core/appearance";
import type { AccentName } from "basalt-ui/core/appearance";
import { Segmented } from "basalt-ui/ui/segmented";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactElement } from "react";

type Props = {
  /** The group's accessible name. */
  label: string;
  /** The seeds offered, each with the name a reader sees. */
  seeds: readonly { name: AccentName; label: string }[];
};

/**
 * The seed switch of /lab/c: one segment per seed. Picking one sets the page's accent through setAppearance, so
 * every part of the page that reads the brand or chart tokens follows. setAppearance also stores the pick
 * origin-wide, where the docs' theme script and the demo would restore it, so leaving the page clears a pick made here.
 */
export function SeedSwitch({ label, seeds }: Props): ReactElement {
  const { accent } = useSyncExternalStore(
    subscribeAppearance,
    appearanceSnapshot,
    serverAppearance,
  );
  const pickedHere = useRef(false);
  useEffect(() => {
    const clear = (): void => {
      if (pickedHere.current) setAppearance({ accent: null });
    };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  const picked = seeds.some((seed) => seed.name === accent) ? accent : "";
  return (
    <Segmented<string>
      aria-label={label}
      value={picked}
      options={seeds.map((seed) => ({ value: seed.name, label: seed.label }))}
      onValueChange={(name: string) => {
        if (!isAccentName(name)) return;
        pickedHere.current = true;
        setAppearance({ accent: name });
      }}
    />
  );
}
