import { afterEach, expect, test } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import type { ReactElement } from "react";

import { MOTION } from "../src/components/hand/words";
import { MotionPause } from "../src/islands/hand/MotionPause";
import { useBeat } from "../src/islands/hand/HeroApp";

const LABELS = { pause: MOTION.pause, play: MOTION.play };

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-motion");
});

/** A tick of the event loop: lets a MutationObserver callback run. */
const settle = (): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, 0)));

function hero(children: ReactElement): HTMLElement {
  const { container } = render(createElement("section", { className: "hand-hero" }, children));
  const section = container.querySelector("section");
  if (section === null) throw new Error("no hero section rendered");
  return section;
}

test("the control names the motion it stops and toggles the hero's motion", () => {
  const section = hero(createElement(MotionPause, LABELS));
  const pause = document.querySelector("button");
  expect(pause?.textContent).toBe("Pause motion");
  expect(pause?.getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(pause as HTMLElement);
  expect(section.getAttribute("data-motion")).toBe("reduced");
  expect(document.querySelector("button")?.textContent).toBe("Play motion");
  expect(document.querySelector("button")?.getAttribute("aria-pressed")).toBe("true");

  fireEvent.click(document.querySelector("button") as HTMLElement);
  expect(section.hasAttribute("data-motion")).toBe(false);
  expect(document.querySelector("button")?.textContent).toBe("Pause motion");
});

test("the control renders nothing while the reader already asks for less motion", () => {
  const real = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  try {
    const { container } = render(createElement(MotionPause, LABELS));
    expect(container.querySelector("button")).toBeNull();
  } finally {
    window.matchMedia = real;
  }
});

/** The probe's span, read by useBeat in its effects; a callback ref keeps render free of ref reads. */
const probe: { current: HTMLElement | null } = { current: null };

function Probe(): ReactElement {
  const beat = useBeat(probe);
  return createElement(
    "span",
    { ref: (el: HTMLSpanElement | null) => (probe.current = el) },
    String(beat),
  );
}

test("the beat counts no step while the hero's motion is stopped", async () => {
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
    window.setInterval = realSetInterval;
    window.clearInterval = realClearInterval;
    globalThis.IntersectionObserver = realObserver;
  }
});
