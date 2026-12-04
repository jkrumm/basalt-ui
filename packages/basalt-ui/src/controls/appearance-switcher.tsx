import { useSyncExternalStore } from 'react'
import type { ReactElement, ReactNode } from 'react'
import {
  DENSITIES,
  FRAMES,
  appearanceSnapshot,
  resetAppearance,
  serverAppearance,
  setAppearance,
  subscribeAppearance,
} from '../core/appearance'
import type {
  AccentName,
  AppearanceDensity,
  AppearanceFrame,
  AppearanceState,
} from '../core/appearance'
import { cn } from '../core/cn'
import { controls as controlsMessages } from '../core/messages/controls'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { setScheme } from '../core/scheme'
import type { Scheme } from '../core/scheme'
import { Button } from '../ui/button'
import { Segmented } from '../ui/segmented'
import { SwatchPicker } from '../ui/swatch-picker'
import type { SwatchToken } from '../ui/swatch-picker'
import { FormField } from './form-field'
import type { ControlSource } from './form-field'

/**
 * What `<html>` wears now: the scheme (`auto` when none is chosen) and the density, frame and accent
 * the reader chose (absent: the app's default). It follows every writer: `setAppearance`,
 * `setScheme`, the boot script and another tab. The server renders nothing chosen.
 *
 * @useWhen a part reads the reader's appearance (a chart that thins its marks when comfortable, a summary line)
 * @neverWhen the value only styles: CSS reads the attribute itself (`[data-density='normal'] &`)
 * @instead AppearanceSwitcher
 *
 * @example
 * const { scheme, accent } = useAppearance()
 */
export function useAppearance(): AppearanceState {
  return useSyncExternalStore(subscribeAppearance, appearanceSnapshot, serverAppearance)
}

/** A row of the switcher; `frame` reaches only an `AppShell`. */
export type AppearanceRow = 'scheme' | 'accent' | 'density' | 'frame'

export type AppearanceSwitcherProps = {
  /**
   * The accents this app ships (`basalt-ui tokens:css --accents`), its base accent first: picking the
   * first clears `data-accent`. Fewer than two hide the accent row. Default: none.
   */
  accents?: readonly AccentName[]
  /** The rows to show, in this order: `scheme`, `accent`, `density`, `frame`. Default all four. */
  rows?: readonly AppearanceRow[]
  /** The `frame` the app's `AppShell` takes, shown while the reader chose none. Default `panel`. */
  defaultFrame?: AppearanceFrame
  /** Layout only (`w-full`, `max-w-md`). */
  className?: string
}

const ROWS: readonly AppearanceRow[] = ['scheme', 'accent', 'density', 'frame']

/** Each option's message keys, written out so every key is one literal reference. */
const SCHEME_COPY = {
  light: 'controls.appearance.light',
  dark: 'controls.appearance.dark',
  auto: 'controls.appearance.system',
} as const satisfies Record<Scheme, string>

const DENSITY_COPY = {
  dense: ['common.compact', 'controls.appearance.denseHelp'],
  normal: ['controls.appearance.normal', 'controls.appearance.normalHelp'],
  comfortable: ['common.comfortable', 'controls.appearance.comfortableHelp'],
} as const satisfies Record<AppearanceDensity, readonly [string, string]>

const FRAME_COPY = {
  panel: ['controls.appearance.panel', 'controls.appearance.panelHelp'],
  flush: ['controls.appearance.flush', 'controls.appearance.flushHelp'],
} as const satisfies Record<AppearanceFrame, readonly [string, string]>
const SCHEMES: readonly Scheme[] = ['light', 'dark', 'auto']

/** A row's value and setter as the source a `FormField` binds its control to. */
function source<T>(value: T, set: (next: T) => void): ControlSource<T> {
  return { useValue: () => [value, set] }
}

// As a direct child of a `FormSection` box the switcher draws no row of its own: each of its rows
// takes the section's inset and hairline, so they read as the section's rows.
const IN_SECTION =
  '[[data-slot=form-section-body]>&]:w-full [[data-slot=form-section-body]>&]:gap-0 [[data-slot=form-section-body]>&]:p-0 [[data-slot=form-section-body]>&]:*:border-b [[data-slot=form-section-body]>&]:*:border-border [[data-slot=form-section-body]>&]:*:px-5 [[data-slot=form-section-body]>&]:*:py-3.5 [[data-slot=form-section-body]>&]:*:last:border-b-0'

