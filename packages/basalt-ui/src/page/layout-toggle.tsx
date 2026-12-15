import type { ReactElement } from 'react'
import { Button } from '../ui/button'
import { Tooltip } from '../ui/tooltip'
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '../ui/menu'
import type { PageLayout } from './contract'

/**
 * The view row's layout toggle from `@regular`: one icon per layout, named by its label.
 * `LayoutMenu` is the same choice below that tier.
 */
export function LayoutToggle<L extends string>({
  layout,
  'data-slot': slot,
}: {
  layout: PageLayout<L>
  /** Named by the bar, so its part docs list the slot. */
  'data-slot': string
}): ReactElement {
  const [value, set] = layout.state.useValue()
  // Pressed icon buttons on a tinted track, the look of `Segmented` without its toggle group in
  // the page barrel. One stays pressed: picking the pressed one again keeps it.
  return (
    <fieldset
      aria-label={layout.label}
      data-slot={slot}
      className="m-0 hidden shrink-0 items-center gap-0.5 rounded-ctrl border-0 bg-accent p-0.5 @regular:inline-flex"
    >
      {layout.options.map(({ value: option, label, icon: Icon }) => (
        <Tooltip key={option} label={label}>
          <Button
            variant="ghost"
            shape="icon"
            aria-label={label}
            aria-pressed={option === value}
            className="size-[calc(var(--basalt-ctl-h)-0.25rem)] rounded-chip text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-segment aria-pressed:text-foreground aria-pressed:shadow-raised forced-colors:border forced-colors:border-current forced-colors:aria-pressed:border-2"
            onClick={() => {
              set(option)
            }}
          >
            <Icon className="size-icon" aria-hidden="true" />
          </Button>
        </Tooltip>
      ))}
    </fieldset>
  )
}

/** Below `@regular`: one button, the current layout's icon, with the choice in its menu. */
export function LayoutMenu<L extends string>({ layout }: { layout: PageLayout<L> }): ReactElement {
  const [value, set] = layout.state.useValue()
  const Current = (layout.options.find((option) => option.value === value) ?? layout.options[0])
    ?.icon
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            shape="icon"
            aria-label={layout.label}
            className="shrink-0 @regular:hidden"
          />
        }
      >
        {Current !== undefined && <Current className="size-icon" aria-hidden="true" />}
      </MenuTrigger>
      <MenuContent>
        <MenuRadioGroup
          value={value}
          onValueChange={(next) => {
            set(next as L)
          }}
        >
          {layout.options.map(({ value: option, label }) => (
            <MenuRadioItem key={option} value={option}>
              {label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
