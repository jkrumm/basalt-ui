import { afterEach, expect, test } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import type { ReactElement } from "react";

import { useBeat } from "../src/islands/hand/HeroApp";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-motion");
});

/** A tick of the event loop: lets a MutationObserver callback run. */
const settle = (): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, 0)));

/** The probe's span, read by useBeat in its effects; a callback ref keeps render free of ref reads. */
const probe: { current: HTMLElement | null } = { current: null };
const holdProbe = (el: HTMLSpanElement | null): void => {
  probe.current = el;
};

function Probe(): ReactElement {
  const beat = useBeat(probe);
  return createElement("span", { ref: holdProbe }, String(beat));
}

/** Stubs the timers and puts every observed element on screen; restore() undoes both. */
function onScreen(): {
  live: Map<number, () => void>;
  tick: (times: number) => void;
  restore: () => void;
} {
  const live = new Map<number, () => void>();
  let nextId = 1;
  const realSetInterval = window.setInterval;
  const realClearInterval = window.clearInterval;
  const realObserver = globalThis.IntersectionObserver;
  window.setInterval = ((fn: () => void) => {
    const id = nextId++;
    live.set(id, fn);
    return id;
  }) as unknown as typeof window.setInterval;
  window.clearInterval = ((id: number) => {
    live.delete(id);
  }) as typeof window.clearInterval;
  class OnScreen {
    private readonly onEntry: (entries: { isIntersecting: boolean }[]) => void;
    constructor(onEntry: (entries: { isIntersecting: boolean }[]) => void) {
      this.onEntry = onEntry;
    }
    observe(): void {
      this.onEntry([{ isIntersecting: true }]);
    }
    disconnect(): void {}
  }
  globalThis.IntersectionObserver = OnScreen as unknown as typeof IntersectionObserver;
  const tick = (times: number): void => {
    for (let i = 0; i < times; i++) {
      act(() => {
        for (const fn of live.values()) fn();
      });
    }
  };
  const restore = (): void => {
    window.setInterval = realSetInterval;
    window.clearInterval = realClearInterval;
    globalThis.IntersectionObserver = realObserver;
  };
  return { live, tick, restore };
}

test("the beat counts no step while the hero's motion is stopped", async () => {
  const { live, tick, restore } = onScreen();
  try {
    const { container } = render(createElement("section", null, createElement(Probe)));
    const section = container.querySelector("section") as HTMLElement;
    const readout = (): string | null => container.querySelector("span")?.textContent ?? null;
    expect(live.size).toBe(1);
    tick(1);
    expect(readout()).toBe("1");

    section.setAttribute("data-motion", "reduced");
    await settle();
    expect(readout()).toBe("0");
    expect(live.size).toBe(0);
    tick(3);
    expect(readout()).toBe("0");

    section.removeAttribute("data-motion");
    await settle();
    expect(live.size).toBe(1);
    tick(1);
    expect(readout()).toBe("1");
  } finally {
    restore();
  }
});

test("a hero that mounts under a stored pause stays on the first frame until release", async () => {
  const { live, tick, restore } = onScreen();
  try {
    const { container } = render(
      createElement("section", { "data-motion": "reduced" }, createElement(Probe)),
    );
    const section = container.querySelector("section") as HTMLElement;
    const readout = (): string | null => container.querySelector("span")?.textContent ?? null;
    await settle();
    expect(live.size).toBe(0);
    tick(3);
    expect(readout()).toBe("0");

    section.removeAttribute("data-motion");
    await settle();
    expect(live.size).toBe(1);
    tick(1);
    expect(readout()).toBe("1");
  } finally {
    restore();
  }
});
