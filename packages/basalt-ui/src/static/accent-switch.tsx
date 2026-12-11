import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { AccentName } from '../tokens/accents'

/** One choice of an `AccentSwitch`: an accent the site ships, or `null` for the app's own. */
export type AccentOption = {
  /** The accent this choice puts on `<html>`; `null` removes it, which restores the default. */
  accent: AccentName | null
  /** The choice's visible name, in the site's words. */
  label: string
}

export type AccentSwitchProps = {
  /** The group's accessible name ("Accent"). */
  label: string
  /** The choices in order; the one whose `accent` is `null` stands for the default. */
  options: readonly AccentOption[]
  /** `false` applies a choice to this page only, as `setScheme`'s `{ persist: false }` does. Default `true`. */
  persist?: boolean
  className?: string
}

/**
 * The reader's accent as toggle buttons in one group, for a page that ships more than one accent
 * (`tokens:css --accents violet,teal`). Static markup; `siteScript()` makes it work (it sets
 * `data-accent` on `<html>` and stores the choice in `basalt:appearance`, as `setAppearance` does,
 * and keeps `aria-pressed` in step). The head's `themeScript()` puts a stored accent back before paint.
 * Without the script the page keeps the accent it has.
 *
 * @useWhen a content page lets the reader pick among the accents the site ships
 * @neverWhen the app already runs `BasaltProvider` (use `AppearanceSwitcher`), or the choice is density or frame
 * @instead AppearanceSwitcher
 *
 * @example
 * <AccentSwitch
 *   label="Accent"
 *   options={[
 *     { accent: null, label: 'Default' },
 *     { accent: 'violet', label: 'Violet' },
 *   ]}
 * />
 */
export function AccentSwitch({
  label,
  options,
  persist = true,
  className,
}: AccentSwitchProps): ReactElement {
  return (
    <fieldset
      data-slot="accent-switch"
      data-persist={persist ? undefined : 'false'}
      className={cn('inline-flex items-center gap-0.5 rounded-ctrl bg-inset p-0.5', className)}
    >
      <legend className="sr-only">{label}</legend>
      {options.map(({ accent, label: name }) => (
        <button
          key={accent ?? 'default'}
          type="button"
          data-basalt-accent={accent ?? 'default'}
          aria-pressed={accent === null}
          className="focus-ring inline-flex h-7 items-center justify-center rounded-chip px-2.5 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-raised"
        >
          {name}
        </button>
      ))}
    </fieldset>
  )
}
