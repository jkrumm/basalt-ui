/**
 * The message index: one interface per area, intersected here into `BasaltMessages`, and the merged
 * English catalog `en`.
 *
 * Each area owns its file (`./table.ts`: its `TableMessages` interface and its defaults) and adds
 * exactly one import line and one spread here. A key is area-prefixed (`table.rowRange`) and
 * referenced from exactly one place; `messages.coverage.test.ts` holds both. An app overrides keys
 * with the provider's `messages` prop (`Partial<BasaltMessages>`).
 *
 * Nothing imports this file at runtime except `use-messages` and tests: the provider chunk only
 * sees the erased type.
 */
import { ai } from './ai'
import type { AiMessages } from './ai'
import { base } from './base'
import type { BaseMessages } from './base'
import { cards } from './cards'
import type { CardsMessages } from './cards'
import { chain } from './chain'
import type { ChainMessages } from './chain'
import { order } from './order'
import type { OrderMessages } from './order'
import { change } from './change'
import type { ChangeMessages } from './change'
import { common } from './common'
import type { CommonMessages } from './common'
import { shell } from './shell'
import type { ShellMessages } from './shell'
import { content } from './content'
import type { ContentMessages } from './content'
import { diff } from './diff'
import type { DiffMessages } from './diff'
import { keys } from './keys'
import type { KeysMessages } from './keys'
import { status } from './status'
import type { StatusMessages } from './status'
import { upload } from './upload'
import type { UploadMessages } from './upload'
import { charts } from './charts'
import type { ChartsMessages } from './charts'
import { controls } from './controls'
import type { ControlsMessages } from './controls'
import { date } from './date'
import type { DateMessages } from './date'
import { dialogs } from './dialogs'
import type { DialogsMessages } from './dialogs'
import { filters } from './filters'
import { flow } from './flow'
import type { FlowMessages } from './flow'
import type { FiltersMessages } from './filters'
import { home } from './home'
import type { HomeMessages } from './home'
import { kanban } from './kanban'
import type { KanbanMessages } from './kanban'
import { lists } from './lists'
import type { ListsMessages } from './lists'
import { lightbox } from './lightbox'
import type { LightboxMessages } from './lightbox'
import { live } from './live'
import type { LiveMessages } from './live'
import { mark } from './mark'
import type { MarkMessages } from './mark'
import { menu } from './menu'
import type { MenuMessages } from './menu'
import { page } from './page'
import type { PageMessages } from './page'
import { photos } from './photos'
import type { PhotosMessages } from './photos'
import { runs } from './runs'
import type { RunsMessages } from './runs'
import { schedule } from './schedule'
import type { ScheduleMessages } from './schedule'
import { select } from './select'
import type { SelectMessages } from './select'
import { sortable } from './sortable'
import type { SortableMessages } from './sortable'
import { table } from './table'
import type { TableMessages } from './table'
import { tree } from './tree'
import type { TreeMessages } from './tree'

export type BasaltMessages = SelectMessages &
  MenuMessages &
  MarkMessages &
  DialogsMessages &
  LightboxMessages &
  BaseMessages &
  DateMessages &
  CardsMessages &
  ListsMessages &
  ChainMessages &
  OrderMessages &
  ChangeMessages &
  FlowMessages &
  KanbanMessages &
  SortableMessages &
  TreeMessages &
  ControlsMessages &
  HomeMessages &
  FiltersMessages &
  TableMessages &
  LiveMessages &
  ChartsMessages &
  AiMessages &
  PageMessages &
  PhotosMessages &
  RunsMessages &
  ScheduleMessages &
  CommonMessages &
  ShellMessages &
  ContentMessages &
  DiffMessages &
  KeysMessages &
  StatusMessages &
  UploadMessages

/** The English defaults of every area, merged. Typed as the full interface: a missing key is a type error. */
export const en: BasaltMessages = {
  ...select,
  ...dialogs,
  ...lightbox,
  ...base,
  ...date,
  ...cards,
  ...lists,
  ...chain,
  ...order,
  ...change,
  ...flow,
  ...kanban,
  ...sortable,
  ...tree,
  ...controls,
  ...home,
  ...filters,
  ...table,
  ...live,
  ...menu,
  ...mark,
  ...charts,
  ...ai,
  ...page,
  ...photos,
  ...runs,
  ...schedule,
  ...common,
  ...shell,
  ...content,
  ...diff,
  ...keys,
  ...status,
  ...upload,
}
