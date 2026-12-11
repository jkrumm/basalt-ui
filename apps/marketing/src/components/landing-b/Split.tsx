import { SiteSplit } from "basalt-ui/static";
import type { ComponentProps, ReactElement, ReactNode } from "react";

type SplitProps = Omit<ComponentProps<typeof SiteSplit>, "media"> & { children: ReactNode };

/**
 * SiteSplit with its picture as children: `astro check` reads a named `media` slot as a missing required prop, so an
 * Astro page cannot pass it (docs/landing/friction/land-site-b.md, entry 6).
 */
export function Split({ children, ...props }: SplitProps): ReactElement {
  return <SiteSplit {...props} media={children} />;
}
