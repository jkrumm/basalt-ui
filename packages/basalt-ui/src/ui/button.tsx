import { Button as SdkButton } from '@ui-sdk/react/button'
import type { ButtonProps as SdkButtonProps } from '@ui-sdk/react/button'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { MouseEvent, MouseEventHandler, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import {
  GROUPED_SMALL_BUTTON,
  buttonScopeClass,
  useControlScope,
  holdPressWhileDisabled,
} from '../core/control-scope'

/**
 * The `Button` cva table: the one source the generator reads for the type union, the `no-restyle`
 * contract and the props docs. Heights come from the density tokens (`h-ctl`) on every pointer: a
 * button is never taller on a phone. A coarse pointer gets a 44 px `::after` hit area around it. An
 * `sm` icon button also takes 10 px of inline margin under a coarse pointer, so its 44 px wide
 * `::after` sits inside the button's own margin box and adds no scrollable overflow to the scroller
 * it ends (a row of links, a code frame); an `md` icon button keeps its gap and lets the overlay
 * reach into it. Outside a fused group, space neighbouring buttons with `gap-2 pointer-coarse:gap-5`
 * on their flex or grid parent, including when rows wrap: the larger gap keeps both hit areas apart
 * without changing the drawn buttons. Give a text button narrower than 44 px `pointer-coarse:min-w-11`.
 * Keep the expanded areas clear of other controls and clipping edges too. `key` and `pad` are the
 * phone-remote sizes: both are at least 56 px, so they meet the coarse floor without an `::after`.
 *
 * @example
 * buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' }) // class string for a non-`Button` element
 */
export const buttonVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-ctrl text-sm font-medium whitespace-nowrap select-none focus-ring transition-colors data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 forced-colors:border forced-colors:border-current',
        secondary:
          'bg-secondary text-foreground shadow-raised hover:bg-accent active:bg-accent active:brightness-95 forced-colors:border forced-colors:border-current',
        ghost: 'text-foreground hover:bg-accent active:bg-accent active:brightness-95',
        danger: 'bg-bad-tint text-bad hover:brightness-90 active:brightness-80',
        // Plain words at rest, a 1 px inset frame on hover and keyboard focus: a row's Undo, where a
        // drawn button on every row is too loud. A shadow, so nothing moves; forced colors drop
        // shadows, so hover draws an outline there.
        quiet:
          'text-foreground inset-ring-input hover:inset-ring focus-visible:inset-ring active:bg-accent forced-colors:not-focus-visible:hover:outline-1 forced-colors:not-focus-visible:hover:-outline-offset-1 forced-colors:not-focus-visible:hover:outline-current',
        // A text action inside running copy ("Show all"): no face and no box, the words are the control.
        link: 'text-brand underline-offset-4 hover:underline',
      },
      size: {
        md: 'after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11',
        sm: 'text-xs after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11',
        // A remote key or a scene tile: the icon stacked over the word, 56 px tall, filling its grid slot.
        key: 'flex-col gap-1',
        // A D-pad key: 64 px square, 80 px as the round OK.
        pad: '',
      },
      // `round`: a power key, the D-pad's OK.
      shape: { default: '', icon: '', round: 'rounded-full' },
    },
    compoundVariants: [
      {
        variant: ['primary', 'secondary', 'ghost', 'danger', 'quiet'],
        size: 'md',
        shape: 'default',
        class: 'h-ctl px-3',
      },
      {
        variant: ['primary', 'secondary', 'ghost', 'danger', 'quiet'],
        size: 'sm',
        shape: 'default',
        class: 'h-6 px-2',
      },
      // A link is as tall as its line; its hit area keeps the 24 px floor (44 px under a coarse pointer).
      { variant: 'link', size: ['md', 'sm'], shape: 'default', class: 'after:min-h-6' },
      {
        size: 'md',
        shape: 'icon',
        class: 'size-ctl pointer-coarse:after:-inset-x-2',
      },
      {
        size: 'sm',
        shape: 'icon',
        class: 'size-6 pointer-coarse:mx-2.5 pointer-coarse:after:-inset-x-2.5',
      },
      { size: 'md', shape: 'round', class: 'size-ctl pointer-coarse:after:-inset-x-2' },
      {
        size: 'sm',
        shape: 'round',
        class: 'size-6 pointer-coarse:mx-2.5 pointer-coarse:after:-inset-x-2.5',
      },
      { size: 'key', shape: 'default', class: 'h-14 w-full px-2' },
      { size: 'key', shape: 'icon', class: 'size-14' },
      { size: 'key', shape: 'round', class: 'size-14' },
      { size: 'pad', shape: 'default', class: 'h-16 w-full px-2' },
      { size: 'pad', shape: 'icon', class: 'size-16' },
      { size: 'pad', shape: 'round', class: 'size-20 flex-col gap-0.5' },
    ],
    defaultVariants: { variant: 'secondary', size: 'md', shape: 'default' },
  },
)