/**
 * The reader's appearance in one part: `scheme`, `accent`, `density` and `frame`, each applied to
 * `<html>` the moment it is picked and kept across reloads (`setScheme`, `setAppearance`), with a
 * reset that returns every row to the app's default. Each row is a `FormField`: scheme, density and
 * frame are segmented controls (density and frame with the picked option's help line), the accent
 * a swatch row. Placed
 * directly in a `FormSection` its rows are the section's rows (label at the start, control at the
 * end); elsewhere each label stands over its control, 18 rem wide where its parent sizes to its
 * content (a menu submenu), never wider than its parent.
 *
 * @useWhen a settings page or a header popover lets the reader pick theme, accent, density or layout
 * @neverWhen the app offers only light and dark (a three-way switch is enough), or on a content site (`ThemeSwitch`)
 * @instead ThemeSwitch
 *
 * @example
 * <FormSection title="Display"><AppearanceSwitcher accents={['blue', 'violet', 'teal']} /></FormSection>
 */
export function AppearanceSwitcher({
  accents = [],
  rows = ROWS,
  defaultFrame = 'panel',
  className,
}: AppearanceSwitcherProps): ReactElement {
  const t = useMessages(controlsMessages, common)
  const state = useAppearance()
  const base = accents[0]
  const density = state.density ?? 'dense'
  const frame = state.frame ?? defaultFrame
  const chosen =
    state.scheme !== 'auto' ||
    state.density !== undefined ||
    state.frame !== undefined ||
    state.accent !== undefined

  const row = (name: AppearanceRow): ReactNode => {
    switch (name) {
      case 'scheme':
        return (
          <FormField
            key={name}
            label={t('controls.appearance.scheme')}
            control={source<string>(state.scheme, (next) => setScheme(next as Scheme))}
          >
            {(bind) => (
              <Segmented
                {...bind}
                options={SCHEMES.map((scheme) => ({
                  value: scheme,
                  label: t(SCHEME_COPY[scheme]),
                }))}
              />
            )}
          </FormField>
        )
      case 'accent':
        if (base === undefined || accents.length < 2) return null
        return (
          <FormField
            key={name}
            label={t('controls.appearance.accent')}
            control={source<SwatchToken>(
              `accent-${state.accent ?? base}` as SwatchToken,
              (next) => {
                const accent = next.slice('accent-'.length) as AccentName
                setAppearance({ accent: accent === base ? null : accent })
              },
            )}
          >
            {(bind) => (
              <SwatchPicker
                {...bind}
                // The field stretches its control; the swatches stay packed at its start.
                className="grid-cols-[repeat(6,auto)] justify-start"
                options={accents.map((accent) => ({
                  value: `accent-${accent}` as SwatchToken,
                  label: t('controls.appearance.accentName', accent),
                }))}
              />
            )}
          </FormField>
        )
      case 'density':
        return (
          <FormField
            key={name}
            label={t('controls.appearance.density')}
            description={t(DENSITY_COPY[density][1])}
            control={source<string>(density, (next) =>
              setAppearance({ density: next === 'dense' ? null : (next as AppearanceDensity) }),
            )}
          >
            {(bind) => (
              <Segmented
                {...bind}
                options={DENSITIES.map((value) => ({ value, label: t(DENSITY_COPY[value][0]) }))}
              />
            )}
          </FormField>
        )
      case 'frame':
        return (
          <FormField
            key={name}
            label={t('common.layout')}
            description={t(FRAME_COPY[frame][1])}
            control={source<string>(frame, (next) =>
              setAppearance({ frame: next as AppearanceFrame }),
            )}
          >
            {(bind) => (
              <Segmented
                {...bind}
                options={FRAMES.map((value) => ({ value, label: t(FRAME_COPY[value][0]) }))}
              />
            )}
          </FormField>
        )
    }
  }

  return (
    <div
      data-slot="appearance-switcher"
      className={cn(
        '@container flex w-72 min-w-0 max-w-full flex-col gap-5',
        IN_SECTION,
        className,
      )}
    >
      {rows.map(row)}
      <div>
        <Button
          variant="secondary"
          disabled={!chosen}
          onClick={() => {
            setScheme('auto')
            resetAppearance()
          }}
        >
          {t('controls.appearance.reset')}
        </Button>
      </div>
    </div>
  )
}
