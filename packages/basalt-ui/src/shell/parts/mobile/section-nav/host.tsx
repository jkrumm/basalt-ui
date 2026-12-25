/**
 * What the section bar's parts share: their props, the projection input read from the runtime, and
 * the link a one-item section slot renders.
 */
import { NavRowMenu } from '../../nav-row-menu'
import { useRouter } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { navAnchor } from '../../../../router/nav/anchor'
import type {
  Account,
  GlobalAction,
  MobileBar,
  RailBlock,
  SettingsConfig,
  ShellBrand,
  ShellMaterial,
  WorkspaceSwitcher,
} from '../../../contract'
import type { PhoneProjectionInput, PhoneRow } from '../../../core/phone-groups'
import type { NavRuntime, NavState } from '../../../core/nav-runtime'
import type { BadgeMap } from '../../../core/types'
import { retap } from '../retap'

/**
 * The props the frame mounts the phone nav with.
 *
 * - `runtime`: the nav declaration and the active state; the bar never reads a router for either.
 * - `badges`: counts and dots by item id; a section slot shows their sum.
 * - `blocks`, `settings`, `account`, `workspace`: drawn by the rail behind More.
 * - `material`: the tray is portalled, so it cannot read the shell root's `data-material`.
 * - `globalActions`: the header owns them on the phone; the rail behind More draws the `mobile: 'more'` ones.
 */
export type PhoneNavProps = {
  runtime: NavRuntime
  badges: BadgeMap | undefined
  blocks: readonly RailBlock[]
  globalActions: readonly GlobalAction[]
  settings: SettingsConfig | undefined
  account: Account | undefined
  workspace?: WorkspaceSwitcher | undefined
  brand: ShellBrand
  material: ShellMaterial
  /** The shell's search: the rail behind More draws its search row from it. */
  search?: { onOpen: () => void } | undefined
  /** No More, an act in the middle (`AppShellProps.mobileBar`). */
  mobileBar?: MobileBar | undefined
}

export function useNavState(props: PhoneNavProps): NavState {
  return useSyncExternalStore(
    props.runtime.subscribe,
    props.runtime.getState,
    props.runtime.getState,
  )
}

export function projectionInput(props: PhoneNavProps, state: NavState): PhoneProjectionInput {
  return {
    nav: props.runtime.nav,
    state,
    ...(props.badges !== undefined && { badges: props.badges as BadgeMap }),
  }
}

/** A destination slot: the item's own router anchor, under the retap law. */
export function SlotLink({
  row,
  label,
  className,
  children,
}: {
  row: PhoneRow
  label: string
  className: string
  children: ReactNode
}): ReactElement {
  const router = useRouter()
  const Anchor = navAnchor(row.item)
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    retap(row, event, router.state.location.href)
  }
  return (
    <NavRowMenu row={row} pinnable={false}>
      {(menu) => (
        // oxlint-disable-next-line react/static-components -- `navAnchor` is cached per item object: one stable component type
        <Anchor
          {...menu}
          aria-label={label}
          aria-current={row.active ? 'page' : undefined}
          data-active={row.active ? '' : undefined}
          className={className}
          onClick={onClick}
        >
          {children}
        </Anchor>
      )}
    </NavRowMenu>
  )
}
