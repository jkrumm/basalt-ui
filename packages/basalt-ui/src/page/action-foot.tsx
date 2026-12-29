/**
 * A panel's foot from the list of acts its row menu and the palette take: the first as the main
 * button, the others behind "...".
 */
import { useId } from 'react'
import type { ReactElement } from 'react'
import { actionEnabled, actionNote, actionReason } from '../core/action'
import type { Action } from '../core/action'
import { actionMenuItems } from '../core/action-menu-items'
import { ActionRunScope, useActionRun } from '../core/action-run'
import { ChatSign } from '../core/chat-sign'
import { LabelText } from '../core/label-text'
import { AppLink } from '../core/link'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { Menu, MenuContent, MenuTrigger } from '../ui/menu'

export type ActionFootProps<R> = {
  /** The record's acts, in their one order: the first is the foot's main button. */
  actions: readonly Action<R>[]
} & ([R] extends [void] ? { record?: undefined } : { record: R })

/**
 * The foot of a record's panel (`Peek footer`, `Dock footer`): one main button for the first act and
 * a "..." menu with the rest, past seven under More. A main act that cannot be done now stays, grey,
 * with its reason under it;
 * its `note` stands there otherwise, and `toChat` puts the sign on the button.
 *
 * @useWhen a panel offers the same acts as the record's row menu and the palette
 * @neverWhen the footer holds a form's buttons: pass them as `footer` as they are
 * @instead FormFooter
 *
 * @example
 * <Peek title={title} onClose={close} footer={<ActionFoot actions={acts} record={change} />} />
 */
export function ActionFoot<R = void>(props: ActionFootProps<R>): ReactElement | null {
  return (
    <ActionRunScope>
      <Foot<R> actions={props.actions} record={props.record as R} />
    </ActionRunScope>
  )
}

function Foot<R>({
  actions,
  record,
}: {
  actions: readonly Action<R>[]
  record: R
}): ReactElement | null {
  const [main, ...rest] = actions
  const t = useMessages(common)
  const run = useActionRun()
  const whyId = useId()
  if (main === undefined) return null
  const Icon = main.icon
  const reason = actionReason(main, record)
  const live = actionEnabled(main, record)
  const line = actionNote(main, record)
  const content = (
    <>
      {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
      <LabelText label={main.label} />
      {main.toChat === true && <ChatSign />}
    </>
  )
  const variant = main.destructive === true ? 'danger' : 'primary'
  return (
    <div data-slot="action-foot" className="flex w-full min-w-0 items-center gap-3">
      {main.href !== undefined && live ? (
        <Button
          variant={variant}
          render={<AppLink href={main.href} />}
          {...(line !== undefined && { 'aria-describedby': whyId })}
        >
          {content}
        </Button>
      ) : (
        <Button
          variant={variant}
          disabled={!live}
          focusableWhenDisabled={reason !== undefined}
          loading={main.loading?.(record) === true}
          {...(line !== undefined && { 'aria-describedby': whyId })}
          onClick={() => run(main, record)}
        >
          {content}
        </Button>
      )}
      <span
        id={whyId}
        data-slot={reason === undefined ? 'action-note' : 'action-reason'}
        className="min-w-0 flex-1 text-xs text-muted-foreground"
      >
        {line}
      </span>
      {rest.length > 0 && (
        <Menu>
          <MenuTrigger
            render={<Button variant="ghost" shape="icon" aria-label={t('common.moreActions')} />}
          >
            <svg viewBox="0 0 16 16" className="size-icon" fill="currentColor" aria-hidden="true">
              <circle cx="3" cy="8" r="1.25" />
              <circle cx="8" cy="8" r="1.25" />
              <circle cx="13" cy="8" r="1.25" />
            </svg>
          </MenuTrigger>
          <MenuContent align="end">{actionMenuItems(rest, record)}</MenuContent>
        </Menu>
      )}
    </div>
  )
}
