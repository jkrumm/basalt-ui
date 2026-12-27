import { Button as SdkButton } from '@ui-sdk/react/button'
import type { VariantProps } from 'class-variance-authority'
import { useState } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import { writeClipboard } from '../core/clipboard'
import { cn } from '../core/cn'
import {
  GROUPED_SMALL_BUTTON,
  buttonScopeClass,
  useControlScope,
  holdPressWhileDisabled,
} from '../core/control-scope'
import { base as baseMessages } from '../core/messages/base'
import { useText } from '../core/messages/use-text'
import { common } from '../core/messages/common'
import { buttonVariants } from './button'
import type { ButtonProps } from './button'

/** Each part's `data-name` to the `data-slot` UI SDK gives it. Read by the generator for `SLOTS`. */
export const copyButtonParts = { 'copy-button': 'button' } as const

type ButtonAxes = VariantProps<typeof buttonVariants>

export type CopyButtonProps = Omit<
  ButtonProps,
  | 'className'
  | 'children'
  | 'onClick'
  | 'aria-label'
  | 'value'
  | 'variant'
  | 'size'
  | 'shape'
  | 'loading'
> &
  Omit<ButtonAxes, 'shape' | 'size'> & {
    /** Control height; the remote sizes `key` and `pad` are `Button`'s alone. */
    size?: 'md' | 'sm' | null | undefined
  } & {
    /** The text written to the clipboard. */
    value: string
    /** What is copied, for the accessible name: "Copy API key" (`common.copyNamed` orders it). Without it the name is "Copy". */
    label?: string
    /** Draws the word beside the glyph; without it the button is icon-only. */
    showLabel?: boolean
    /** Fires after the clipboard took the value. */
    onCopied?: (value: string) => void
    /** Layout only (`ml-auto`). Height and display belong to `size`. */
    className?: string
  }

function CopyGlyph({ done }: { done: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      {done ? (
        <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        <>
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" />
          <path
            d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5"
            stroke="currentColor"
          />
        </>
      )}
    </svg>
  )
}

/** `label` in the pack's template. Han meets Han without the space a template keeps before a Latin label. */
function named(template: string, label: string): string {
  const seamed = /^\p{sc=Han}/u.test(label)
    ? template.replace(/(\p{sc=Han}) (?=\{label\})/u, '$1')
    : template
  return seamed.replace('{label}', () => label)
}

/**
 * A button that copies `value` to the clipboard and says so: the glyph turns to a check and the
 * name (the word too, with `showLabel`) to "Copied" until the pointer or focus leaves. Ghost and
 * icon-only by default, so it fits an `Input` `end` slot or a code line; `showLabel` adds the
 * word. Works on plain http too.
 *
 * @useWhen a value the user copies elsewhere: an API key, an id, a URL, a command
 * @neverWhen the action does more than copy (use Button), or the text is long prose (let the user select it)
 * @instead Button
 * @example
 * <Input readOnly value={key} end={<CopyButton value={key} label="API key" size="sm" />} />
 * <CopyButton value={url} showLabel variant="secondary" />
 */
export function CopyButton({
  value,
  label,
  showLabel = false,
  onCopied,
  variant,
  size,
  className,
  onPointerLeave,
  onBlur,
  ...props
}: CopyButtonProps): ReactElement {
  const t = useText(baseMessages, common)
  const [done, setDone] = useState(false)
  const word = done ? t('common.copied') : t('common.copy')
  const name = label === undefined || done ? word : named(t('common.copyNamed'), label)
  const copy = async (): Promise<void> => {
    if (!(await writeClipboard(value))) return
    setDone(true)
    onCopied?.(value)
  }
  const scope = useControlScope()
  const resolved = size ?? scope?.size
  const shape = showLabel ? 'default' : 'icon'
  return (
    <SdkButton
      {...(holdPressWhileDisabled(props) as ComponentProps<typeof SdkButton>)}
      // The name holds the visible word (case aside) in every pack's order, for label-in-name.
      aria-label={name}
      data-name="copy-button"
      data-copied={done ? '' : undefined}
      className={cn(
        buttonVariants({ variant: variant ?? scope?.variant ?? 'ghost', size: resolved, shape }),
        buttonScopeClass(scope),
        scope !== null && resolved === 'sm' && GROUPED_SMALL_BUTTON,
        className,
      )}
      onClick={() => void copy()}
      onPointerLeave={(event) => {
        onPointerLeave?.(event)
        setDone(false)
      }}
      onBlur={(event) => {
        onBlur?.(event)
        setDone(false)
      }}
    >
      <CopyGlyph done={done} />
      {showLabel && <span>{word}</span>}
    </SdkButton>
  )
}