/**
 * The `Pressable` cva table. No color axis: `Pressable` has no look of its own, it owns focus,
 * the hit area and a layout rhythm (`row`, `chip`) or the whole box of a positioned parent (`fill`).
 *
 * @example
 * pressableVariants({ size: 'chip' })
 */
export const pressableVariants = cva(
  'relative focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11',
  {
    variants: {
      size: {
        none: '',
        row: 'flex min-h-row items-center gap-2 px-2',
        chip: 'inline-flex h-6 items-center gap-1 rounded-chip px-2',
        // The whole box its parent places: the caller sizes and positions a wrapper, the button fills it
        // and keeps a radius of its own, so the focus ring follows a rounded face.
        fill: 'block size-full rounded-ctrl',
      },
    },
    defaultVariants: { size: 'none' },
  },
)

/** Each part's `data-name` to the `data-slot` UI SDK gives it. Read by the generator for `SLOTS`. */
export const buttonParts = { button: 'button', pressable: 'button' } as const

/**
 * A button inside a group: its axes fall back to the group's, a small one lifts to the 44 px floor
 * of its neighbours under a coarse pointer (alone it keeps 24 px drawn and a 44 px `::after`). A
 * small icon drops the coarse inline margin that would open a gap in a fused row, and every small
 * grouped button, icon or text, is at least 28 px wide, 44 px under a coarse pointer.
 */
function useScopedAxes(
  variant: ButtonAxes['variant'],
  size: ButtonAxes['size'],
): { variant: ButtonAxes['variant']; size: ButtonAxes['size']; scoped: string | undefined } {
  const scope = useControlScope()
  const resolved = size ?? scope?.size
  return {
    variant: variant ?? scope?.variant,
    size: resolved,
    scoped:
      scope === null
        ? undefined
        : cn(buttonScopeClass(scope), resolved === 'sm' && GROUPED_SMALL_BUTTON),
  }
}

/** The `loading` spinner: a 16 px arc that turns, still for reduced motion, centred over the label. */
function Spinner(): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      data-button-spinner=""
      className="absolute inset-0 m-auto size-icon animate-spin motion-reduce:animate-none"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * A part's props with every optional one also taking `undefined`. UI SDK types refuse an explicit
 * `undefined` under `exactOptionalPropertyTypes`; basalt's parts take it (`disabled={action.disabled}`)
 * and UI SDK reads it as unset.
 */
export type Undefinable<T> = {
  [K in keyof T]: Record<never, never> extends Pick<T, K> ? T[K] | undefined : T[K]
}

/**
 * A native button's props with `render` and `focusableWhenDisabled`. UI SDK's `pendingAnnouncement`
 * and `debug` are not part of the surface: a handler's Promise never makes a button pending, `loading` does.
 */
type BaseProps = Undefinable<
  Omit<SdkButtonProps, 'children' | 'className' | 'onClick' | 'pendingAnnouncement' | 'debug'>
> & {
  children?: ReactNode | undefined
  onClick?: MouseEventHandler<HTMLButtonElement> | undefined
  /** Layout only (`w-full`, `flex-1`, `mt-2`). Height and display belong to `size` and `shape`. */
  className?: string
}
type ButtonAxes = VariantProps<typeof buttonVariants>

