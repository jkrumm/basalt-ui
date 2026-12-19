import { Button } from "basalt-ui/ui/button";
import { useState, useSyncExternalStore } from "react";
import type { MouseEvent, ReactElement } from "react";

const STILL = "(prefers-reduced-motion: reduce)";

type Props = {
  /** The label while the motion plays: a press stops it. */
  pause: string;
  /** The label while the motion is stopped: a press starts it again. */
  play: string;
};

function subscribeStill(onChange: () => void): () => void {
  const query = window.matchMedia(STILL);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const stillNow = (): boolean => window.matchMedia(STILL).matches;
const stillOnServer = (): boolean => false;

/**
 * Stops the loops of the hero section it sits in (the mesh, the beam and the picture's beats) and starts them again.
 * One attribute does it: `data-motion="reduced"` on the section, which basalt's CSS reads for every animation under
 * it and HeroApp reads for its beat. The control is visible, never behind a menu. Nothing is kept across visits, and
 * under reduced motion CSS hides it, server HTML included, and it renders nothing once hydrated.
 */
export function MotionPause({ pause, play }: Props): ReactElement | null {
  const still = useSyncExternalStore(subscribeStill, stillNow, stillOnServer);
  const [paused, setPaused] = useState(false);
  if (still) return null;
  const toggle = (event: MouseEvent<HTMLButtonElement>): void => {
    const hero = event.currentTarget.closest("section");
    if (hero === null) return;
    const next = !paused;
    if (next) hero.setAttribute("data-motion", "reduced");
    else hero.removeAttribute("data-motion");
    setPaused(next);
  };
  return (
    <Button variant="ghost" size="md" className="min-h-11 motion-reduce:hidden" onClick={toggle}>
      {paused ? play : pause}
    </Button>
  );
}
