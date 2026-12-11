import {
  appearanceSnapshot,
  isAccentName,
  serverAppearance,
  setAppearance,
  subscribeAppearance,
} from "basalt-ui/core/appearance";
import type { AccentName } from "basalt-ui/core/appearance";
import { SwatchPicker } from "basalt-ui/ui/swatch-picker";
import type { SwatchToken } from "basalt-ui/ui/swatch-picker";
import { useSyncExternalStore } from "react";
import type { ReactElement } from "react";

type Props = {
  /** The group's accessible name. */
  label: string;
  /** The seeds offered, each with the name a reader sees and hears. */
  seeds: readonly { name: AccentName; label: string }[];
};

const PREFIX = "accent-";

/**
 * The hero's seed switch: one swatch per seed. Picking one sets the page's accent through setAppearance, so every
 * part of the page that reads the brand or chart tokens follows; the server renders it with nothing picked.
 */
export function SeedSwitch({ label, seeds }: Props): ReactElement {
  const { accent } = useSyncExternalStore(
    subscribeAppearance,
    appearanceSnapshot,
    serverAppearance,
  );
  const picked = seeds.some((seed) => seed.name === accent)
    ? (`${PREFIX}${accent}` as SwatchToken)
    : undefined;
  return (
    <SwatchPicker
      aria-label={label}
      value={picked}
      options={seeds.map((seed) => ({
        value: `${PREFIX}${seed.name}` as SwatchToken,
        label: seed.label,
      }))}
      onValueChange={(token) => {
        const name = token.slice(PREFIX.length);
        if (isAccentName(name)) setAppearance({ accent: name });
      }}
    />
  );
}