export type ButtonProps = BaseProps &
  Omit<ButtonAxes, 'shape'> & {
    /**
     * Disables interaction, sets `aria-busy` and draws a spinner over the label; the label keeps its
     * place (transparent, still the accessible name), so the button never changes width.
     */
    loading?: boolean
  } & (
    | { shape?: 'default' }
    // An icon-only button has no text to name it, so the name is required by type.
    | { shape: 'icon'; 'aria-label': string }
    | { shape: 'round' }
  )

/**
 * The handler as UI SDK takes it, its return value dropped so a Promise starts no pending state. UI
 * SDK catches a throw and logs it only in dev, so it is reported here as any click handler's is.
 */
function pressHandler(
  onClick: MouseEventHandler<HTMLButtonElement> | undefined,
): Pick<SdkButtonProps, 'onClick'> {
  if (onClick === undefined) return {}
  return {
    onClick: (event) => {
      try {
        onClick(event as MouseEvent<HTMLButtonElement>)
      } catch (error) {
        reportError(error)
      }
    },
  }
}

/**
 * A button on UI SDK. Works with no provider; polymorphism only through `render`, and a link rendered
 * through it (an `<a href>` or a router link) stays a link. `variant="link"`
 * is a text action that reads as a link (unclamp, "Show all"): brand ink, underlined on hover, no box.
 * `variant="quiet"` is plain text at rest with a frame on hover and keyboard focus, for an action
 * repeated on every row (Undo). On a touch screen it has no hover, so it stays text until pressed.
 *
 * @useWhen an action the user takes: save, delete, open
 * @neverWhen the target is another page (use a link, or `render` a link through Button), or the control is a choice (use Switch, Segmented or Select)
 * @instead Switch, Segmented, Select
 * @example
 * <Button variant="primary" onClick={save}>Save</Button>
 * <Button variant="link" size="sm" aria-expanded={all} onClick={toggle}>Show all</Button>
 * <Button variant="quiet" size="sm" onClick={undo}>Undo</Button>
 * <Button shape="icon" aria-label="Close" render={<a href="/home" />} />
 * <div className="flex flex-wrap gap-2 pointer-coarse:gap-5">
 *   <Button shape="icon" aria-label="Previous" />
 *   <Button shape="icon" aria-label="Next" />
 * </div>
 */
export function Button({
  variant,
  size,
  shape,
  loading,
  disabled,
  focusableWhenDisabled,
  className,
  children,
  onClick,
  ...props
}: ButtonProps): ReactElement {
  const axes = useScopedAxes(variant, size)
  return (
    <SdkButton
      {...(holdPressWhileDisabled(props) as SdkButtonProps)}
      {...pressHandler(onClick)}
      disabled={disabled === true || loading === true}
      focusableWhenDisabled={focusableWhenDisabled === true || loading === true}
      aria-busy={loading || undefined}
      data-loading={loading ? '' : undefined}
      data-name="button"
      className={cn(
        buttonVariants({ variant: axes.variant, size: axes.size, shape }),
        axes.scoped,
        className,
      )}
    >
      {loading === true ? (
        <>
          <Spinner />
          <span className="inline-flex items-center gap-1.5 opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </SdkButton>
  )
}

export type PressableProps = Omit<BaseProps, 'className'> &
  VariantProps<typeof pressableVariants> & {
    /** Layout only (`w-full`, `flex-1`, `mt-2`), and a radius (`rounded-ctrl`, `rounded-chip`). Height and display belong to `size`. */
    className?: string
  }

/**
 * A whole row, chip or disclosure that is one button. Styled by the caller; it owns focus, the
 * pointer-tier hit floor and `size` layout, and nothing else. `size="fill"` makes it the whole box of a
 * positioned parent (a card face that is one button): the parent places and sizes the box, the button
 * keeps its own radius, so the focus ring follows it.
 *
 * @example
 * <Pressable size="chip" aria-pressed={active} className="text-xs aria-pressed:bg-selected" onClick={toggle}>
 *   {label}
 * </Pressable>
 */
export function Pressable({ size, className, onClick, ...props }: PressableProps): ReactElement {
  return (
    <SdkButton
      {...(holdPressWhileDisabled(props) as SdkButtonProps)}
      {...pressHandler(onClick)}
      data-name="pressable"
      className={cn(pressableVariants({ size }), className)}
    />
  )
}
